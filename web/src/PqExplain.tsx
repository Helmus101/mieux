import { useState } from 'react';
import { t } from '@shared/i18n';
import { Sheet } from './ui';

/** A small "?" link that opens a plain-language explanation of the price-quality score. */
export default function PqExplain({ label, usual }: { label?: boolean; usual?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="pqinfo" aria-label={t(usual ? 'score.usualWhatTitle' : 'score.pqWhatTitle')} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>{label ? t('score.pqWhatLink') : '?'}</button>
    <Sheet open={open} onClose={() => setOpen(false)} title={t(usual ? 'score.usualWhatTitle' : 'score.pqWhatTitle')}>
      <p>{t(usual ? 'score.usualWhat1' : 'score.pqWhat1')}</p>
      <p>{t(usual ? 'score.usualWhat2' : 'score.pqWhat2')}</p>
      <p className="mut sm">{t(usual ? 'score.usualWhat3' : 'score.pqWhat3')}</p>
    </Sheet>
  </>;
}
