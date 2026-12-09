// Unit tests for twenty-nine-bd scoring engine (js/logic.js).
// Run: node tests/test.mjs   (from the project root)
// Exits non-zero if any assertion fails.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = require(path.join(ROOT, 'js', 'logic.js'));

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + ' :: got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
}

console.log('card points');
eq('J = 3', L.cardPoints('J'), 3);
eq('9 = 2', L.cardPoints('9'), 2);
eq('A = 1', L.cardPoints('A'), 1);
eq('10 = 1', L.cardPoints('10'), 1);
eq('K = 0', L.cardPoints('K'), 0);
eq('Q = 0', L.cardPoints('Q'), 0);
eq('8 = 0', L.cardPoints('8'), 0);
eq('7 = 0', L.cardPoints('7'), 0);
eq('unknown rank null', L.cardPoints('X'), null);
eq('one suit totals 7', ['J', '9', 'A', '10', 'K', 'Q', '8', '7'].reduce((s, r) => s + L.cardPoints(r), 0), 7);

console.log('totals');
eq('total without last trick = 28', L.totalPoints(false), 28);
eq('total with last trick = 29', L.totalPoints(true), 29);

console.log('effective target (Pair rule)');
eq('no pair: call 18 stays 18', L.effectiveTarget(18, 'none'), 18);
eq('caller pair below 19: call 18 stays 18', L.effectiveTarget(18, 'caller'), 18);
eq('caller pair at 19: 19 -> 16 (floor)', L.effectiveTarget(19, 'caller'), 16);
eq('caller pair at 20: 20 -> 16', L.effectiveTarget(20, 'caller'), 16);
eq('caller pair at 21: 21 -> 17', L.effectiveTarget(21, 'caller'), 17);
eq('caller pair at 25: 25 -> 21', L.effectiveTarget(25, 'caller'), 21);
eq('caller pair at 28: 28 -> 24', L.effectiveTarget(28, 'caller'), 24);
eq('opp pair at 16: 16 -> 20', L.effectiveTarget(16, 'opp'), 20);
eq('opp pair at 24: 24 -> 28 (cap)', L.effectiveTarget(24, 'opp'), 28);
eq('opp pair at 28: 28 -> 28 (cap)', L.effectiveTarget(28, 'opp'), 28);

console.log('opponents need');
eq('call 16 of 28: opp need 13', L.opponentsNeed(28, 16), 13);
eq('call 18 of 28: opp need 11', L.opponentsNeed(28, 18), 11);
eq('call 28 of 28: opp need 1', L.opponentsNeed(28, 28), 1);
eq('call 16 of 29: opp need 14', L.opponentsNeed(29, 16), 14);

console.log('scoreHand: normal deals');
let r = L.scoreHand({ bidder: 0, call: 18, pair: 'none', stake: 1, single: false, bidderPts: 20, lastTrick: false });
eq('made 20>=18: delta +1', r.delta, 1);
eq('made: made=true', r.made, true);
eq('opp points 28-20=8', r.oppPts, 8);
eq('need shown 18', r.need, 18);
eq('opp need 11', r.oppNeed, 11);
r = L.scoreHand({ bidder: 1, call: 18, pair: 'none', stake: 1, single: false, bidderPts: 17, lastTrick: false });
eq('missed 17<18: delta -1', r.delta, -1);
eq('missed: made=false', r.made, false);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 2, single: false, bidderPts: 22, lastTrick: false });
eq('double made: delta +2', r.delta, 2);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 2, single: false, bidderPts: 19, lastTrick: false });
eq('double missed: delta -2', r.delta, -2);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 4, single: false, bidderPts: 21, lastTrick: false });
eq('redouble made: delta +4', r.delta, 4);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 6, single: false, bidderPts: 15, lastTrick: false });
eq('set missed: delta -6', r.delta, -6);

console.log('scoreHand: Pair moves the target');
r = L.scoreHand({ bidder: 0, call: 20, pair: 'caller', stake: 1, single: false, bidderPts: 17, lastTrick: false });
eq('caller pair 20->16, 17 pts made: delta +1', r.delta, 1);
eq('caller pair target recorded 16', r.target, 16);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'caller', stake: 1, single: false, bidderPts: 15, lastTrick: false });
eq('caller pair 20->16, 15 pts missed: delta -1', r.delta, -1);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'opp', stake: 1, single: false, bidderPts: 23, lastTrick: false });
eq('opp pair 20->24, 23 pts missed: delta -1', r.delta, -1);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'opp', stake: 1, single: false, bidderPts: 24, lastTrick: false });
eq('opp pair 20->24, 24 pts made: delta +1', r.delta, 1);

