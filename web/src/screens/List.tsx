import { t } from '@shared/i18n';
import { useHistory, type ListEntry } from '@shared/stores';
import { useState } from 'react';
import { formatCents } from '@shared/utils/format';
import { Screen, NavBar, LargeTitle, Button, EmptyState, Group, Cell, Confirm, haptic } from '../ui';
import { routes, useNav } from '../nav';
import { PartnerNote } from '../partner';

/** One line: a big box to tick, then what to look for on the shelf. */
function Row({ s }: { s: ListEntry }) {
  const { go } = useNav();
  const tick = useHistory((h) => h.toggleDone);
  const p = s.product, price = p.savedPrice;
  const facts = [p.brand?.split(',')[0], price?.perKgCents > 0 ? `${price.estimate ? '~ ' : ''}${formatCents(price.perKgCents)}${t(price.liquid ? 'list.perL' : 'list.perKg')}` : null].filter(Boolean).join(' · ');
  return (
    <div className={'shop' + (s.done ? ' done' : '')}>
      <button type="button" className="shop-tick" role="checkbox" aria-checked={!!s.done} aria-label={p.name} onClick={() => { haptic(s.done ? 'tap' : 'success'); tick(s.id); }}><i aria-hidden><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></i></button>
      <button type="button" className="shop-go" onClick={() => { haptic('tap'); go(routes.product(s.id)); }}>
        <span className="shop-t"><b>{p.name}</b>{facts && <span>{facts}</span>}{s.insteadOf && <span>{t('list.insteadOf', { n: s.insteadOf.name })}</span>}</span>
        {p.imageUrl && <img src={p.imageUrl} alt="" width={56} height={56} loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      </button>
    </div>
  );
}

/** The shopping list: what was chosen, ticked off on the way to the till. It lives on the device, so it works without a network. */
export default function List() {
  const { go } = useNav();
  const saved = useHistory((s) => s.saved), clearSaved = useHistory((s) => s.clearSaved), clearDone = useHistory((s) => s.clearDone);
  const [ask, setAsk] = useState(false);
  const todo = saved.filter((s) => !s.done), done = saved.filter((s) => s.done);
  return (
    <Screen>
      <NavBar />
      <LargeTitle sub={saved.length ? (todo.length ? t('list.left', { n: todo.length }) : t('list.allDone')) : undefined}>{t('tabs.list')}</LargeTitle>
      <PartnerNote compact />
      {saved.length ? <>
        <div className="shopbar" aria-hidden><i style={{ transform: `scaleX(${done.length / saved.length})` }} /></div>
        <div className="shoplist">{[...todo, ...done].map((s) => <Row key={s.id} s={s} />)}</div>
        {done.length ? <Button onPress={() => { haptic('tap'); clearDone(); }}>{t('list.clearDone', { n: done.length })}</Button> : <Button plain onPress={() => setAsk(true)}>{t('list.clear')}</Button>}
        <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={clearSaved} title={t('list.clear')} action={t('common.delete')}>{t('list.clearConfirm')}</Confirm>
      </> : <EmptyState compact icon="basket" title={t('list.emptyTitle')} actions={<Button primary onPress={() => go(routes.scan)}>{t('tabs.scan')}</Button>}>{t('list.empty')}</EmptyState>}
      <Group>
        <Cell chevron onPress={() => go(routes.history)}><b>{t('list.historyTool')}</b></Cell>
      </Group>
    </Screen>
  );
}
