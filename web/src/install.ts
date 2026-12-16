// Is this a phone browser tab (not the installed app)? Drives the "add to home screen" hint.
export type Platform = 'ios' | 'android' | 'other';

export function platform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/i.test(ua) ? 'android' : 'other';
}

export const isInstalled = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { return false; }
};

/** Phone, in a normal browser tab: the case where the install hint helps. */
export const shouldHint = () => platform() !== 'other' && !isInstalled();

// × hides the banner until the page is loaded again; "Plus tard" hides it for 5 days. Otherwise it shows on every fresh load.
const KEY = 'mieux_install_hidden_until', LATER_DAYS = 5;
let dismissed = false;
export const hintHidden = () => { if (dismissed) return true; try { return Number(localStorage.getItem(KEY) ?? 0) > Date.now(); } catch { return false; } };
export const hideHint = (later = false) => {
  dismissed = true;
  if (later) { try { localStorage.setItem(KEY, String(Date.now() + LATER_DAYS * 864e5)); } catch { /* storage unavailable */ } }
};

export const OPEN_EVENT = 'mieux:install';
export const openInstall = () => window.dispatchEvent(new Event(OPEN_EVENT));

/** Phone or tablet (touch device). */
export const isPhone = () => platform() !== 'other';

export const APP_PATH = '/app';

/** The landing page lives only at the root, on every device. Only the installed app on a phone or tablet skips it (the home-screen
 *  icon opens /app anyway). Deep links and ?app go straight to the app.
 *  A computer never lands inside the app by surprise, not even in an installed window or a tab where the app was already opened. */
export const wantsLanding = () => {
  if (typeof window === 'undefined' || (isPhone() && isInstalled())) return false;
  return window.location.pathname === '/' && !new URLSearchParams(window.location.search).has('app');
};

/** Which browser the phone is using: the exact steps to add the app differ (and an in-app browser, like Facebook's, cannot install at all). */
export type Browser = 'inapp' | 'safari' | 'chrome' | 'samsung' | 'firefox' | 'edge' | 'other';
export function browser(): Browser {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|MicroMessenger|Line\/|Twitter|LinkedInApp|Pinterest|; wv\)/i.test(ua)) return 'inapp';
  if (/EdgA|EdgiOS|Edg\//.test(ua)) return 'edge';
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/Firefox|FxiOS/i.test(ua)) return 'firefox';
  if (/CriOS|Chrome/i.test(ua)) return 'chrome';
  if (/Safari/i.test(ua)) return 'safari';
  return 'other';
}

// Chrome-family browsers on Android can install with one tap: the browser offers the prompt once, and it is kept here for the first-run guide.
interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null;
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; });
export const canInstallNatively = () => deferred !== null;
export async function installNatively(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred; deferred = null;
  await ev.prompt();
  return (await ev.userChoice.catch(() => null))?.outcome === 'accepted';
}
