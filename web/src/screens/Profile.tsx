import { api } from '@shared/api/client';
import { t, isLang, LANGS } from '@shared/i18n';
import { clearAll } from '@shared/storage';
import { wipeLocalData } from '../wipe';
import { countingOff, setCounting } from '../usage';
import { NewsModal, newsState } from '../NewsSignup';
import { FeedbackModal } from '../Feedback';
import { useProfile, useHistory } from '@shared/stores';
import { useState } from 'react';
import { Screen, NavBar, LargeTitle, Section, Chips, Chip, Group, Cell, Segmented, Confirm, ChainLogo } from '../ui';
import { COUNTRIES, chainsFor, type Country } from '@shared/chains';
import { PartnerNote } from '../partner';
import { isInstalled, openInstall } from '../install';
import { APP_VERSION } from '../report';

// Diet and allergen settings are hidden during the pilot (saved choices still apply). Set to true to bring them back.
const SHOW_DIET = false;

export default function Profile() {
  const p = useProfile();
  const hist = useHistory();
  const [, setTick] = useState(0);
  const exp = async () => { const d = { server: await api.exportData().catch(() => null), device: hist.exportAll(), zone: p.zone }; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })); a.download = 'mieux-donnees.json'; a.click(); };
  const [askErase, setAskErase] = useState(false), [news, setNews] = useState(false), [fb, setFb] = useState(false), [allShops, setAllShops] = useState(false);
  const shops = chainsFor(p.country), mine = (p.chains ?? []).filter((id) => shops.some((c) => c.id === id));
  const shown = allShops ? shops : shops.filter((c, i) => i < 9 || mine.includes(c.id));
  const erase = async () => { await api.deleteAccount().catch(() => undefined); hist.clear(); clearAll(); p.reset(); await wipeLocalData(); location.href = '/'; };
  return (
    <Screen>
      <NavBar />
      <LargeTitle>{t('profile.title')}</LargeTitle>
      <Section title={t('simple.loc')}>
        <input value={p.name ?? ''} onChange={(e) => p.setName(e.target.value)} placeholder={t('about.namePh')} autoComplete="given-name" />
      </Section>
      <Section title={t('profile.language')}>
        <Segmented value={p.language ?? 'fr'} onChange={(k) => { if (isLang(k)) { p.setLanguage(k); setTick((n) => n + 1); } }} options={LANGS.map((l) => ({ key: l.code, label: l.name }))} />
      </Section>
      {COUNTRIES.length > 1 && <Section title={t('profile.country')}>
        {COUNTRIES.length > 1 && <Segmented value={p.country ?? 'FR'} onChange={(k) => p.setCountry(k as Country)} options={COUNTRIES.map((c) => ({ key: c, label: t('country.' + c) }))} />}
        {p.country === 'US' && <p className="mut sm">{t('country.usNote')}</p>}
      </Section>}
      <Section title={t('shops.title')}>
        <PartnerNote />
        <Chips>{shown.map((c) => <Chip key={c.id} on={mine.includes(c.id)} onPress={() => p.toggleChain(c.id)}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ChainLogo id={c.id} name={c.name} size={20} />{c.name}</span></Chip>)}
          {shown.length < shops.length && <Chip onPress={() => setAllShops(true)}>{t('shops.more', { n: shops.length - shown.length })}</Chip>}</Chips>
        <p className="mut sm">{mine.length ? t('shops.some', { n: mine.length }) : t('shops.none')}{mine.length > 0 && <> · <a href="#" onClick={(e) => { e.preventDefault(); p.setChains([]); }}>{t('shops.clear')}</a></>}</p>
      </Section>
      {SHOW_DIET && <>
      <Section title={t('profile.diet')}><Segmented value={p.diet} onChange={(k) => p.setDiet(k as 'omnivore' | 'vegetarian' | 'vegan')} options={(['omnivore', 'vegetarian', 'vegan'] as const).map((d) => ({ key: d, label: t('diets.' + d) }))} /></Section>
      <Section title={t('profile.restrictions')}><Chips>{['gluten', 'milk', 'peanuts', 'nuts'].map((a) => <Chip key={a} on={p.allergens.includes(a)} onPress={() => p.toggleAllergen(a)}>{t('diets.' + a)}</Chip>)}</Chips><p className="mut sm">{t('onboarding.allergyNote')}</p></Section>
      </>}
      <Section title={t('profile.contactTitle')}>
        <Group>
          <Cell onPress={() => setFb(true)} chevron><div>{t('fb.open')}</div><div className="mut sm">{t('fb.openSub')}</div></Cell>
          {!isInstalled() && <Cell onPress={openInstall} chevron>{t('pwa.profile')}</Cell>}
          <Cell onPress={() => { window.location.href = `mailto:bonjourmieuxmanger@gmail.com?subject=${encodeURIComponent(t('profile.contactSubject'))}`; }} chevron>
            <div>{t('profile.contact')}</div><div className="mut sm">{t('profile.contactSub')} · bonjourmieuxmanger@gmail.com</div>
          </Cell>
          <Cell onPress={() => setNews((v) => !v)} chevron>{t(newsState() ? 'profile.newsOn' : 'profile.newsOff')}</Cell>
        </Group>
      </Section>
      <Section title={t('profile.localTitle')}>
        <Group>
          <Cell onPress={exp} chevron>{t('profile.export')}</Cell>
          <Cell onPress={() => setAskErase(true)}><span style={{ color: 'var(--bad)' }}>{t('profile.erase')}</span></Cell>
          <Cell onPress={() => { setCounting(countingOff()); location.reload(); }}>{t(countingOff() ? 'profile.countOn' : 'profile.countOff')}</Cell>
        </Group>
      </Section>
      <Section>
        <Group>
          <Cell onPress={() => { location.href = '/methode'; }} chevron>{t('profile.method')}</Cell>
          <Cell onPress={() => { location.href = '/confidentialite'; }} chevron>{t('profile.privacy')}</Cell>
          <Cell onPress={() => { location.href = '/cgu'; }} chevron>{t('profile.terms')}</Cell>
          <Cell onPress={() => { location.href = '/mentions-legales'; }} chevron>{t('profile.legal')}</Cell>
          <Cell><span style={{ fontSize: 12, opacity: 0.7 }}>{t('profile.rights', { y: new Date().getFullYear() })}</span></Cell>
        </Group>
      </Section>
      {news && <NewsModal onClose={() => setNews(false)} />}
      {fb && <FeedbackModal onClose={() => setFb(false)} />}
      <Confirm open={askErase} onClose={() => setAskErase(false)} onConfirm={erase} title={t('profile.erase')} action={t('profile.erase')}>{t('profile.eraseConfirm')}</Confirm>
      <p className="about-credit">{t('brand.credit')}<br />Mieux {APP_VERSION}</p>
    </Screen>
  );
}
