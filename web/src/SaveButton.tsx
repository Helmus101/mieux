import { useHistory } from '@shared/stores';
import { t } from '@shared/i18n';
import { haptic } from './ui';
import { toast } from './toast';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Adds a product to (or removes it from) the shopping list: a plus, then a check. */
export default function SaveButton({ product }: { product: any }) {
  const saved = useHistory((s) => s.saved.some((x) => x.id === product?.id));
  const toggle = useHistory((s) => s.toggleSaved);
  if (!product?.id) return null;
  return (
    <button className={'iconbtn addbtn' + (saved ? ' on' : '')} aria-pressed={saved} aria-label={t('list.save')}
      onClick={(e) => { e.stopPropagation(); haptic(saved ? 'tap' : 'success'); toggle(product); toast(t(saved ? 'list.removed' : 'list.saved'), { undo: () => toggle(product) }); }}>
      <svg viewBox="0 0 24 24" aria-hidden>{saved ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}</svg>
    </button>
  );
}
