# Twenty-Nine BD — 29 Card Game Scorekeeper

Offline, bilingual (English / বাংলা) scorekeeper, point counter and rules reference for **Twenty-Nine (29)**, the favourite partnership card game of Bangladesh and eastern India. No account, no network, no ads — your match lives in your browser only.

**Live demo:** https://fahad3235.github.io/twenty-nine-bd/

## The game in one minute

- **Four players, two teams.** Partners sit opposite each other.
- **32 cards**, ranked J, 9, A, 10, K, Q, 8, 7 in every suit, worth **28 points** in all (J=3, 9=2, A=1, 10=1).
- **Bid** on your first four cards: how many of the 28 points your team will take (**16 to 28**).
- The highest bidder **picks trump in secret**. Nobody else knows it — not even their partner.
- **Follow suit** if you can. If you can't, you may ask to **Show Trump**.
- Make your call and your team moves **+1** game point; miss it and it moves **−1**. First to **+6** wins; a team at **−6** loses.

## Features

1. **Match scorekeeper** — record each hand (bidding team, call, stake, Pair, card points) and the app computes the target, the result and the running game score, with winner detection at +6 / −6.
2. **Pair, Double, Redouble, Set, Single hand** — the full Bangladesh rule set: a caller's Pair on 19+ lowers the target by 4 (min 16), an opponents' Pair raises it by 4 (max 28); Double ×2, Redouble ×4, Set ×6; Single hand ±3.
3. **Point counter** — tap the 32 cards your team won and the counter adds the points live (with points left in the deck), plus a **bid helper** that shows what each side needs for any call.
4. **Bangladesh rules reference** — the complete rules in English and Bangla: deal and bidding (duel + Ditto), hidden trump, Show Trump, Pair, Double, Single hand, scoring, and a 21-term English–Bangla glossary (ডাক, ডাকদার, ডিটো, রং, রং দেখাও, পেয়ার …).
5. **Match log, stats & data tools** — hand-by-hand history with running scores, undo, new match, calls made/missed per team, JSON export / strict import (scores recomputed from the hands on import), and typed-DELETE erase. Everything persists in `localStorage`.
6. **Bilingual UI** — English/বাংলা toggle persisted, Bengali digits in Bangla mode, responsive down to 390px, zero network requests.

## Rules sources

The rules in this app follow the **Bangladesh rule set**, verified 9 Dec 2026 against:

- https://29.sadid.dev/rules — "29 Card Game Rules: How to Play Twenty-Nine (Bangladesh Rules)"
- https://theludarium.com/articles/how-to-play-twenty-nine/
- https://www.dealahand.com/twenty-nine/
- https://worldofcardgames.com/how-to-play-twenty-nine

Twenty-Nine has no governing body and every পাড়া plays it a little differently. This app ships the Bangladesh defaults (counter-clockwise play, bidding duel with Ditto, minimum bid 16, last-trick point off) and lets you change the minimum bid (15/16) and the last-trick point. Agree on your house rules before the first deal.

## Scoring, precisely

- Effective target = call, moved by the Pair: caller's Pair on a call of 19+ → target − 4 (never below 16); opponents' Pair → target + 4 (never above 28).
- Made (bidder's points ≥ target): bidding team gains the stake (1, 2, 4 or 6). Missed: it loses the stake. **The other team's game score does not change on a normal deal.**
- Single hand: the lone player must win all 8 tricks — team gains 3, or loses 3 on the first trick lost. The bid and any Double no longer count.
- Opponents need `28 − target + 1` points to beat the call (13 against a call of 16). With the last-trick point on, the deck is worth 29.
- First team to +6 wins the match; a team that falls to −6 loses it.

## Tech stack

- Plain HTML + CSS + JavaScript. No framework, no build step, no dependencies.
- `js/logic.js` — pure scoring engine (no DOM), unit-tested in Node.
- `js/data.js` — rules content (English + Bangla).
- `js/i18n.js` — UI strings (English + Bangla).
- `js/app.js` — UI, tabs, persistence, export/import/erase.
- `tests/test.mjs` — Node unit tests for the scoring engine.
- `tests/smoke.mjs` — headless-Chrome (CDP) end-to-end smoke tests at 1280px and 390px.

## Run locally

```sh
# just open it — no server or install needed
open index.html
# or serve it
python3 -m http.server 8000
# then visit http://localhost:8000/
```

## Tests

```sh
node tests/test.mjs        # unit tests for the scoring engine
node tests/smoke.mjs 1280  # headless-Chrome smoke tests, desktop
node tests/smoke.mjs 390   # headless-Chrome smoke tests, mobile
```

Results (9 Dec 2026): **76/76 unit tests** and **38/38 smoke checks at 1280px and 38/38 at 390px** — 0 console errors, 0 failed requests, 0 network requests. See `TEST_RESULTS.md` for the full hand-verified list.

## Limitations

- This is a **scorekeeper and reference, not a playable game** — it does not deal cards or play hands for you; you play with a real deck and record each hand here.
- House rules vary by table. The app implements the Bangladesh rule set documented above; if your table plays differently (e.g. minimum bid 15, last-trick point, different Pair handling), use the settings — and agree before you play.
- Match data lives only in your browser's `localStorage`. Clearing browser data erases it; use Export JSON to keep a copy.
- The app validates that the bidding team's points are within the deck total; it cannot verify the points you enter against the real cards.

## Status

Built 9 Dec 2026 (MUSE Project Factory run #587). Published and verified: public repo + live GitHub Pages site.
