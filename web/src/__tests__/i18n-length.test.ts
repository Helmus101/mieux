import { describe, expect, it } from 'vitest';
import { fr } from '@shared/i18n/fr';
import { en } from '@shared/i18n/en';
import { LANGS } from '@shared/i18n';

// Short lines are read in the aisle and convert better. A failure names the key: shorten the text, or (for a real explanation) add it to LONG.
const dicts: Record<string, any> = { fr, en };
const flat = (o: any, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, p + k + '.') : [[p + k, String(v)]]));
const MAX = 140, MAX_LONG = 220;
const LONG = /^(score\.(pqWhat[123]|method3?)|profile\.howText|usage\.how|ig\.inapp|pwa\.)/;

describe('copy length', () => {
  for (const l of LANGS) {
    it(`${l.code}: no phrase is too long`, () => {
      const over = flat(dicts[l.code]).filter(([k, v]) => v.length > (LONG.test(k) ? MAX_LONG : MAX)).map(([k, v]) => `${k} (${v.length})`);
      expect(over).toEqual([]);
    });
    it(`${l.code}: landing headline and cards stay short`, () => {
      const land = flat(dicts[l.code].land).map(([k, v]) => [k, v] as [string, string]);
      const get = (k: string) => land.find(([x]) => x === k)![1];
      expect(get('h1a').length).toBeLessThanOrEqual(40);
      expect(get('h1b').length).toBeLessThanOrEqual(110);
      const cards = land.filter(([k]) => /^(who|s|b|city)\d+d$/.test(k) && !/^b3/.test(k)).filter(([, v]) => v.length > 110).map(([k, v]) => `land.${k} (${v.length})`);
      expect(cards).toEqual([]);
    });
  }
});
