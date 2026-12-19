import React from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import Root from './Root';
import { applyPartnerLink } from './partner';
import { setApiBase, setStrict } from '@shared/config';
import { useProfile } from '@shared/stores';
import { installErrorReporting } from './report';
import { registerServiceWorker } from './sw-client';
import { watchCanonical } from './canonical';
// index.css is imported by App: the landing page has its own stylesheet and no app CSS.

const envBase = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL;
if (envBase) setApiBase(envBase);

// Always use strict mode (Yuka-like additive evaluation)
setStrict(true);
installErrorReporting();
// The home address is no longer asked for: distances always start from where you are. Forget one saved by an earlier version so it cannot filter results silently.
if (useProfile.getState().place) useProfile.getState().setPlace(null);

// Start downloading the app's first screens in parallel with the shell instead of one after the other (phones skip the landing page).
if (/iPhone|iPod|Android/i.test(navigator.userAgent) || window.location.pathname.startsWith('/app')) {
  void import('./App'); void import('./screens/Scan'); void import('./screens/Onboarding');
  // Once the first screen is up, fetch the scanner too so the Scan button opens at once.
  const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
  idle(() => {
    void import('./screens/Scan'); void import('./scanner').then((m) => m.preloadDecoder());
    // The other tabs too, so tapping Profil never waits on (or fails to download) a script.
    void import('./screens/Profile'); void import('./screens/Product'); void import('./screens/Alternatives'); void import('./screens/History');
  });
}

applyPartnerLink();   // /intermarche or ?store=intermarche preselects that store, before the first render
watchCanonical();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
    <Analytics />
  </React.StrictMode>,
);

registerServiceWorker();
