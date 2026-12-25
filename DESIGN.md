# Design

Derived from `web/src/index.css`, `web/src/landing.css` and `shared/theme.ts`. Update those first; this file follows.

## Character
Quiet, Apple-adjacent utility: neutral surfaces, one deep green accent, large tightly tracked headlines, pill actions, almost no shadow in the app. Landing adds one lifted "product shot" card.

## Color
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #FFFFFF | #0D1210 | page |
| `--card` / `--bg2` | #F5F5F7 | #151C18 | cards, alternate bands |
| `--ink` | #14201A (app) / #1D1D1F (landing) | #F2F5F3 | text |
| `--mut` / `--soft` | #5A6660 / #636366 | #A3AFA8 | secondary text |
| `--leaf` / `--accent` | #1F4D3A | #6FCF97 | primary action, links, kickers |
| `--olive` | #7FA65A | #9CBE77 | good-ish tone |
| `--clay` | #F26B3A | #FF8A5C | caution tone |
| `--warn` | #D95A22 | #FF9A6B | low score |
| `--bad` | #A33B2B | #E4695A | harmful / error |
| `--line` | rgba(60,60,67,.16) | #24302A | hairlines |

Score tones: g, g2, y, w, b map to accent, olive, clay, warn, bad. The app is light mode only (no dark theme).

## Typography
Two voices. Display: Archivo at 76% width, weight 800, tracking -.03 to -.04em, for titles, scores and prices (the landing's face, loaded without blocking first paint). Body: system stack (SF Pro / Segoe / Roboto), tabular numerals. Scores are set at 76-104px against 13px captions. Landing H1 `clamp(44px, 6vw, 68px)` desktop, `clamp(36px, 10.4vw, 44px)` phone, weight 700, tracking -.045em; H2 `clamp(30px, 5.4vw, 56px)`; body 17px; small print 12-13px. App h2 16px/600, h3 17px/600.

## Shape and space
Radius 8 / 12 (app), 14-28 (landing cards), pills 999px for buttons. Landing page gutter `max(clamp(20px,5vw,40px), (100% - 1040px)/2)`; sections 64-128px vertical.

## Components
- Primary button: leaf fill, pill, min height 44px (32px in the nav bar), press scale .97.
- Card: `--card` fill, no border, no shadow in the app.
- Score badge: warn/tone fill, white number, `/100` suffix.
- Price figure: bold per-kilo price plus a pill diff (green down, grey up).
- Inputs: tinted fill, 12px radius, 3px tint focus ring; focus-visible 2px outline.

## Motion
Arrival is choreographed on the product and alternatives screens: header, then scores (which count up over 900ms, quart ease-out, the second 140ms after the first), then details, then the call to action, each a 14px rise on transform and opacity only. Cards on the alternatives screen stagger by 70ms. All of it is off under `prefers-reduced-motion` (figures show their final value at once).
Hero entrance only (12px rise, .5s, ease `cubic-bezier(.32,.72,0,1)`); landing sections fade in on scroll. Nothing loops. All motion off under `prefers-reduced-motion`; blur off under `prefers-reduced-transparency`.

## In the aisle (2026-12-24)
The scanner is the home screen. Its controls (photo, Ma liste, Profil) are a bottom bar, within reach of the thumb that holds the phone; only the torch stays on top. One scan answers on one card, without another tap: product, two scores, save. When a score is not green, or the product conflicts with an allergy or a diet, the card also puts forward one better option (green row: why, name, its quality, price difference per kilo). A good product only gets a quiet "Voir les alternatives": pushing a replacement for a good choice is noise. The row never offers a cheaper product that loses more than 15 quality points. The full page is a history entry, so the phone's back gesture closes it. A network failure says so and retries by itself; it is never shown as "product not found".

One + per card: on a weak product it adds the better option, on a good one the product itself. Never two save actions at once. The + becomes a check; the choice returns as "Votre choix" at the next scan. Ma liste is for ticking off: 56 px boxes, ticked lines go to the bottom, one button clears them.

## Polish pass (2026-12-25)
On an alternatives card nothing covers the photo but the Valeur badge: + is top right, the "not comparable" flag bottom right, and text never runs under either. Only the first brand of an Open Food Facts brand list is shown. Ma liste has a thin progress bar (decorative; the count is in words above it). Empty screens all use `EmptyState`. Profile opens on the shops, the one setting that changes results. Camera errors say what to do, never the browser's own message.

Privacy wording: diet, allergies and scans are stored on the server under the session id. No screen may say they stay on the device.

## Rules
- One dominant action per view.
- No decorative imagery; product photos and the real example carry the page.
- Keep landing and app tokens in sync with `shared/theme.ts`.
- Explanatory paragraphs (`p.mut`) are 14.5px, one step below body text.
- Alternatives rows: price per kilo and the difference vs the scanned product lead; the Valeur badge is always labelled, Qualité sits beside it, and the reason for the suggestion is visible text (never a tooltip). The scanned product is anchored above the list ("Vous remplacez ...").
- Product page: the two scores (Qualité, Valeur) share one surface card; numerals are set in the tone colour (no filled badges, which read as alarms), with the verdict word beneath. Disclosure rows (score detail, additives, where to find, ingredients) form one grouped list with hairline dividers, not separate cards. One filled action per screen: "Trouver mieux ou moins cher".
