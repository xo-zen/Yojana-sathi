import React, { useEffect, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  MapPin,
  Pencil,
  RotateCcw,
  Square,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CaseRecord,
  DocumentRequirement,
  LanguageCode,
  SchemeEvaluation,
} from '../../engine/types';
import { getDict, pickLocalized } from '../../i18n';
import { getDocName } from '../../utils/helpers';
import { toggleSpeakText } from '../../voice/speech';
import { ScamWarningBanner } from '../components/ScamWarningBanner';
import { SpeechToggleButton, useSpeechPlayback } from '../components/SpeechToggleButton';

interface ResultsScreenProps {
  lang: LanguageCode;
  slowSpeech: boolean;
  speechEnabled?: boolean;
  helperMode: boolean;
  evaluations: SchemeEvaluation[];
  savedCases: CaseRecord[];
  onSaveCase: (ev: SchemeEvaluation) => void;
  onAnswerField: (fieldId: string) => void;
  onOpenDocuments: () => void;
  onOpenOffices: () => void;
  onAddFamilyMember: () => void;
  onEditAnswers: () => void;
  onNewCheck: () => void;
}

function formatDocReq(req: DocumentRequirement, lang: LanguageCode): string {
  if ('id' in req) return getDocName(req.id, lang);
  return req.any_of.map((id) => getDocName(id, lang)).join(' / ');
}

function formatFieldLabel(fieldId: string, lang: LanguageCode): string {
  const t = getDict(lang);
  const entry = (t.fields as Record<string, { q: string }>)[fieldId];
  return (entry?.q ?? fieldId.replace(/_/g, ' ')).replace(/\?$/, '');
}