console.log('scoreHand: single hand');
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 1, single: true, singleWon: true, lastTrick: false });
eq('single hand won: delta +3', r.delta, 3);
r = L.scoreHand({ bidder: 0, call: 20, pair: 'none', stake: 4, single: true, singleWon: false, lastTrick: false });
eq('single hand lost ignores stake: delta -3', r.delta, -3);

console.log('scoreHand: last-trick point');
r = L.scoreHand({ bidder: 0, call: 16, pair: 'none', stake: 1, single: false, bidderPts: 16, lastTrick: true });
eq('last-trick on: total 29', r.total, 29);
eq('last-trick on: opp pts 13', r.oppPts, 13);
eq('last-trick on: opp need 14', r.oppNeed, 14);

console.log('validateHand');
const good = { bidder: 0, call: 18, pair: 'none', stake: 1, single: false, bidderPts: 20, lastTrick: false };
eq('valid hand passes', L.validateHand(good), null);
eq('call 15 rejected (BD min 16)', L.validateHand({ ...good, call: 15 }), 'err_call');
eq('call 15 allowed with minBid 15', L.validateHand({ ...good, call: 15, minBid: 15 }), null);
eq('call 29 rejected', L.validateHand({ ...good, call: 29 }), 'err_call');
eq('call 28 allowed', L.validateHand({ ...good, call: 28 }), null);
eq('bidderPts 29 rejected (total 28)', L.validateHand({ ...good, bidderPts: 29 }), 'err_points');
eq('bidderPts -1 rejected', L.validateHand({ ...good, bidderPts: -1 }), 'err_points');
eq('bidderPts 0 allowed', L.validateHand({ ...good, bidderPts: 0 }), null);
eq('bidderPts 28 allowed', L.validateHand({ ...good, bidderPts: 28 }), null);
eq('stake 3 rejected', L.validateHand({ ...good, stake: 3 }), 'err_stake');
eq('stake 6 allowed (Set)', L.validateHand({ ...good, stake: 6 }), null);
eq('bad bidder rejected', L.validateHand({ ...good, bidder: 2 }), 'err_bidder');
eq('single hand skips points check', L.validateHand({ bidder: 0, call: 20, pair: 'none', stake: 1, single: true, singleWon: true, lastTrick: false }), null);
eq('single hand needs singleWon boolean', L.validateHand({ bidder: 0, call: 20, pair: 'none', stake: 1, single: true, lastTrick: false }), 'err_single');

console.log('checkWinner');
eq('no winner at 0-0', L.checkWinner([0, 0], 6), -1);
eq('team A at +6 wins', L.checkWinner([6, 2], 6), 0);
eq('team B at +6 wins', L.checkWinner([1, 6], 6), 1);
eq('team A at -6 loses, B wins', L.checkWinner([-6, 0], 6), 1);
eq('team B at -6 loses, A wins', L.checkWinner([0, -6], 6), 0);
eq('no winner at +5', L.checkWinner([5, 5], 6), -1);
eq('custom target 3: A at +3 wins', L.checkWinner([3, 0], 3), 0);

console.log('countSelected');
eq('empty selection = 0', L.countSelected([]), 0);
eq('J+9+A+10 = 7', L.countSelected(['S-J', 'H-9', 'D-A', 'C-10']), 7);
eq('all four Jacks = 12', L.countSelected(['S-J', 'H-J', 'D-J', 'C-J']), 12);
eq('full deck = 28', L.countSelected(['S-J', 'S-9', 'S-A', 'S-10', 'S-K', 'S-Q', 'S-8', 'S-7', 'H-J', 'H-9', 'H-A', 'H-10', 'H-K', 'H-Q', 'H-8', 'H-7', 'D-J', 'D-9', 'D-A', 'D-10', 'D-K', 'D-Q', 'D-8', 'D-7', 'C-J', 'C-9', 'C-A', 'C-10', 'C-K', 'C-Q', 'C-8', 'C-7']), 28);
eq('duplicate card counted once', L.countSelected(['S-J', 'S-J']), 3);
eq('unknown card returns null', L.countSelected(['S-X']), null);

console.log('bidHelper');
eq('helper call 18', L.bidHelper(18, 'none', false), { total: 28, target: 18, need: 18, oppNeed: 11 });
eq('helper call 20 caller pair', L.bidHelper(20, 'caller', false), { total: 28, target: 16, need: 16, oppNeed: 13 });

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
