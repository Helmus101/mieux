import { fr } from './fr';
import { en } from './en';
import { localizeMoney } from '../utils/money';

// To add a language: copy en.ts to <code>.ts, translate it, and add one line here and one in LANGS (the test lists any missing phrase).
const dicts: Record<string, any> = { fr, en };
export const LANGS = [{ code: 'fr', name: 'Français' }, { code: 'en', name: 'English' }] as const;
export type Lang = (typeof LANGS)[number]['code'];
export const isLang = (l: unknown): l is Lang => LANGS.some((x) => x.code === l);
let locale: Lang = 'fr';
export const getLocale = () => locale;
export const setLocale = (l: string) => {
  if (!isLang(l)) return;
  locale = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
};
/** The browser's preferred language when we have it, otherwise French. */
export function detectLang(): Lang {
  const prefs = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
  for (const p of prefs) { const c = (p || '').slice(0, 2).toLowerCase(); if (isLang(c)) return c; }
  return 'fr';
}

/** t('home.title') or t('home.boughtN', { n: 3 }) */
export function t(path: string, vars?: Record<string, string | number>): string {
  const d = dicts[locale] ?? fr;
  const v = path.split('.').reduce((o: any, k) => (o == null ? o : o[k]), d) ?? path.split('.').reduce((o: any, k) => (o == null ? o : o[k]), fr);
  if (typeof v !== 'string') return path;
  if (!vars) return localizeMoney(v);
  const plural = typeof vars.n === 'number' ? vars.n > 1 : Number(vars.n) > 1;
  return localizeMoney(v.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')).replace(/\(s\)/g, plural ? 's' : ''));
}
