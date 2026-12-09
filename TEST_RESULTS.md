# TEST_RESULTS.md — twenty-nine-bd (run #585, 9 Dec 2026, 17:00 slot)

## Unit tests — 76/76 PASS
`node tests/test.mjs` (scoring engine, `js/logic.js`):
- Card points: J=3, 9=2, A=1, 10=1, K/Q/8/7=0; one suit totals 7; full deck 28.
- Totals: 28 without last-trick point, 29 with it.
- Pair rule: caller Pair at 19→16, 20→16, 21→17, 25→21, 28→24; no effect below 19; opponents' Pair 16→20, 24→28 (cap), 28→28.
- Opponents need: 13 vs call 16, 11 vs 18, 1 vs 28 (of 28); 14 vs 16 (of 29).
- Normal deals: made +1, missed −1; Double made +2 / missed −2; Redouble +4; Set missed −6.
- Pair hands: caller Pair 20→16 with 17 pts made (+1) and 15 pts missed (−1); opponents' Pair 20→24 with 23 missed (−1) and 24 made (+1).
- Single hand: won +3, lost −3 (stake ignored).
- Last-trick point: total 29, opp pts 13, opp need 14.
- Validation: call 15 rejected under BD min 16 (allowed with minBid 15); call 29 rejected; call 28 allowed; points −1/29 rejected; 0 and 28 allowed; stake 3 rejected; stake 6 allowed; bad bidder rejected; single hand skips points check but requires singleWon boolean.
- Winner: +6 wins, −6 loses (other team wins), +5 no winner, custom target 3 works.
- Counter: empty 0; J+9+A+10 = 7; four Jacks 12; full deck 28; duplicate card counted once; unknown card returns null.
- Bid helper: call 18 → need 18, opp 11; call 20 + caller Pair → target 16, opp 13.

## Headless-Chrome smoke — 38/38 @1280 + 38/38 @390, PASS
`node tests/smoke.mjs 1280` and `node tests/smoke.mjs 390` (raw CDP, headless_shell-1187, file://):
- Load: title/h1 Twenty-Nine, 3 tabs, scoreboard Team A +0 vs Team B +0 target 6; 0 console errors, 0 failed requests, 0 network requests.
- Settings: rename to North/South updates scoreboard + saved message.
- Hand 1: North calls 18, takes 20 → Made, score +1 : +0.
- Validation: call 15 rejected (error mentions 16, still 1 row); 29 points rejected (error mentions 28, still 1 row).
- Hand 2: South calls 20, Double, takes 19 → Missed, −2 → score +1 : −2.
- Hand 3: North calls 20, caller's Pair → target 16, takes 17 → Made, +1 → +2 : −2.
- Stats: 3 hands, 2 made, 1 missed, doubles 1/0/0. Settings locked while hands exist.
- Undo: back to +1 : −2, 2 rows. Hands + scores survive reload.
- Winner: 5 more made hands for North (call 16, 16 pts) → +6, banner "North wins the match!", Add disabled.
- New match: confirmation shown, confirm resets scores/hands, settings unlocked.
- Counter: 32 card buttons; S-J + H-9 + D-A + C-10 = 7 points, 21 left; clear resets to 0.
- Bid helper: call 18 → need 18 of 28, opp 11; call 20 + caller Pair → target 16, opp 13.
- Rules: 10 h3 headings (7 sections + points table + Pair table + glossary), 3 tables, 21 glossary rows; mentions Ditto, Show Trump, Single hand, "16 + 13 = 29".
- Import: valid file (Red +1, Blue −1, 2 rows) accepted; wrong-app file rejected with error, data intact.
- Erase: box appears; typing DELETE clears localStorage key and resets to Team A/B defaults.
- Bangla toggle: h1 becomes টুয়েন্টি নাইন, scores show Bengali digits, button says English; BN rules show ডাকদার; toggle back to English.
- Layout: no horizontal overflow at 1280 or 390. 0 console errors, 0 failed requests, 0 network requests at end.

## Repairs during testing
- 2 real app bugs found by smoke and fixed, then re-verified 38/38 at both widths:
  1. `fmtSigned(0)` rendered "0" instead of "+0" (scoreboard/erase/new-match checks) — now "+0".
  2. Settings "saved" message was wiped by `renderAll()` running after it was set — message is now set after `renderAll()`.
- 0 logic-engine bugs (76/76 unit tests green on first run).

## Facts verified before shipping (web, 9 Dec 2026)
- Twenty-Nine Bangladesh rules: 32 cards (7–A), rank J,9,A,10,K,Q,8,7; points J=3, 9=2, A=1, 10=1; 28 in deck; bid 16–28; deal 4, bid, secret trump, deal 4 more; counter-clockwise; Ditto duel; Show Trump; Pair moves target ±4 (caller ≥19 → −4 min 16; opponents → +4 max 28); Double ×2, Redouble ×4, Set ×6; Single hand ±3; caller gains/loses stake, other team unchanged; first to +6 wins, −6 loses; "16 + 13 = 29" name note; glossary terms (ডাক, ডাকদার, পাস, ডিটো, রং, রং দেখাও, পিট, দান, বাটা, পেয়ার, ডাবল/রিডাবল, সিঙ্গেল হ্যান্ড, সপ্তম তাস, গোলাম/সাহেব/বিবি/টেক্কা, ইস্কাপন/হরতন/রুইতন/চিড়িতন).
- Sources: 29.sadid.dev/rules (Bangladesh rules, published 2026-11-01), theludarium.com, dealahand.com, worldofcardgames.com — all four agree on the core numbers above.
- Uniqueness: 0 rows for "twenty-nine-bd" / "twenty nine" / "twentynine" in the ledger; no builds/twenty-nine-bd dir; GitHub search "user:fahad3235 twenty-nine" = 0 repos, "user:fahad3235 twentynine" = 0 repos. Nearest neighbour is call-break-bd (#465, a different card game with different bidding/scoring — no trump, no Pair, no Ditto); other card-game scorers (ludo-score-bd, carrom-scorer-bd, cricket-scorer-bd) are different games.
- No fabricated data: all scores are computed from the user's own hand entries; the app ships EMPTY (no preset match); the only fixed content is the verified rules above, labelled with sources in-app and in README.

## Publish
- Repo: https://github.com/fahad3235/twenty-nine-bd (PUBLIC, created via browser, verified empty)
- Pages: https://fahad3235.github.io/twenty-nine-bd/ (main/root, HTTP 200 verified)
- Push: ASCII-safe chunks via github push-files (ensure_ascii=True); remote files verified byte-identical by git blob SHA.
