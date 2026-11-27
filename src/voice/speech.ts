import type { LanguageCode } from '../engine/types';

export interface ASRResult {
  transcript: string;
  confidence: number;
  lowConfidence: boolean;
}

export interface SpeechPlaybackState {
  enabled: boolean;
  speaking: boolean;
  activeId: string | null;
  canRestartInterrupted: boolean;
}

interface SpeechRequest {
  id: string | null;
  text: string;
  lang: LanguageCode;
  slow?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isASRSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isTTSSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function langToLocale(lang: LanguageCode): string {
  switch (lang) {
    case 'bn':
      return 'bn-IN';
    case 'as':
      return 'as-IN';
    case 'hi':
      return 'hi-IN';
    case 'ne':
      return 'ne-NP';
    case 'en':
      return 'en-IN';
  }
}

const VOICE_PRIORITY_BY_LANG: Record<LanguageCode, string[]> = {
  bn: ['bn-in', 'bn-bd', 'bn', 'as-in', 'as', 'hi-in', 'hi', 'en-in'],
  as: ['as-in', 'as', 'bn-in', 'bn-bd', 'bn', 'hi-in', 'hi', 'en-in'],
  hi: ['hi-in', 'hi', 'ne-np', 'ne-in', 'ne', 'en-in'],
  ne: ['ne-np', 'ne-in', 'ne', 'hi-in', 'hi', 'en-in'],
  en: ['en-in', 'en-gb', 'en-us', 'en'],
};

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerRegistered = false;
let activeSpeakSessionId = 0;
let speechEnabled = true;
let isSpeakingFlag = false;
let activeRequest: SpeechRequest | null = null;
let interruptedRequest: SpeechRequest | null = null;
const speechListeners = new Set<(state: SpeechPlaybackState) => void>();

export function getSpeechPlaybackState(): SpeechPlaybackState {
  return {
    enabled: speechEnabled,
    speaking: isSpeakingFlag,
    activeId: activeRequest?.id ?? null,
    canRestartInterrupted: interruptedRequest !== null,
  };
}

function notifySpeechListeners(): void {
  const snapshot = getSpeechPlaybackState();
  for (const listener of speechListeners) {
    listener(snapshot);
  }
}

export function subscribeSpeechState(listener: (state: SpeechPlaybackState) => void): () => void {
  speechListeners.add(listener);
  listener(getSpeechPlaybackState());
  return () => {
    speechListeners.delete(listener);
  };
}

export function clearInterruptedSpeech(): void {
  if (interruptedRequest !== null) {
    interruptedRequest = null;
    notifySpeechListeners();
  }
}

export function isSpeechEnabled(): boolean {
  return speechEnabled;
}

export function setSpeechEnabled(enabled: boolean): void {
  if (!enabled) {
    if (isSpeakingFlag && activeRequest) {
      interruptedRequest = { ...activeRequest };
    }
    speechEnabled = false;
    stopSpeaking();
    return;
  }

  speechEnabled = true;
  if (interruptedRequest) {
    const toRestart = interruptedRequest;
    interruptedRequest = null;
    speakText(toRestart.text, toRestart.lang, {
      slow: toRestart.slow,
      id: toRestart.id ?? undefined,
    });
    return;
  }
  notifySpeechListeners();
}

function ensureVoicesLoaded(): SpeechSynthesisVoice[] {
  if (!isTTSSupported()) return [];
  const synth = window.speechSynthesis;
  const list = synth.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  if (!voicesListenerRegistered && typeof synth.addEventListener === 'function') {
    voicesListenerRegistered = true;
    synth.addEventListener('voiceschanged', () => {
      const updated = synth.getVoices();
      if (updated.length > 0) {
        cachedVoices = updated;
      }
    });
  }
  return cachedVoices.length > 0 ? cachedVoices : list;
}

export function pickBuiltInVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  const priorities = VOICE_PRIORITY_BY_LANG[lang] ?? ['en-in', 'en'];
  for (const prefix of priorities) {
    const exact = voices.find((v) => v.lang.toLowerCase().replace('_', '-') === prefix);
    if (exact) return exact;
    const startsWith = voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix));
    if (startsWith) return startsWith;
  }
  return voices.find((v) => v.lang.toLowerCase().includes('-in')) ?? voices[0];
}

