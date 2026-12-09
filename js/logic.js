/* Twenty-Nine (29) \u2014 pure scoring engine.
 * Rules: Bangladesh rule set, verified 2026-12-09 against
 * https://29.sadid.dev/rules (Bangladesh rules, published 2026-11-01),
 * cross-checked with theludarium.com, dealahand.com, worldofcardgames.com.
 * No DOM, no storage: safe to unit-test in Node and to load in the browser.
 * Classic script: attaches to window.TwentyNine in browsers and to
 * module.exports in Node.
 */
(function (root) {
  'use strict';

  var RANKS = ['J', '9', 'A', '10', 'K', 'Q', '8', '7'];
  var SUITS = ['S', 'H', 'D', 'C']; // spades, hearts, diamonds, clubs
  var POINTS = { J: 3, '9': 2, A: 1, '10': 1, K: 0, Q: 0, '8': 0, '7': 0 };
  var MIN_BID_BD = 16;   // Bangladesh rules: bids run 16..28
  var MIN_BID_ALT = 15;  // some tables open at 15
  var MAX_BID = 28;
  var DEFAULT_TARGET = 6; // first team to +6 wins; -6 loses
  var SINGLE_HAND_POINTS = 3;

  function cardPoints(rank) {
    return POINTS[rank] === undefined ? null : POINTS[rank];
  }

  // Total card points in the deck: 28, or 29 when the last-trick point is on.
  function totalPoints(lastTrick) {
    return lastTrick ? 29 : 28;
  }

  // The Pair (K+Q of trumps in one hand) moves the caller's target:
  // caller's Pair on a call of 19+ lowers the target by 4 (never below 16);
  // opponents' Pair raises it by 4 (never above 28).
  function effectiveTarget(call, pair) {
    if (pair === 'caller' && call >= 19) return Math.max(16, call - 4);
    if (pair === 'opp') return Math.min(28, call + 4);
    return call;
  }

  // Points the opponents need to beat the call.
  function opponentsNeed(total, target) {
    return total - target + 1;
  }

  // Validate one hand's inputs. Returns null when valid, else an error key.
  function validateHand(h) {
    if (h.bidder !== 0 && h.bidder !== 1) return 'err_bidder';
    var minBid = h.minBid === 15 ? 15 : 16;
    if (!Number.isInteger(h.call) || h.call < minBid || h.call > MAX_BID) return 'err_call';
    if ([1, 2, 4, 6].indexOf(h.stake) === -1) return 'err_stake';
    if (['none', 'caller', 'opp'].indexOf(h.pair) === -1) return 'err_pair';
    var total = totalPoints(!!h.lastTrick);
    if (h.single) {
      if (typeof h.singleWon !== 'boolean') return 'err_single';
      return null;
    }
    if (!Number.isInteger(h.bidderPts) || h.bidderPts < 0 || h.bidderPts > total) return 'err_points';
    return null;
  }

  // Score one hand. h: {bidder, call, pair, stake, single, singleWon,
  // bidderPts, lastTrick}. Returns {total, target, oppPts, need, oppNeed,
  // made, delta}. delta applies to the bidding team ONLY; the other team's
  // game score does not change on a normal deal (verified Bangladesh rules).
  function scoreHand(h) {
    var total = totalPoints(!!h.lastTrick);
    var target = effectiveTarget(h.call, h.pair);
    var out = {
      total: total,
      target: target,
      oppPts: h.single ? null : total - h.bidderPts,
      need: target,
      oppNeed: opponentsNeed(total, target),
      made: false,
      delta: 0
    };
    if (h.single) {
      out.made = !!h.singleWon;
      out.delta = h.singleWon ? SINGLE_HAND_POINTS : -SINGLE_HAND_POINTS;
      return out;
    }
    out.made = h.bidderPts >= target;
    out.delta = out.made ? h.stake : -h.stake;
    return out;
  }

  // Winner check on game scores [a, b] with match target t.
  // Returns 0 or 1 for the winning team, or -1 when no winner yet.
  function checkWinner(scores, target) {
    if (scores[0] >= target) return 0;
    if (scores[1] >= target) return 1;
    if (scores[0] <= -target) return 1;
    if (scores[1] <= -target) return 0;
    return -1;
  }

  // Point counter: sum the points of the selected card ids ("S-J", "H-9", ...).
  function countSelected(ids) {
    var sum = 0;
    var seen = {};
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (seen[id]) continue;
      seen[id] = true;
      var rank = id.split('-')[1];
      var p = cardPoints(rank);
      if (p === null) return null; // unknown card id
      sum += p;
    }
    return sum;
  }

  // Bid helper: what the bidding team needs, and what the opponents need.
  function bidHelper(call, pair, lastTrick) {
    var total = totalPoints(!!lastTrick);
    var target = effectiveTarget(call, pair);
    return { total: total, target: target, need: target, oppNeed: opponentsNeed(total, target) };
  }

  var api = {
    RANKS: RANKS,
    SUITS: SUITS,
    POINTS: POINTS,
    MIN_BID_BD: MIN_BID_BD,
    MIN_BID_ALT: MIN_BID_ALT,
    MAX_BID: MAX_BID,
    DEFAULT_TARGET: DEFAULT_TARGET,
    SINGLE_HAND_POINTS: SINGLE_HAND_POINTS,
    cardPoints: cardPoints,
    totalPoints: totalPoints,
    effectiveTarget: effectiveTarget,
    opponentsNeed: opponentsNeed,
    validateHand: validateHand,
    scoreHand: scoreHand,
    checkWinner: checkWinner,
    countSelected: countSelected,
    bidHelper: bidHelper
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TwentyNine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
