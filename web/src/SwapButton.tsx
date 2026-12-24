import { needsOf, useHistory, useProfile } from '@shared/stores';
import { t } from '@shared/i18n';
import { haptic } from './ui';
import { toast } from './toast';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** One tap: this product goes on the list instead of the scanned one, and the choice is remembered. A second tap forgets it. */
export default function SwapButton({ product, original, className = '' }: { product: any; original: { id: string; name: string }; className?: string }) {
  const on = useHistory((s) => s.swaps[original.id]?.id === product?.id && s.saved.some((x) => x.id === product?.id));
  const choose = useHistory((s) => s.chooseInstead), forget = useHistory((s) => s.forgetSwap);
  const needs = useProfile(needsOf);
  if (!product?.id) return null;
  return (
    <button type="button" className={'swapbtn ' + className + (on ? ' on' : '')} aria-pressed={on} aria-label={`${t('list.save')} : ${product.name}`}
      onClick={(e) => {
        e.stopPropagation(); haptic(on ? 'tap' : 'success');
        if (on) { forget(original.id); toast(t('list.removed'), { undo: () => choose(product, original, needs) }); } else { choose(product, original, needs); toast(t('list.saved')); }
      }}>
      <svg viewBox="0 0 24 24" aria-hidden>{on ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}</svg>
    </button>
  );
}
