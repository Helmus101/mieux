// Soft e-mail wall check: seeds N scanned products and drives the built app (npm run build && npx vite preview).
import { chromium } from 'playwright';
const P = { onboarded: true, priorities: ['value'], diet: 'omnivore', allergens: [], name: '', place: null, chains: [], strictAdditives: true, country: 'FR', language: 'fr' };
const scans = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, at: Date.now() - i, product: { id: 'p' + i, name: 'x' + i } }));
const b = await chromium.launch();
let bad = 0;
const run = async (n, later, want, act) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([p, s, l]) => { localStorage.setItem('mx_no_count', '1'); localStorage.setItem('fiq_profile', JSON.stringify(p)); localStorage.setItem('fiq_h_scans', JSON.stringify(s)); if (l) localStorage.setItem('mx_news_later', String(l)); }, [P, scans(n), later]);
  await ctx.route('**/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  const pg = await ctx.newPage(); await pg.goto((process.argv[2] || 'http://127.0.0.1:4173') + '/app/list'); await pg.waitForTimeout(2000);
  const shown = (await pg.getByRole('dialog').count()) > 0;
  if (shown !== want) bad++;
  let out = `${n} scans, later=${later}: wall ${shown ? 'SHOWN' : 'hidden'} (expected ${want ? 'shown' : 'hidden'})`;
  if (act === 'later' && shown) {
    await pg.getByRole('button', { name: 'Plus tard' }).click(); await pg.waitForTimeout(300);
    out += ` -> Plus tard: ${await pg.getByRole('dialog').count() ? 'still open' : 'closed'}, saved=${await pg.evaluate(() => localStorage.getItem('mx_news_later'))}`;
    await pg.reload(); await pg.waitForTimeout(1500); out += `, reload: ${await pg.getByRole('dialog').count() ? 'SHOWN' : 'hidden'}`;
  }
  if (act === 'email' && shown) {
    await pg.fill('input[type=email]', 'test@exemple.fr'); await pg.getByRole('button', { name: 'Continuer' }).click(); await pg.waitForTimeout(2000);
    out += ` -> e-mail: ${await pg.getByRole('dialog').count() ? 'still open' : 'closed'}, mx_news=${await pg.evaluate(() => localStorage.getItem('mx_news'))}`;
  }
  if (act === 'shot') await pg.screenshot({ path: process.env.SHOT || 'wall.png' });
  console.log(out); await ctx.close();
};
await run(20, 0, false); await run(49, 0, false); await run(50, 0, true, 'shot'); await run(50, 0, true, 'later'); await run(74, 50, false); await run(75, 50, true, 'email');
await b.close();
process.exit(bad ? 1 : 0);
