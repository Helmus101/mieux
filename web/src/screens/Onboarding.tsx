import { t, setLocale } from '@shared/i18n';
import { useRef, useState } from 'react';
import { useProfile } from '@shared/stores';
import InstallGuide from '../InstallGuide';
import { hintHidden, shouldHint } from '../install';
import { routes, useNav } from '../nav';
import { Button, Brand, Segmented } from '../ui';
import { countOnboarding } from '../usage';
import { COUNTRIES, type Country } from '@shared/chains';
import qrcode from 'qrcode-generator';
import { isPhone, getAppUrl } from '../mobileDetect';

/** A scannable code that sends the laptop visitor to the phone, where the camera is. */
function PhoneQr() {
  const q = qrcode(0, 'M');
  q.addData(getAppUrl()); q.make();
  return <div className="ob-qr" role="img" aria-label={t('welcome.qrAlt')} dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }) }} />;
}

export default function Onboarding() {
  const p = useProfile();
  const { go } = useNav();   // when onboarding ends the person lands on the scanner, wherever the URL pointed
  const [guide, setGuide] = useState(false);
  // The press of "Commencer" is what is counted, so it is counted when pressed: on a phone the install guide comes next, and someone who
  // leaves there (or switches to the home-screen icon) was missed when the count waited for the guide to close. Once per mount.
  const counted = useRef(false);
  const countOnce = () => { if (!counted.current) { counted.current = true; countOnboarding(); } };
  const finish = () => { if (!p.priorities.length) p.setPriorities(['value']); p.finish(); countOnce(); go(routes.scan); };
  // A new phone user in a browser tab is walked through adding the app to the home screen before the first scan.
  if (guide) return <InstallGuide onDone={finish} />;
  // On a laptop or a tablet the scanner has no camera worth using: the page is one big QR code, and "continue here" is a small link.
  if (!isPhone()) return (
    <main className="ob ob-desk">
      <Segmented value={p.language ?? 'fr'} onChange={(k) => { p.setLanguage(k as 'fr' | 'en'); setLocale(k as 'fr' | 'en'); }} options={[{ key: 'fr', label: 'Français' }, { key: 'en', label: 'English' }]} />
      <div className="ob-desk-body">
        <Brand size={44} big />
        <h1>{t('welcome.qrTitle')}</h1>
        <PhoneQr />
        <p className="ob-desk-sub">{t('welcome.qrSub')}</p>
        <button type="button" className="ob-desk-skip" onClick={finish}>{t('welcome.qrSkip')}</button>
      </div>
    </main>
  );
  return (
    <main className="ob">
      <Segmented value={p.language ?? 'fr'} onChange={(k) => { p.setLanguage(k as 'fr' | 'en'); setLocale(k as 'fr' | 'en'); }} options={[{ key: 'fr', label: 'Français' }, { key: 'en', label: 'English' }]} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Brand size={52} big /><p className="mut" style={{ margin: '6px 0 18px' }}>{t('brand.tagline')}</p><h1>{t('welcome.title')}</h1><ul className="ob-points"><li>{t('welcome.p1')}</li><li>{t('welcome.p2')}</li><li>{t('welcome.p3')}</li></ul>
        <p className="mut sm" role="note" style={{ marginTop: 14, lineHeight: 1.45 }}>{t('welcome.prices')}</p>
      </div>
      {COUNTRIES.length > 1 && <Segmented value={p.country ?? 'FR'} onChange={(k) => p.setCountry(k as Country)} options={COUNTRIES.map((c) => ({ key: c, label: t('country.' + c) }))} />}
      <Button primary onPress={() => { countOnce(); if (shouldHint() && !hintHidden()) setGuide(true); else finish(); }}>{t('welcome.start')}</Button>
    </main>
  );
}
