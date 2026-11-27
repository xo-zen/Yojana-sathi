import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  CheckCircle2,
  Coins,
  FileWarning,
  GraduationCap,
  Hammer,
  HeartHandshake,
  Home,
  LocateFixed,
  Mic,
  Plane,
  Shield,
  Sprout,
  Store,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CitizenProfile, LanguageCode, StateCode, TargetGroup } from '../../engine/types';
import { getDict, pickLocalized } from '../../i18n';
import { FIELDS_CATALOG, TARGET_GROUPS, getGroupVerifiedCounts } from '../../packs/loader';
import type { Scheme } from '../../engine/types';
import { inferStateFromCoords } from '../../utils/helpers';
import { isASRSupported, listenOnce, speakText, toggleSpeakText } from '../../voice/speech';
import { parseSingleFieldAnswer } from '../../voice/fieldParser';
import { SpeechToggleButton, useSpeechPlayback } from '../components/SpeechToggleButton';

/* 1. State Select Screen */
export const StateSelectScreen: React.FC<{
  lang: LanguageCode;
  slowSpeech: boolean;
  profile: CitizenProfile;
  onUpdate: (patch: Partial<CitizenProfile>) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ lang, slowSpeech, profile, onUpdate, onNext, onBack }) => {
  const t = getDict(lang);
  const [gpsStatus, setGpsStatus] = useState('');
  const isMigrant = Boolean(profile.is_migrant || profile.home_state);

  const wbDistricts = ['Kolkata', 'South 24 Parganas', 'North 24 Parganas', 'Birbhum', 'Murshidabad', 'Darjeeling', 'Jalpaiguri', 'Purulia'];
  const asDistricts = ['Kamrup', 'Nagaon', 'Cachar', 'Dibrugarh', 'Barpeta', 'Jorhat', 'Sonitpur', 'Kokrajhar'];
  const selectedState = profile.state ?? 'WB';
  const districts = selectedState === 'AS' ? asDistricts : wbDistricts;

  const detectGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable');
      return;
    }
    setGpsStatus('…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const inferred = inferStateFromCoords(pos.coords.latitude, pos.coords.longitude);
        onUpdate({ state: inferred });
        setGpsStatus(inferred === 'WB' ? t.stateSelect.wb : t.stateSelect.as);
      },
      () => setGpsStatus('Location permission denied'),
      { timeout: 6000 }
    );
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">1 / 3</p>
            <h1 className="text-2xl font-bold text-slate-900 text-balance">{t.stateSelect.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.stateSelect.subtitle}</p>
          </div>
          <SpeechToggleButton
            speechId="state_select_title"
            text={`${t.stateSelect.title}. ${t.stateSelect.subtitle}`}
            lang={lang}
            slowSpeech={slowSpeech}
            compact
            ariaLabel={t.consent.listenBtn}
          />
        </div>

        <button
          type="button"
          onClick={detectGPS}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100"
        >
          <LocateFixed className="h-4 w-4 text-emerald-700" />
          <span>{t.stateSelect.gpsSuggest}</span>
          {gpsStatus && <span className="text-emerald-700">· {gpsStatus}</span>}
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['WB', 'AS'] as StateCode[]).map((st) => {
            const active = selectedState === st;
            const label = st === 'WB' ? t.stateSelect.wb : t.stateSelect.as;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  if (st !== selectedState) {
                    onUpdate({ state: st, district: '' });
                  } else if (!profile.state) {
                    onUpdate({ state: st });
                  }
                }}
                className={`flex min-h-[68px] items-center justify-between rounded-2xl border px-5 py-4 text-left transition ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-700/20'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="text-lg font-bold">{label}</div>
                  <div className="text-xs text-slate-500">{st}</div>
                </div>
                {active && <CheckCircle2 className="h-6 w-6 text-emerald-700" />}
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            {t.stateSelect.districtLabel}
          </label>
          <select
            value={(profile.district as string) ?? ''}
            onChange={(e) => onUpdate({ district: e.target.value })}
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            <option value="">—</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isMigrant}
              onChange={(e) => {
                const checked = e.target.checked;
                onUpdate({
                  is_migrant: checked,
                  home_state: checked ? (selectedState === 'WB' ? 'AS' : 'WB') : undefined,
                });
              }}
              className="h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <span className="text-sm font-semibold text-slate-800">{t.stateSelect.migrantToggle}</span>
          </label>

          {isMigrant && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-2">
                {t.stateSelect.homeStateLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['WB', 'AS'] as StateCode[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdate({ home_state: st })}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold ${
                      profile.home_state === st
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    {st === 'WB' ? t.stateSelect.wb : t.stateSelect.as}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!profile.state) onUpdate({ state: 'WB' });
              onNext();
            }}
            className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-3 text-base font-bold text-white hover:bg-emerald-800"
          >
            <span>{t.stateSelect.next}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Group Router Screen */
function groupIcon(groupId: string) {
  switch (groupId) {
    case 'women':
    case 'adolescent_girls':
      return <User className="h-5 w-5" />;
    case 'elderly':
      return <HeartHandshake className="h-5 w-5" />;
    case 'widows_single_women':
      return <Shield className="h-5 w-5" />;
    case 'pregnant_lactating_mothers':
    case 'children_infants':
      return <Baby className="h-5 w-5" />;
    case 'farmers':
    case 'tea_garden_workers':
      return <Sprout className="h-5 w-5" />;
    case 'students':
      return <GraduationCap className="h-5 w-5" />;
    case 'persons_with_disabilities':
      return <Accessibility className="h-5 w-5" />;
    case 'bpl_low_income':
      return <Coins className="h-5 w-5" />;
    case 'migrant_workers':
      return <Plane className="h-5 w-5" />;
    case 'housing_seekers':
      return <Home className="h-5 w-5" />;
    case 'disaster_flood_affected':
      return <FileWarning className="h-5 w-5" />;
    case 'artisans_weavers':
      return <Hammer className="h-5 w-5" />;
    case 'street_vendors':
      return <Store className="h-5 w-5" />;
    default:
      return <Users className="h-5 w-5" />;
  }
}

export const GroupRouterScreen: React.FC<{
  lang: LanguageCode;
  slowSpeech: boolean;
  schemes: Scheme[];
  selectedGroups: string[];
  onToggleGroup: (groupId: string) => void;
  onSelectAll: (groupIds: string[]) => void;
  onClearAll: () => void;
  onSkip: () => void;
  onContinue: () => void;
  onBack: () => void;
}> = ({
  lang,
  slowSpeech,
  schemes,
  selectedGroups,
  onToggleGroup,
  onSelectAll,
  onClearAll,
  onSkip,
  onContinue,
  onBack,
}) => {
  const t = getDict(lang);
  const playback = useSpeechPlayback();
  const counts = getGroupVerifiedCounts(schemes);

  const visibleGroups: TargetGroup[] = TARGET_GROUPS.filter((g) => {
    const stat = counts[g.id] ?? { total: 0, verifiedActive: 0 };
    return stat.total > 0;
  });

  const visibleGroupIds = visibleGroups.map((g) => g.id);
  const selectedVisibleCount = visibleGroupIds.filter((id) => selectedGroups.includes(id)).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">2 / 3</p>
            <h1 className="text-2xl font-bold text-slate-900 text-balance">{t.groupRouter.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.groupRouter.subtitle}</p>
          </div>
          <SpeechToggleButton
            speechId="group_router_title"
            text={`${t.groupRouter.title}. ${t.groupRouter.subtitle}`}
            lang={lang}
            slowSpeech={slowSpeech}
            className="self-start"
          />
        </div>

        {visibleGroups.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5">
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {selectedVisibleCount} / {visibleGroups.length} {t.groupRouter.selectedCount}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectAll(visibleGroupIds)}
                disabled={selectedVisibleCount === visibleGroups.length}
                className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap"
              >
                {t.groupRouter.selectAll}
              </button>
              <button
                type="button"
                onClick={onClearAll}
                disabled={selectedGroups.length === 0}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
              >
                {t.groupRouter.deselectAll}
              </button>
            </div>
          </div>
        )}

        {visibleGroups.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
            No groups currently have 5+ verified active schemes in strict mode. Use Pilot Preview or Skip below to answer questions directly.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleGroups.map((group) => {
              const active = selectedGroups.includes(group.id);
              const label = pickLocalized(group.name, lang);
              const stat = counts[group.id] ?? { total: 0, verifiedActive: 0 };
              return (
                <div
                  key={group.id}
                  className={`flex items-stretch rounded-2xl border transition ${
                    active
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-700/20'
                      : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleGroup(group.id)}
                    className="flex min-h-[64px] flex-1 items-center gap-3 p-4 text-left"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {groupIcon(group.id)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold leading-snug">{label}</div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {stat.total} {t.groupRouter.schemesCount}
                      </div>
                    </div>
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                        active
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                      aria-hidden="true"
                    >
                      <Check className="h-4 w-4" />
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={!playback.enabled}
                    onClick={() => toggleSpeakText(`group_${group.id}`, label, lang, { slow: slowSpeech })}
                    aria-label={`${t.groupRouter.audioHint}: ${label}`}
                    className={`flex min-w-[44px] items-center justify-center border-l border-slate-200/80 px-2 disabled:opacity-40 ${
                      playback.speaking && playback.activeId === `group_${group.id}`
                        ? 'text-rose-700 bg-rose-50'
                        : 'text-slate-500 hover:text-emerald-700'
                    }`}
                  >
                    {playback.speaking && playback.activeId === `group_${group.id}` ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5 mx-auto" />
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            {t.groupRouter.skip}
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-3 text-base font-bold text-white hover:bg-emerald-800"
          >
            <span>{t.groupRouter.continue}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. Interview Question Screen (Adaptive, one question per screen) */
export const InterviewScreen: React.FC<{
  lang: LanguageCode;
  slowSpeech: boolean;
  fieldId: string;
  questionIndex: number;
  remainingCount?: number;
  selectedGroups?: string[];
  currentValue: unknown;
  onAnswer: (fieldId: string, value: unknown) => void;
  onSkip: (fieldId: string) => void;
  onBack: () => void;
  onFinishEarly?: () => void;
}> = ({
  lang,
  slowSpeech,
  fieldId,
  questionIndex,
  remainingCount = 1,
  selectedGroups = [],
  currentValue,
  onAnswer,
  onSkip,
  onBack,
  onFinishEarly,
}) => {
  const t = getDict(lang);
  const fieldDef = FIELDS_CATALOG.find((f) => f.id === fieldId);
  const fieldText = (t.fields as Record<string, { q: string; unit?: string; options?: Record<string, string> }>)[fieldId];
  const questionLabel = fieldText?.q ?? fieldId.replace(/_/g, ' ');

  const defaultNum = fieldId === 'age' ? '35' : '5';
  const maxNum = fieldId === 'age' ? 120 : 18;
  const [numberVal, setNumberVal] = useState<string>(
    typeof currentValue === 'number' ? String(currentValue) : defaultNum
  );
  const [listening, setListening] = useState(false);
  const [asrMessage, setAsrMessage] = useState('');

  useEffect(() => {
    setNumberVal(typeof currentValue === 'number' ? String(currentValue) : defaultNum);
    setListening(false);
    setAsrMessage('');
  }, [fieldId, currentValue, defaultNum]);

  const handleVoiceAnswer = async () => {
    setAsrMessage('');
    if (!isASRSupported()) {
      setAsrMessage(t.home.voiceOrButtonHint);
      return;
    }
    setListening(true);
    const { promise } = listenOnce(lang);
    try {
      const res = await promise;
      setListening(false);
      if (res.lowConfidence) {
        setAsrMessage(t.interview.sayAgain);
        speakText(t.interview.sayAgain, lang, { slow: slowSpeech });
        return;
      }
      const parsed = parseSingleFieldAnswer(fieldId, res.transcript);
      if (parsed !== undefined) {
        setAsrMessage(`${t.interview.confirmHeard} "${res.transcript}"`);
        if (typeof parsed === 'number') setNumberVal(String(parsed));
        onAnswer(fieldId, parsed);
      } else {
        setAsrMessage(`${t.interview.confirmHeard} "${res.transcript}" — ${t.interview.sayAgain}`);
      }
    } catch {
      setListening(false);
      setAsrMessage(t.interview.sayAgain);
    }
  };

  const isBoolean = fieldDef?.type === 'boolean';
  const isNumber = fieldDef?.type === 'number';
  const enumValues = fieldDef?.values ?? [];
  const isSensitive = Boolean(fieldDef?.sensitive);

  const estimatedTotal = Math.max(questionIndex + 1, questionIndex + remainingCount);
  const progressPct = Math.min(100, Math.round(((questionIndex + 1) / estimatedTotal) * 100));
  const selectedGroupLabels = selectedGroups
    .map((id) => TARGET_GROUPS.find((g) => g.id === id))
    .filter((g): g is TargetGroup => Boolean(g))
    .map((g) => pickLocalized(g.name, lang));

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
        {/* Progress header */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <div className="text-xs font-semibold text-slate-600 tabular-nums">
              <span>{t.interview.stepOf} {questionIndex + 1}</span>
              {remainingCount > 1 && (
                <span className="text-slate-400"> · ~{remainingCount - 1} {t.interview.remaining}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <SpeechToggleButton
                speechId={`interview_${fieldId}`}
                text={questionLabel}
                lang={lang}
                slowSpeech={slowSpeech}
              />
              <button
                type="button"
                onClick={handleVoiceAnswer}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  listening
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <Mic className="h-4 w-4" />
                <span>{t.interview.tapMic}</span>
              </button>
            </div>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {selectedGroupLabels.length > 0 && (
            <p className="text-xs font-medium text-emerald-800 truncate">
              {selectedGroupLabels.join(' · ')}
            </p>
          )}
        </div>

        {/* Question */}
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl text-balance leading-snug">
          {questionLabel}
        </h1>

        {asrMessage && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
            {asrMessage}
          </div>
        )}

        {/* Input controls */}
        {isBoolean && (
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onAnswer(fieldId, true)}
              className={`flex min-h-[72px] items-center justify-center gap-2 rounded-2xl border text-lg font-bold transition active:scale-[0.98] ${
                currentValue === true
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-white text-slate-900 hover:bg-emerald-50'
              }`}
            >
              <Check className="h-6 w-6" />
              <span>{t.interview.yes}</span>
            </button>
            <button
              type="button"
              onClick={() => onAnswer(fieldId, false)}
              className={`flex min-h-[72px] items-center justify-center gap-2 rounded-2xl border text-lg font-bold transition active:scale-[0.98] ${
                currentValue === false
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span>{t.interview.no}</span>
            </button>
          </div>
        )}

        {isNumber && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNumberVal(String(Math.max(0, (Number(numberVal) || 0) - 5)))}
                className="min-h-[56px] min-w-[48px] sm:min-w-[54px] rounded-2xl border border-slate-300 bg-slate-50 text-base font-bold text-slate-900 hover:bg-slate-100"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => setNumberVal(String(Math.max(0, (Number(numberVal) || 0) - 1)))}
                className="min-h-[56px] min-w-[44px] sm:min-w-[50px] rounded-2xl border border-slate-300 bg-slate-50 text-base font-bold text-slate-900 hover:bg-slate-100"
              >
                -1
              </button>
              <input
                type="number"
                min={0}
                max={maxNum}
                value={numberVal}
                onChange={(e) => setNumberVal(e.target.value)}
                className="min-h-[56px] min-w-0 flex-1 rounded-2xl border border-slate-300 bg-white px-3 text-center text-2xl font-bold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setNumberVal(String(Math.min(maxNum, (Number(numberVal) || 0) + 1)))}
                className="min-h-[56px] min-w-[44px] sm:min-w-[50px] rounded-2xl border border-slate-300 bg-slate-50 text-base font-bold text-slate-900 hover:bg-slate-100"
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => setNumberVal(String(Math.min(maxNum, (Number(numberVal) || 0) + 5)))}
                className="min-h-[56px] min-w-[48px] sm:min-w-[54px] rounded-2xl border border-slate-300 bg-slate-50 text-base font-bold text-slate-900 hover:bg-slate-100"
              >
                +5
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const n = Number(numberVal);
                if (!Number.isNaN(n)) onAnswer(fieldId, n);
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-3 text-base font-bold text-white hover:bg-emerald-800"
            >
              <span>{t.interview.next}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {!isBoolean && !isNumber && enumValues.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {enumValues.map((val) => {
              const key = String(val);
              const optLabel = fieldText?.options?.[key] ?? key.replace(/_/g, ' ');
              const active = currentValue === val;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onAnswer(fieldId, val)}
                  className={`flex min-h-[56px] items-center justify-between rounded-2xl border px-4 py-3 text-left text-base font-semibold transition active:scale-[0.98] ${
                    active
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-700/20'
                      : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span>{optLabel}</span>
                  {active && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Sensitive prefer-not-to-say + skip + back */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.interview.back}</span>
          </button>

          <div className="flex flex-wrap gap-2">
            {isSensitive && (
              <button
                type="button"
                onClick={() => onAnswer(fieldId, '__prefer_not_to_say')}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t.interview.preferNotToSay}
              </button>
            )}
            <button
              type="button"
              onClick={() => onSkip(fieldId)}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              {t.interview.skipQuestion}
            </button>
            {onFinishEarly && questionIndex >= 3 && (
              <button
                type="button"
                onClick={onFinishEarly}
                className="min-h-[44px] rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {t.interview.seeResultsNow}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 4. Confirm-Back Summary Screen */
export const ConfirmScreen: React.FC<{
  lang: LanguageCode;
  slowSpeech: boolean;
  profile: CitizenProfile;
  onEditField: (fieldId: string) => void;
  onConfirm: () => void;
  onBack: () => void;
}> = ({ lang, slowSpeech, profile, onEditField, onConfirm, onBack }) => {
  const t = getDict(lang);

  const summaryKeys = [
    'state',
    'district',
    'is_migrant',
    'home_state',
    'age',
    'gender',
    'marital_status',
    'planning_marriage',
    'occupation',
    'category',
    'income_band',
    'is_tax_payer',
    'has_ration_card',
    'has_other_pension',
    'has_bank_account',
    'owns_land',
    'is_tenant_farmer',
    'is_disabled',
    'disability_percent_band',
    'is_pregnant',
    'is_lactating',
    'has_children_under_18',
    'child_age',
    'has_girl_child',
    'girl_child_age',
    'is_student',
    'education_level',
    'institution_type',
    'percent_marks_band',
    'is_minority_community',
    'is_tea_garden_worker',
    'is_artisan',
    'is_street_vendor',
    'is_unorganised_worker',
    'is_unemployed',
    'is_entrepreneur',
    'is_shg_member',
    'disaster_affected',
    'house_type',
  ];

  const filledEntries = summaryKeys
    .filter((k) => profile[k] !== undefined && profile[k] !== null && profile[k] !== '')
    .map((k) => {
      const raw = profile[k];
      const fieldText = (t.fields as Record<string, { q: string; options?: Record<string, string> }>)[k];
      let label = fieldText?.q ?? k;
      if (k === 'is_migrant') label = t.stateSelect.migrantToggle;
      if (k === 'home_state') label = t.stateSelect.homeStateLabel;

      let displayVal = String(raw);
      if (raw === true) displayVal = t.interview.yes;
      else if (raw === false) displayVal = t.interview.no;
      else if (raw === '__prefer_not_to_say') displayVal = t.interview.preferNotToSay;
      else if (k === 'home_state') displayVal = raw === 'WB' ? t.stateSelect.wb : raw === 'AS' ? t.stateSelect.as : String(raw);
      else if (fieldText?.options?.[String(raw)]) displayVal = fieldText.options[String(raw)];
      return {
        fieldId: k,
        label,
        displayVal,
      };
    });

  const summarySpeechLine = `${t.confirm.title}. ${filledEntries
    .map((e) => `${e.label}: ${e.displayVal}`)
    .join('. ')}`;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 text-balance">{t.confirm.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.confirm.subtitle}</p>
          </div>
          <SpeechToggleButton
            speechId="confirm_summary"
            text={summarySpeechLine}
            lang={lang}
            slowSpeech={slowSpeech}
          />
        </div>

        {filledEntries.length === 0 ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            {t.confirm.noAnswersYet}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/50">
            {filledEntries.map((entry) => (
              <button
                key={entry.fieldId}
                type="button"
                onClick={() => onEditField(entry.fieldId)}
                className="flex min-h-[56px] w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-slate-100/70"
              >
                <span className="text-sm text-slate-600">{entry.label}</span>
                <span className="text-sm font-bold text-slate-900">{entry.displayVal}</span>
              </button>
            ))}
          </div>
        )}

        <p className="text-xs text-slate-500">{t.confirm.editHint}</p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-3 text-base font-bold text-white hover:bg-emerald-800"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>{t.confirm.confirmBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
