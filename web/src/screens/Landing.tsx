import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { t, setLocale, isLang, LANGS, getLocale } from '@shared/i18n';
import { load } from '@shared/storage';
import { useProfile } from '@shared/stores';
import { isDesktop } from '../mobileDetect';
import '../landing.css';

// The landing uses the language saved in the app profile, else the browser's language (French when neither matches).
const _savedLang = load<{ language?: string } | null>('fiq_profile', null)?.language;
setLocale(isLang(_savedLang) ? _savedLang : 'fr');   // French unless the person chose otherwise

// Drawn, not emoji: Windows shows flag emoji as two letters.
const FLAGS: Record<string, JSX.Element> = {
  fr: <svg viewBox="0 0 3 3" aria-hidden><path fill="#002654" d="M0 0h1v3H0z" /><path fill="#fff" d="M1 0h1v3H1z" /><path fill="#CE1126" d="M2 0h1v3H2z" /></svg>,
  en: <svg viewBox="15 0 30 30" preserveAspectRatio="xMidYMid slice" aria-hidden><clipPath id="ukc"><path d="M30 15h30v15zv15H0zH0V0zV0h30z" /></clipPath><path fill="#012169" d="M0 0h60v30H0z" /><path stroke="#fff" strokeWidth="6" d="M0 0l60 30m0-30L0 30" /><path stroke="#C8102E" strokeWidth="4" clipPath="url(#ukc)" d="M0 0l60 30m0-30L0 30" /><path stroke="#fff" strokeWidth="10" d="M30 0v30M0 15h60" /><path stroke="#C8102E" strokeWidth="6" d="M30 0v30M0 15h60" /></svg>,
};

const CONTACT = 'bonjourmieuxmanger@gmail.com';

// What a score-only scanner does not do: the four things the app adds.

function Qr({ url }: { url: string }) {
  const q = qrcode(0, 'M');
  q.addData(url); q.make();
  return <div className="lp-qr" role="img" aria-label={url} dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) }} />;
}

export default function Landing({ onEnter }: { onEnter: () => void }) {
  const desktop = isDesktop();
  const root = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState(getLocale());
  const pick = (l: string) => { if (!isLang(l)) return; useProfile.getState().setLanguage(l); setLang(l); };
  // Sections ease in as they scroll into view; the hidden state only exists once this runs, so without JS nothing is hidden.
  useEffect(() => {
    const el = root.current; if (!el || !('IntersectionObserver' in window)) return;
    el.classList.add('js-rv');
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    el.querySelectorAll('.lp-sec h2, .lp-sec .lp-lead, .lp-rule, .lp-steps li, .lp-vs-row, .lp-phone>*').forEach((n, i) => { (n as HTMLElement).style.setProperty('--d', `${(i % 3) * 60}ms`); n.classList.add('rv'); io.observe(n); });
    return () => io.disconnect();
  }, []);
  return (
    <div className="landing" ref={root}>
      <header className="lp-nav">
        <a className="lp-word" href="/" aria-label="Mieux"><img src="/logo.svg" alt="" width={24} height={24} />mieux</a>
        <div className="lp-nav-end">
          <div className="lp-langs" role="group" aria-label={t('profile.language')}>
            {LANGS.map((l) => (
              <button key={l.code} type="button" className="lp-flag" lang={l.code} aria-label={l.name} title={l.name} aria-pressed={lang === l.code} onClick={() => pick(l.code)}>{FLAGS[l.code]}</button>
            ))}
          </div>
          <button className="lp-btn lp-btn-sm" onClick={onEnter}>{t('land.cta')}</button>
        </div>
      </header>

      <main>
      <section className="lp-hero">
        <div className="lp-hero-copy">
          <h1 className="lp-h1">{t('land.h1a')} <span className="lp-h1-tail">{t('land.h1b')}</span></h1>
          <div className="lp-cta">
            <button className="lp-btn lp-btn-lg" onClick={onEnter}>{t('land.ctaMain')}</button>
            <p className="lp-trust">{t('land.ctaFree')}</p>
          </div>
        </div>

      </section>

      <section className="lp-sec" id="who">
        <h2>{t('land.whoTitle')}</h2>
        <p className="lp-lead">{t('land.whoLead')}</p>
        <div className="lp-rule-grid">
          {(['who1', 'who2', 'who3'] as const).map((k) => (
            <div className="lp-rule" key={k}><b>{t('land.' + k + 't')}</b><p>{t('land.' + k + 'd')}</p></div>
          ))}
        </div>
      </section>

      <section className="lp-sec" id="how">
        <h2>{t('land.howTitle')}</h2>
        <p className="lp-lead">{t('land.howLead')}</p>
        <ol className="lp-steps">
          {(['s1', 's2', 's3'] as const).map((k, i) => (
            <li key={k}><span className="lp-n">{i + 1}</span><div><b>{t('land.' + k + 't')}</b><p>{t('land.' + k + 'd')}</p></div></li>
          ))}
        </ol>
      </section>

      <section className="lp-sec" id="budget">
        <h2>{t('land.budgetTitle')}</h2>
        <dl className="lp-vs">
          {(['b1', 'b2', 'b4'] as const).map((k) => (
            <div className="lp-vs-row" key={k}>
              <dt>{t('land.' + k + 't')}</dt>
              <dd className="lp-us">{t('land.' + k + 'd')}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="lp-sec lp-partner" id="mairies">
        <h2>{t('land.cityTitle')}</h2>
        <p className="lp-lead">{t('land.cityLead')}</p>
        <div className="lp-rule-grid">
          {(['city1', 'city2', 'city3'] as const).map((k) => (
            <div className="lp-rule" key={k}><b>{t('land.' + k + 't')}</b><p>{t('land.' + k + 'd')}</p></div>
          ))}
        </div>
        <div className="lp-cta"><a className="lp-btn lp-btn-lg" href={`mailto:${CONTACT}?subject=${encodeURIComponent(t('land.citySubject'))}`}>{t('land.cityCta')}</a><p className="lp-trust">{CONTACT}</p></div>
      </section>

      {desktop && (
        <section className="lp-sec lp-phone" id="phone">
          <Qr url={`${window.location.origin}/app`} />
          <div>
            <h2>{t('land.mobTitle')}</h2>
            <p className="lp-lead">{t('land.mobSub')}</p>
          </div>
        </section>
      )}

      <section className="lp-sec lp-final">
        <h2>{t('land.finalTitle')}</h2>
        <p className="lp-lead">{t('land.finalSub')}</p>
        <div className="lp-cta"><button className="lp-btn lp-btn-lg" onClick={onEnter}>{t('land.ctaMain')}</button></div>
      </section>

      </main>

      <footer className="lp-foot">
        <span>{t('land.foot')} · <a href="/blog">Blog</a> · <a href="/mentions-legales">{t('profile.legal')}</a> · <a href="/confidentialite">{t('profile.privacy')}</a> · <a href="/cgu">{t('profile.terms')}</a><br /><span className="lp-measure">{t('land.measure')}</span><br />{t('profile.rights', { y: new Date().getFullYear() })}<br />{t('land.contact')} <a href={`mailto:${CONTACT}`}>{CONTACT}</a></span>
        <button className="lp-link" onClick={onEnter}>{t('land.cta')}</button>
      </footer>
    </div>
  );
}
