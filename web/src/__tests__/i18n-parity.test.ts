import { describe, expect, it } from 'vitest';
import * as fr from '@shared/i18n/fr';
import * as en from '@shared/i18n/en';
import { LANGS } from '@shared/i18n';

// Every language must translate every French phrase: a missing one would silently show French.
const keys = (o: any, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
const dicts: Record<string, any> = { fr: fr.fr, en: en.en };

describe('translations', () => {
  it('every listed language has a dictionary', () => { for (const l of LANGS) expect(dicts[l.code], l.code).toBeTruthy(); });
  it('every language has every French phrase', () => {
    const base = keys(dicts.fr);
    for (const l of LANGS) { const have = new Set(keys(dicts[l.code])); expect(base.filter((k) => !have.has(k)), l.code).toEqual([]); }
  });
});
