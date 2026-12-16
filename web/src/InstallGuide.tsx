import { useEffect, type ReactNode } from 'react';
import { t } from '@shared/i18n';
import { Button, haptic } from './ui';
import { browser, canInstallNatively, hideHint, installNatively, platform } from './install';

const svg = { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const ICONS: Record<string, ReactNode> = {
  share: <svg {...svg} className="ig-ico"><path d="M12 15V4M8 8l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1" /></svg>,
  dots: <svg {...svg} className="ig-ico"><circle cx="5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="19" cy="12" r="1.3" fill="currentColor" /></svg>,
  bars: <svg {...svg} className="ig-ico"><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
};
/** "Touchez {share} Partager" becomes text with the real icon in it, so people recognise the button they have to find. */
const rich = (s: string): ReactNode[] => s.split(/(\{\w+\})/).map((part, i) => { const m = part.match(/^\{(\w+)\}$/); return m ? <span key={i}>{ICONS[m[1]]}</span> : part; });

/** The steps for this phone: iPhone or Android, and which browser, because the buttons are not in the same place. */
function stepsFor(): string[] {
  if (platform() === 'ios') return [t(browser() === 'safari' ? 'ig.iosSafari1' : 'ig.iosOther1'), t('ig.ios2'), t('ig.ios3')];
  const b = browser();
  const k = b === 'samsung' ? 'andSamsung' : b === 'firefox' ? 'andFirefox' : b === 'edge' ? 'andEdge' : 'andChrome';
  return [t(`ig.${k}1`), t(`ig.${k}2`), t(`ig.${k}3`)];
}

/** First-run step for phones in a browser tab: how to put Mieux on the home screen, written for this exact phone and browser. */
export default function InstallGuide({ onDone }: { onDone: () => void }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);   // the intro screen was scrolled down to its button; this one starts at the top
  const inapp = browser() === 'inapp';
  const native = platform() === 'android' && !inapp && canInstallNatively();
  const steps = inapp ? [] : stepsFor();
  const install = async () => { haptic('tap'); await installNatively(); onDone(); };
  return (
    <main className="ob ig">
      <div className="ig-body">
        <img className="ig-app" src="/icon-180.png" alt="" width={84} height={84} />
        <h1>{t('ig.title')}</h1>
        <p className="ig-why">{t('ig.why')}</p>
        {inapp ? (
          <div className="ig-warn" role="note"><b>{t('ig.inappTitle')}</b><p>{rich(t('ig.inapp'))}</p></div>
        ) : (
          <ol className="ig-steps">{steps.map((s, i) => <li key={i}><span className="ig-n">{i + 1}</span><span>{rich(s)}</span></li>)}</ol>
        )}
        {!inapp && <p className="ig-after">{t('ig.after')}</p>}
      </div>
      <div className="ig-actions">
        {native ? <Button primary onPress={install}>{t('ig.install')}</Button> : <Button primary onPress={() => { haptic('tap'); onDone(); }}>{t(inapp ? 'ig.later' : 'ig.done')}</Button>}
        {(native || !inapp) && <Button plain onPress={() => { haptic('tap'); hideHint(true); onDone(); }}>{t('ig.later')}</Button>}
      </div>
    </main>
  );
}