function formatFieldValue(fieldId: string, val: unknown, lang: LanguageCode): string {
  const t = getDict(lang);
  if (val === true) return t.interview.yes;
  if (val === false) return t.interview.no;
  if (Array.isArray(val)) return val.map((v) => formatFieldValue(fieldId, v, lang)).join(', ');
  const entry = (t.fields as Record<string, { options?: Record<string, string> }>)[fieldId];
  if (entry?.options?.[String(val)]) return entry.options[String(val)];
  return String(val ?? '—');
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  lang,
  slowSpeech,
  speechEnabled = true,
  helperMode,
  evaluations,
  savedCases,
  onSaveCase,
  onAnswerField,
  onOpenDocuments,
  onOpenOffices,
  onAddFamilyMember,
  onEditAnswers,
  onNewCheck,
}) => {
  const t = getDict(lang);
  const [filter, setFilter] = useState<'all' | 'eligible' | 'maybe' | 'not_eligible'>('all');
  const playback = useSpeechPlayback();
  const [selectedEv, setSelectedEv] = useState<SchemeEvaluation | null>(null);

  const reading = playback.speaking && playback.activeId === 'results_top3';

  const eligible = evaluations.filter((e) => e.outcome === 'eligible');
  const maybe = evaluations.filter((e) => e.outcome === 'maybe');
  const notEligible = evaluations.filter((e) => e.outcome === 'not_eligible');

  const displayed =
    filter === 'all'
      ? evaluations
      : evaluations.filter((e) => e.outcome === filter);

  const savedSchemeIds = new Set(savedCases.map((c) => c.scheme_id));

  const handleReadTop3 = () => {
    if (!speechEnabled) return;
    const top = [...eligible, ...maybe].slice(0, 3);
    if (top.length === 0) {
      toggleSpeakText('results_top3', t.results.notEligible, lang, { slow: slowSpeech });
      return;
    }
    const script = top
      .map((ev, i) => {
        const statusWord = ev.outcome === 'eligible' ? t.results.eligible : t.results.maybe;
        const name = pickLocalized(ev.scheme.name, lang);
        const benefit = pickLocalized(ev.scheme.benefit, lang);
        return `${i + 1}. ${statusWord}: ${name}. ${benefit}.`;
      })
      .join(' ');
    toggleSpeakText('results_top3', `${script} ${t.app.scamWarning}`, lang, {
      slow: slowSpeech,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      {/* Header & Read Aloud */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl text-balance">
            {t.results.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {t.results.eligible}: {eligible.length} · {t.results.maybe}: {maybe.length} · {t.results.notEligible}: {notEligible.length}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!speechEnabled}
            onClick={handleReadTop3}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-50 ${
              reading
                ? 'bg-rose-600 text-white'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            {!speechEnabled ? (
              <VolumeX className="h-4 w-4" />
            ) : reading ? (
              <Square className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            <span>
              {!speechEnabled
                ? t.settings.speechOff
                : reading
                ? t.results.stopReading
                : t.results.readTop3}
            </span>
          </button>
          <button
            type="button"
            onClick={onEditAnswers}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Pencil className="h-4 w-4 text-emerald-700" />
            <span>{t.results.editAnswers}</span>
          </button>
          <button
            type="button"
            onClick={onNewCheck}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4 text-slate-700" />
            <span>{t.results.newCheck}</span>
          </button>
          {helperMode && (
            <button
              type="button"
              onClick={onAddFamilyMember}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4 text-emerald-700" />
              <span>{t.results.addFamilyMember}</span>
            </button>
          )}
        </div>
      </div>

      {/* Scam warning & disclaimer */}
      <ScamWarningBanner lang={lang} />

      {/* Interactive filter segmented buttons */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5 w-fit">
        {(
          [
            ['all', `${t.results.allTab} (${evaluations.length})`],
            ['eligible', `${t.results.eligible} (${eligible.length})`],
            ['maybe', `${t.results.maybe} (${maybe.length})`],
            ['not_eligible', `${t.results.notEligible} (${notEligible.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              filter === key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Scheme Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {displayed.map((ev) => {
          const isSaved = savedSchemeIds.has(ev.scheme.id);
          const name = pickLocalized(ev.scheme.name, lang);
          const benefit = pickLocalized(ev.scheme.benefit, lang);

          const statusMeta =
            ev.outcome === 'eligible'
              ? {
                  icon: <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />,
                  label: t.results.eligible,
                  color: 'text-emerald-800',
                  border: 'border-emerald-200 bg-white',
                }
              : ev.outcome === 'maybe'
              ? {
                  icon: <HelpCircle className="h-5 w-5 text-amber-700 shrink-0" />,
                  label: t.results.maybe,
                  color: 'text-amber-800',
                  border: 'border-amber-200 bg-white',
                }
              : {
                  icon: <XCircle className="h-5 w-5 text-slate-400 shrink-0" />,
                  label: t.results.notEligible,
                  color: 'text-slate-600',
                  border: 'border-slate-200 bg-slate-50/70',
                };

          return (
            <article
              key={ev.scheme.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition ${statusMeta.border}`}
            >
              <div className="space-y-3">
                {/* Clean unboxed metadata row (no pills) */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className={`flex items-center gap-1.5 font-bold ${statusMeta.color}`}>
                    {statusMeta.icon}
                    <span>{statusMeta.label}</span>
                  </div>
                  <div className="text-slate-500">
                    {ev.scheme.level === 'central'
                      ? 'Central'
                      : ev.scheme.state === 'WB'
                      ? t.stateSelect.wb
                      : ev.scheme.state === 'AS'
                      ? t.stateSelect.as
                      : ev.scheme.state}
                  </div>
                </div>

                <h2 className="text-lg font-bold text-slate-900 leading-snug">{name}</h2>
                <p className="text-sm text-slate-700 leading-relaxed">{benefit}</p>

                {ev.isMigrantHomeStateMatch && (
                  <p className="text-xs font-semibold text-emerald-800">
                    {t.results.migrantHomeNote} ({ev.scheme.state})
                  </p>
                )}

                {/* Why eligible / Missing / Failed reason (plain language) */}
                {ev.outcome === 'eligible' && ev.evalResult.matchedReasons.length > 0 && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-xs text-emerald-950">
                    <span className="font-semibold">{t.results.whyEligible}: </span>
                    {ev.evalResult.matchedReasons
                      .map((m) => formatFieldLabel(m.field, lang))
                      .join(' · ')}
                  </div>
                )}

                {ev.outcome === 'maybe' && ev.evalResult.missing.length > 0 && (
                  <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-2 text-xs text-amber-950">
                    <div>
                      <span className="font-semibold">{t.results.missingInfo}: </span>
                      {ev.evalResult.missing.map((f) => formatFieldLabel(f, lang)).join(', ')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ev.evalResult.missing.slice(0, 2).map((fieldId) => (
                        <button
                          key={fieldId}
                          type="button"
                          onClick={() => onAnswerField(fieldId)}
                          className="min-h-[36px] rounded-lg bg-amber-700 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800"
                        >
                          {formatFieldLabel(fieldId, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {ev.outcome === 'not_eligible' && ev.evalResult.failedReasons.length > 0 && (
                  <div className="rounded-xl bg-slate-100 border border-slate-200 p-3 text-xs text-slate-700">
                    <span className="font-semibold">{t.results.failedReason}: </span>
                    {ev.evalResult.failedReasons
                      .map((f) => `${formatFieldLabel(f.field, lang)} (${formatFieldValue(f.field, f.actual, lang)})`)
                      .join(' · ')}
                  </div>
                )}

                {/* Document summary */}
                {ev.outcome !== 'not_eligible' && (
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                    <button
                      type="button"
                      onClick={onOpenDocuments}
                      className="inline-flex items-center gap-1.5 font-medium hover:text-emerald-700"
                    >
                      <FileText className="h-4 w-4 text-slate-500" />
                      <span className="tabular-nums">
                        {t.results.docsNeeded}: {ev.docsHave.length} {t.results.docsReadyCount} · {ev.docsMissing.length} {t.results.docsMissingCount}
                      </span>
                    </button>
                    <span>{t.results.costFree}</span>
                  </div>
                )}
              </div>

              {/* Card footer actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <SpeechToggleButton
                  speechId={`scheme_card_${ev.scheme.id}`}
                  text={`${statusMeta.label}: ${name}. ${benefit}.`}
                  lang={lang}
                  slowSpeech={slowSpeech}
                  compact
                  className="min-h-[44px] min-w-[44px]"
                  ariaLabel={`${t.consent.listenBtn}: ${name}`}
                />
                <button
                  type="button"
                  onClick={() => setSelectedEv(ev)}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  {t.results.viewDetails}
                </button>
                {ev.outcome !== 'not_eligible' && (
                  <button
                    type="button"
                    onClick={() => onSaveCase(ev)}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                      isSaved
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
                    <span>{isSaved ? t.results.savedCase : t.results.saveCase}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Scheme Detail Modal */}
      {selectedEv && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {selectedEv.scheme.level === 'central'
                    ? 'Central'
                    : selectedEv.scheme.state === 'WB'
                    ? t.stateSelect.wb
                    : selectedEv.scheme.state === 'AS'
                    ? t.stateSelect.as
                    : selectedEv.scheme.state}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {pickLocalized(selectedEv.scheme.name, lang)}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <SpeechToggleButton
                  speechId={`scheme_modal_${selectedEv.scheme.id}`}
                  text={`${pickLocalized(selectedEv.scheme.name, lang)}. ${pickLocalized(selectedEv.scheme.benefit, lang)}. ${t.results.docsNeeded}: ${selectedEv.scheme.documents.map((d) => formatDocReq(d, lang)).join(', ')}. ${t.app.scamWarning}`}
                  lang={lang}
                  slowSpeech={slowSpeech}
                  className="border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                />
                <button
                  type="button"
                  onClick={() => setSelectedEv(null)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {pickLocalized(selectedEv.scheme.benefit, lang)}
            </p>

            <ScamWarningBanner lang={lang} />

            {/* Documents */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">{t.results.docsNeeded}</h3>
              <ul className="space-y-2">
                {selectedEv.scheme.documents.map((req, idx) => {
                  const isMissing = selectedEv.docsMissing.includes(req);
                  return (
                    <li
                      key={idx}
                      className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                        isMissing
                          ? 'border-amber-200 bg-amber-50 text-amber-950'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      }`}
                    >
                      <span>{formatDocReq(req, lang)}</span>
                      <span className="text-xs font-bold">
                        {isMissing ? t.docs.missingSection : t.docs.haveSection}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Steps */}
            {selectedEv.scheme.steps && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Application Steps</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-700">
                  {(
                    selectedEv.scheme.steps[lang] ??
                    (lang === 'as' ? selectedEv.scheme.steps.bn : undefined) ??
                    selectedEv.scheme.steps.en
                  ).map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            {/* Where & Source Metadata */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
              <div>
                <strong>{t.nav.offices}: </strong>
                {selectedEv.scheme.where.office_type.map((o) => o.replace(/_/g, ' ')).join(', ')}
              </div>
              {selectedEv.scheme.source_url.startsWith('http') && (
                <div className="flex items-center gap-1.5">
                  <strong>{t.results.sourceLabel}: </strong>
                  <a
                    href={selectedEv.scheme.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 underline"
                  >
                    <span>{selectedEv.scheme.source_url}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedEv(null);
                  onOpenOffices();
                }}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <MapPin className="h-4 w-4 text-emerald-700" />
                <span>{t.nav.offices}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveCase(selectedEv);
                  setSelectedEv(null);
                }}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800"
              >
                <BookmarkPlus className="h-4 w-4" />
                <span>{t.results.saveCase}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