function splitSpeechChunks(text: string, maxLen = 170): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.split(/(?<=[।.!?])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        if ((part ? `${part} ${word}` : word).length > maxLen) {
          if (part) chunks.push(part.trim());
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part) chunks.push(part.trim());
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxLen) {
      if (current) chunks.push(current.trim());
      current = sentence;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

export function speakText(
  text: string,
  lang: LanguageCode,
  options?: { slow?: boolean; onEnd?: () => void; id?: string }
): void {
  const clean = text.trim();
  if (!speechEnabled || !clean || !isTTSSupported()) {
    options?.onEnd?.();
    return;
  }

  interruptedRequest = null;
  stopSpeaking();
  const sessionId = ++activeSpeakSessionId;
  const chunks = splitSpeechChunks(clean);
  if (chunks.length === 0) {
    options?.onEnd?.();
    return;
  }

  activeRequest = {
    id: options?.id ?? null,
    text: clean,
    lang,
    slow: options?.slow,
  };
  isSpeakingFlag = true;
  notifySpeechListeners();

  try {
    const synth = window.speechSynthesis;
    const voices = ensureVoicesLoaded();
    const matchedVoice = pickBuiltInVoice(voices, lang);
    const targetLocale = langToLocale(lang);

    let index = 0;
    const finishPlayback = () => {
      if (sessionId !== activeSpeakSessionId) return;
      activeRequest = null;
      isSpeakingFlag = false;
      notifySpeechListeners();
      options?.onEnd?.();
    };

    const speakNextChunk = () => {
      if (sessionId !== activeSpeakSessionId) return;
      if (index >= chunks.length) {
        finishPlayback();
        return;
      }

      const utter = new SpeechSynthesisUtterance(chunks[index]);
      index += 1;

      if (matchedVoice) {
        utter.voice = matchedVoice;
        utter.lang = matchedVoice.lang || targetLocale;
      } else {
        utter.lang = targetLocale;
      }
      utter.rate = options?.slow ? 0.78 : 0.96;
      utter.pitch = 1.0;

      let finished = false;
      const advance = () => {
        if (finished) return;
        finished = true;
        speakNextChunk();
      };
      utter.onend = advance;
      utter.onerror = () => {
        if (finished) return;
        finished = true;
        finishPlayback();
      };

      synth.speak(utter);
    };

    // Short micro-delay avoids Chrome swallowing speak() immediately after cancel()
    setTimeout(() => {
      if (sessionId === activeSpeakSessionId) {
        speakNextChunk();
      }
    }, 20);
  } catch {
    if (sessionId === activeSpeakSessionId) {
      activeRequest = null;
      isSpeakingFlag = false;
      notifySpeechListeners();
    }
    options?.onEnd?.();
  }
}

export function stopSpeaking(): void {
  activeSpeakSessionId += 1;
  activeRequest = null;
  isSpeakingFlag = false;
  if (isTTSSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  notifySpeechListeners();
}

export function toggleSpeakText(
  id: string,
  text: string,
  lang: LanguageCode,
  options?: { slow?: boolean; onEnd?: () => void }
): boolean {
  if (!speechEnabled) {
    options?.onEnd?.();
    return false;
  }
  if (isSpeakingFlag && activeRequest?.id === id) {
    stopSpeaking();
    options?.onEnd?.();
    return false;
  }
  speakText(text, lang, { ...options, id });
  return true;
}

export function listenOnce(
  lang: LanguageCode,
  confidenceThreshold = 0.65
): { promise: Promise<ASRResult>; stop: () => void } {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      promise: Promise.reject(new Error('ASR_UNSUPPORTED')),
      stop: () => {},
    };
  }

  const recognition = new Ctor();
  recognition.lang = langToLocale(lang);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let settled = false;

  const promise = new Promise<ASRResult>((resolve, reject) => {
    recognition.onresult = (event) => {
      if (settled) return;
      settled = true;
      const first = event.results?.[0]?.[0];
      const transcript = (first?.transcript ?? '').trim();
      const rawConf = typeof first?.confidence === 'number' && first.confidence > 0 ? first.confidence : 0.8;
      const lowConfidence = !transcript || rawConf < confidenceThreshold;
      resolve({
        transcript,
        confidence: rawConf,
        lowConfidence,
      });
    };

    recognition.onerror = (ev) => {
      if (settled) return;
      settled = true;
      reject(new Error(ev.error || 'ASR_ERROR'));
    };

    recognition.onend = () => {
      if (!settled) {
        settled = true;
        resolve({ transcript: '', confidence: 0, lowConfidence: true });
      }
    };

    try {
      recognition.start();
    } catch (err) {
      settled = true;
      reject(err);
    }
  });

  return {
    promise,
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}
