import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearInterruptedSpeech,
  getSpeechPlaybackState,
  isSpeechEnabled,
  pickBuiltInVoice,
  setSpeechEnabled,
  speakText,
  toggleSpeakText,
} from './speech';

describe('Built-in Speech On/Off, Mid-Speech Mute & Restart control', () => {
  const originalWindow = globalThis.window;
  const originalUtterance = (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;

  beforeEach(() => {
    vi.useFakeTimers();
    setSpeechEnabled(true);
    clearInterruptedSpeech();
  });

  afterEach(() => {
    setSpeechEnabled(true);
    clearInterruptedSpeech();
    vi.useRealTimers();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = originalWindow;
    }
    if (originalUtterance === undefined) {
      delete (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
    } else {
      (globalThis as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = originalUtterance;
    }
    vi.restoreAllMocks();
  });

  it('defaults to speech enabled and cancels ongoing speech when turned off', () => {
    const cancel = vi.fn();
    const speak = vi.fn();
    (globalThis as unknown as { window: unknown }).window = {
      speechSynthesis: {
        cancel,
        speak,
        getVoices: () => [],
      },
    };

    expect(isSpeechEnabled()).toBe(true);
    setSpeechEnabled(false);
    expect(isSpeechEnabled()).toBe(false);
    expect(cancel).toHaveBeenCalledTimes(1);

    const onEnd = vi.fn();
    speakText('Hello world', 'en', { onEnd });
    expect(speak).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);

    setSpeechEnabled(true);
    expect(isSpeechEnabled()).toBe(true);
    expect(speak).not.toHaveBeenCalled();
  });

  it('mutes active speech in between with toggleSpeakText and starts over when clicked again', () => {
    const cancel = vi.fn();
    const speak = vi.fn();
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    };
    (globalThis as unknown as { window: unknown }).window = {
      speechSynthesis: {
        cancel,
        speak,
        getVoices: () => [],
      },
    };

    // 1st click: start speaking
    const started1 = toggleSpeakText('q_age', 'How old is the person?', 'en');
    expect(started1).toBe(true);
    expect(getSpeechPlaybackState().speaking).toBe(true);
    expect(getSpeechPlaybackState().activeId).toBe('q_age');
    vi.advanceTimersByTime(25);
    expect(speak).toHaveBeenCalledTimes(1);

    // 2nd click in between: mute/stop
    const started2 = toggleSpeakText('q_age', 'How old is the person?', 'en');
    expect(started2).toBe(false);
    expect(getSpeechPlaybackState().speaking).toBe(false);
    expect(getSpeechPlaybackState().activeId).toBeNull();
    expect(cancel).toHaveBeenCalled();

    // 3rd click: starts over from the beginning
    const started3 = toggleSpeakText('q_age', 'How old is the person?', 'en');
    expect(started3).toBe(true);
    expect(getSpeechPlaybackState().speaking).toBe(true);
    vi.advanceTimersByTime(25);
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.calls[1][0].text).toBe('How old is the person?');
  });

  it('mutes mid-speech via global toggle and restarts from beginning when turned back on', () => {
    const cancel = vi.fn();
    const speak = vi.fn();
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    };
    (globalThis as unknown as { window: unknown }).window = {
      speechSynthesis: {
        cancel,
        speak,
        getVoices: () => [],
      },
    };

    speakText('First sentence. Second sentence.', 'en', { id: 'consent_body' });
    vi.advanceTimersByTime(25);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(getSpeechPlaybackState().speaking).toBe(true);

    // Mute in between using global speech toggle
    setSpeechEnabled(false);
    expect(getSpeechPlaybackState().enabled).toBe(false);
    expect(getSpeechPlaybackState().speaking).toBe(false);
    expect(getSpeechPlaybackState().canRestartInterrupted).toBe(true);

    // Click again to turn speech back on -> starts over from the beginning
    setSpeechEnabled(true);
    expect(getSpeechPlaybackState().enabled).toBe(true);
    expect(getSpeechPlaybackState().speaking).toBe(true);
    expect(getSpeechPlaybackState().activeId).toBe('consent_body');
    vi.advanceTimersByTime(25);
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.calls[1][0].text).toBe('First sentence. Second sentence.');
  });

  it('picks matching regional voices for en, bn, as, hi, and ne with fallback', () => {
    const fakeVoices = [
      { lang: 'en-IN', name: 'English India' },
      { lang: 'bn-IN', name: 'Bengali India' },
      { lang: 'hi-IN', name: 'Hindi India' },
    ] as unknown as SpeechSynthesisVoice[];

    expect(pickBuiltInVoice(fakeVoices, 'bn')?.lang).toBe('bn-IN');
    expect(pickBuiltInVoice(fakeVoices, 'as')?.lang).toBe('bn-IN'); // regional fallback when as-IN absent
    expect(pickBuiltInVoice(fakeVoices, 'hi')?.lang).toBe('hi-IN');
    expect(pickBuiltInVoice(fakeVoices, 'ne')?.lang).toBe('hi-IN'); // regional fallback when ne-NP absent
    expect(pickBuiltInVoice(fakeVoices, 'en')?.lang).toBe('en-IN');
  });
});
