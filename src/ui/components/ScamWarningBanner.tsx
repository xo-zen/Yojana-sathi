import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { LanguageCode } from '../../engine/types';
import { getDict } from '../../i18n';

export const ScamWarningBanner: React.FC<{ lang: LanguageCode }> = ({ lang }) => {
  const t = getDict(lang);
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
      <div className="space-y-1 text-sm">
        <p className="font-semibold">{t.app.scamWarning}</p>
        <p className="text-xs text-amber-900/90">{t.app.disclaimer}</p>
      </div>
    </div>
  );
};
