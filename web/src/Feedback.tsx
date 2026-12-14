import { useState } from 'react';
import { api } from '@shared/api/client';
import { t } from '@shared/i18n';
import { Segmented } from './ui';
import { APP_VERSION } from './report';
import { clarityEvent } from './clarity';

type Kind = 'idea' | 'bug' | 'price' | 'other';

/** In-app feedback: a topic and a message, sent anonymously (no session id). On a product page the barcode goes along. */
export function FeedbackModal({ barcode, kind: k0 = 'idea', onClose }: { barcode?: string; kind?: Kind; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(k0), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(false), [ok, setOk] = useState(false);
  const valid = msg.trim().length >= 3;
  const send = async () => {
    setBusy(true); setErr(false);
    try { await api.sendFeedback({ kind, message: msg.trim().slice(0, 2000), barcode, path: location.pathname.slice(0, 200), version: APP_VERSION }); setOk(true); clarityEvent('feedback_' + kind); setTimeout(onClose, 1600); }
    catch { setErr(true); }
    finally { setBusy(false); }
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fb-title" onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(20,32,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: 440, background: 'var(--card, #fff)', borderRadius: 18, padding: '24px 20px 20px', boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <button type="button" aria-label={t('fb.close')} onClick={onClose} style={{ position: 'absolute', top: 6, right: 6, width: 44, height: 44, border: 0, background: 'none', fontSize: 26, lineHeight: 1, color: 'var(--mut)', cursor: 'pointer' }}>×</button>
        {ok ? <b id="fb-title" role="status" style={{ fontSize: 18 }}>{t('fb.thanks')}</b> : <>
          <b id="fb-title" style={{ fontSize: 20 }}>{t('fb.title')}</b>
          <div style={{ margin: '14px 0 10px' }} aria-label={t('fb.kinds')}>
            <Segmented value={kind} onChange={(x) => setKind(x as Kind)} options={(['idea', 'bug', 'price', 'other'] as const).map((x) => ({ key: x, label: t('fb.' + x) }))} />
          </div>
          <label htmlFor="fb-msg" className="sm" style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>{t('fb.label')}</label>
          <textarea id="fb-msg" autoFocus rows={5} maxLength={2000} placeholder={t('fb.ph')} value={msg} onChange={(e) => setMsg(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--line)', font: 'inherit', fontSize: 16, resize: 'vertical' }} />
          <p className="mut sm" style={{ margin: '8px 0 0', lineHeight: 1.45 }}>{t('fb.anon')}</p>
          <button type="button" className="btn primary" disabled={busy || !valid} onClick={send} style={{ width: '100%', marginTop: 12 }}>{t('fb.send')}</button>
          {err && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--bad)' }}>{t('fb.error')}</p>}
        </>}
      </div>
    </div>
  );
}
