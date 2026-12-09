/* Twenty-Nine BD \u2014 UI. Classic script, depends on window.TwentyNine
 * (js/logic.js), window.I18N (js/i18n.js) and window.RULES_DATA (js/data.js).
 * Offline, localStorage only, no network requests.
 */
(function () {
  'use strict';

  var L = window.TwentyNine;
  var STORE_KEY = 'twentynine-bd-v1';
  var BN_DIGITS = ['\u09e6', '\u09e7', '\u09e8', '\u09e9', '\u09ea', '\u09eb', '\u09ec', '\u09ed', '\u09ee', '\u09ef'];

  function defaultState() {
    return {
      lang: 'en',
      teams: ['Team A', 'Team B'],
      target: 6,
      lastTrick: false,
      minBid: 16,
      scores: [0, 0],
      hands: [],
      counter: []
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.teams) || s.teams.length !== 2) return defaultState();
      if (!Array.isArray(s.hands)) s.hands = [];
      if (!Array.isArray(s.scores) || s.scores.length !== 2) s.scores = [0, 0];
      if (!Array.isArray(s.counter)) s.counter = [];
      if (s.lang !== 'bn') s.lang = 'en';
      if (![3, 4, 5, 6, 7, 8, 9, 10].includes(s.target)) s.target = 6;
      s.lastTrick = !!s.lastTrick;
      s.minBid = s.minBid === 15 ? 15 : 16;
      return s;
    } catch (e) {
      return defaultState();
    }
  }

  var state = loadState();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked: app still works in-memory */ }
  }

  function t(key, vars) {
    var s = (window.I18N[state.lang] && window.I18N[state.lang][key]) || window.I18N.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return s;
  }

  function fmt(n) {
    var s = String(n);
    if (state.lang !== 'bn') return s;
    return s.replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; });
  }

  function fmtSigned(n) {
    return (n >= 0 ? '+' : '') + fmt(n);
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- rendering ---------- */

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.documentElement.lang = state.lang === 'bn' ? 'bn' : 'en';
    $('langBtn').textContent = t('langBtn');
  }

  function teamName(i) {
    var name = (state.teams[i] || '').trim();
    return name || t(i === 0 ? 'teamA' : 'teamB');
  }

  function renderScoreboard() {
    $('scoreA').textContent = fmtSigned(state.scores[0]);
    $('scoreB').textContent = fmtSigned(state.scores[1]);
    $('nameA').textContent = teamName(0);
    $('nameB').textContent = teamName(1);
    $('targetLine').textContent = t('targetLabel') + ': ' + fmt(state.target);
    var w = L.checkWinner(state.scores, state.target);
    var banner = $('winnerBanner');
    if (w >= 0) {
      banner.hidden = false;
      banner.textContent = t('winnerText', { team: teamName(w) });
      $('addHandBtn').disabled = true;
    } else {
      banner.hidden = true;
      $('addHandBtn').disabled = false;
    }
  }

  function renderHands() {
    var body = $('handsBody');
    body.innerHTML = '';
    if (!state.hands.length) {
      $('noHands').hidden = false;
      $('handsTable').hidden = true;
    } else {
      $('noHands').hidden = true;
      $('handsTable').hidden = false;
      state.hands.forEach(function (h, idx) {
        var tr = document.createElement('tr');
        var result = h.single
          ? (h.singleWon ? t('singleWonShort') : t('singleLostShort'))
          : (h.made ? t('madeLabel') : t('missedLabel'));
        var pts = h.single ? '\u2014' : fmt(h.bidderPts) + ' / ' + fmt(h.oppPts);
        tr.innerHTML =
          '<td>' + fmt(idx + 1) + '</td>' +
          '<td>' + esc(teamName(h.bidder)) + '</td>' +
          '<td>' + fmt(h.call) + '</td>' +
          '<td>' + fmt(h.target) + '</td>' +
          '<td>' + pts + '</td>' +
          '<td>' + esc(result) + '</td>' +
          '<td>' + fmtSigned(h.delta) + '</td>' +
          '<td>' + fmtSigned(h.scoresAfter[0]) + ' : ' + fmtSigned(h.scoresAfter[1]) + '</td>';
        body.appendChild(tr);
      });
    }
    $('undoBtn').disabled = !state.hands.length;
    renderStats();
  }

  function renderStats() {
    var made = [0, 0], missed = [0, 0], stakes = { 2: 0, 4: 0, 6: 0 };
    state.hands.forEach(function (h) {
      if (!h.single) {
        if (h.made) made[h.bidder]++; else missed[h.bidder]++;
      }
      if (h.stake === 2 || h.stake === 4 || h.stake === 6) stakes[h.stake]++;
    });
    $('statHands').textContent = fmt(state.hands.length);
    $('statMade').textContent = fmt(made[0] + made[1]) + ' (' + teamName(0) + ' ' + fmt(made[0]) + ' \u00b7 ' + teamName(1) + ' ' + fmt(made[1]) + ')';
    $('statMissed').textContent = fmt(missed[0] + missed[1]) + ' (' + teamName(0) + ' ' + fmt(missed[0]) + ' \u00b7 ' + teamName(1) + ' ' + fmt(missed[1]) + ')';
    $('statStakes').textContent = fmt(stakes[2]) + ' / ' + fmt(stakes[4]) + ' / ' + fmt(stakes[6]);
  }

  var SUIT_SYMBOLS = { S: '\u2660', H: '\u2665', D: '\u2666', C: '\u2663' };

  function renderCounter() {
    var grid = $('counterGrid');
    grid.innerHTML = '';
    var total = L.totalPoints(state.lastTrick);
    L.SUITS.forEach(function (suit) {
      var group = document.createElement('div');
      group.className = 'suit-group' + ((suit === 'H' || suit === 'D') ? ' red' : '');
      var label = document.createElement('div');
      label.className = 'suit-label';
      label.textContent = t('suit' + ({ S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' })[suit]);
      group.appendChild(label);
      L.RANKS.forEach(function (rank) {
        var id = suit + '-' + rank;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'card-btn' + (state.counter.indexOf(id) !== -1 ? ' selected' : '');
        btn.setAttribute('data-card', id);
        btn.innerHTML = '<span class="rank">' + esc(rank) + '</span><span class="suit">' + SUIT_SYMBOLS[suit] + '</span><span class="pts">' + fmt(L.cardPoints(rank)) + '</span>';
        btn.addEventListener('click', function () {
          var i = state.counter.indexOf(id);
          if (i === -1) state.counter.push(id); else state.counter.splice(i, 1);
          save();
          renderCounter();
        });
        group.appendChild(btn);
      });
      grid.appendChild(group);
    });
    var pts = L.countSelected(state.counter) || 0;
    $('counterSummary').textContent = t('selectedPts', { n: fmt(state.counter.length), pts: fmt(pts) });
    $('counterRemaining').textContent = t('remainingPts', { pts: fmt(total - pts) });
    renderBidHelper();
  }

  function renderBidHelper() {
    var call = parseInt($('helperCall').value, 10);
    var pair = $('helperPair').value;
    var out = $('helperOut');
    if (!Number.isInteger(call) || call < state.minBid || call > L.MAX_BID) {
      out.textContent = t('err_call', { min: fmt(state.minBid) });
      return;
    }
    var h = L.bidHelper(call, pair, state.lastTrick);
    out.textContent = t('yourNeed', { need: fmt(h.need), total: fmt(h.total) }) + ' ' + t('oppNeedText', { opp: fmt(h.oppNeed) });
  }

  function renderRules() {
    var wrap = $('rulesWrap');
    wrap.innerHTML = '';
    var intro = document.createElement('p');
    intro.className = 'rules-intro';
    intro.textContent = t('rulesIntro');
    wrap.appendChild(intro);

    // Points table
    var h2 = document.createElement('h3');
    h2.textContent = t('pointsTableTitle');
    wrap.appendChild(h2);
    var table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = '<thead><tr><th>' + esc(t('colCard')) + '</th><th>' + esc(t('colRank')) + '</th><th>' + esc(t('colPoints')) + '</th></tr></thead>';
    var tb = document.createElement('tbody');
    [['J', 1, 3], ['9', 2, 2], ['A', 3, 1], ['10', 4, 1], ['K', 5, 0], ['Q', 6, 0], ['8', 7, 0], ['7', 8, 0]].forEach(function (row) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + row[0] + '</td><td>' + fmt(row[1]) + '</td><td>' + fmt(row[2]) + '</td>';
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    wrap.appendChild(table);

    // Pair table
    var h2b = document.createElement('h3');
    h2b.textContent = t('pairTableTitle');
    wrap.appendChild(h2b);
    var pt = document.createElement('table');
    pt.className = 'data-table';
    pt.innerHTML = '<thead><tr><th>' + esc(t('colCall')) + '</th><th>' + esc(t('colCallerPair')) + '</th><th>' + esc(t('colOppPair')) + '</th></tr></thead>';
    var ptb = document.createElement('tbody');
    for (var call = 16; call <= 28; call++) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + fmt(call) + '</td><td>' + fmt(L.effectiveTarget(call, 'caller')) + '</td><td>' + fmt(L.effectiveTarget(call, 'opp')) + '</td>';
      ptb.appendChild(tr);
    }
    pt.appendChild(ptb);
    wrap.appendChild(pt);

    // Sections
    window.RULES_DATA.sections.forEach(function (sec) {
      var h = document.createElement('h3');
      h.textContent = state.lang === 'bn' ? sec.titleBn : sec.titleEn;
      wrap.appendChild(h);
      (state.lang === 'bn' ? sec.bodyBn : sec.bodyEn).forEach(function (p) {
        var el = document.createElement('p');
        el.textContent = p;
        wrap.appendChild(el);
      });
    });

    // Glossary
    var h2c = document.createElement('h3');
    h2c.textContent = t('glossaryTitle');
    wrap.appendChild(h2c);
    var gt = document.createElement('table');
    gt.className = 'data-table';
    gt.innerHTML = '<thead><tr><th>' + esc(t('colTerm')) + '</th><th>' + esc(t('colBangla')) + '</th><th>' + esc(t('colMeaning')) + '</th></tr></thead>';
    var gtb = document.createElement('tbody');
    window.RULES_DATA.glossary.forEach(function (g) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + esc(g.en) + '</td><td>' + esc(g.bn) + '</td><td>' + esc(state.lang === 'bn' ? g.meanBn : g.meanEn) + '</td>';
      gtb.appendChild(tr);
    });
    gt.appendChild(gtb);
    wrap.appendChild(gt);
  }

  function renderSettings() {
    $('teamNameA').value = state.teams[0];
    $('teamNameB').value = state.teams[1];
    $('matchTarget').value = state.target;
    $('lastTrick').checked = state.lastTrick;
    $('minBid').value = String(state.minBid);
    var locked = state.hands.length > 0;
    ['teamNameA', 'teamNameB', 'matchTarget', 'lastTrick', 'minBid', 'saveSettings'].forEach(function (id) {
      $(id).disabled = locked;
    });
    $('settingsLockedNote').hidden = !locked;
  }

  function renderForm() {
    var sel = $('bidderSel');
    sel.innerHTML = '';
    [0, 1].forEach(function (i) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = teamName(i);
      sel.appendChild(opt);
    });
    $('callInput').min = state.minBid;
    $('callInput').max = L.MAX_BID;
    if (!$('callInput').value) $('callInput').value = state.minBid;
    var total = L.totalPoints(state.lastTrick);
    $('bidderPts').max = total;
    updateHandHint();
  }

  function updateHandHint() {
    var call = parseInt($('callInput').value, 10);
    var pair = $('pairSel').value;
    var hint = $('handHint');
    var ptsRow = $('bidderPtsRow');
    var single = $('singleCheck').checked;
    ptsRow.style.display = single ? 'none' : '';
    $('singleWonRow').style.display = single ? '' : 'none';
    if (single) {
      hint.textContent = t('singleNote');
      return;
    }
    if (!Number.isInteger(call) || call < state.minBid || call > L.MAX_BID) {
      hint.textContent = t('err_call', { min: fmt(state.minBid) });
      return;
    }
    var total = L.totalPoints(state.lastTrick);
    var h = L.bidHelper(call, pair, state.lastTrick);
    var pts = parseInt($('bidderPts').value, 10);
    var extra = '';
    if (Number.isInteger(pts) && pts >= 0 && pts <= total) {
      extra = ' ' + t('oppPtsAuto') + ' ' + fmt(total - pts) + '.';
    }
    hint.textContent = t('needHint', { need: fmt(h.need), opp: fmt(h.oppNeed) }) + extra;
  }

  function renderAll() {
    applyI18n();
    renderScoreboard();
    renderSettings();
    renderForm();
    renderHands();
    renderCounter();
    renderRules();
    $('settingsMsg').textContent = '';
    $('handMsg').textContent = '';
  }

  /* ---------- actions ---------- */

  function addHand() {
    var bidder = parseInt($('bidderSel').value, 10);
    var call = parseInt($('callInput').value, 10);
    var stake = parseInt(document.querySelector('input[name="stake"]:checked').value, 10);
    var pair = $('pairSel').value;
    var single = $('singleCheck').checked;
    var singleWon = $('singleWonCheck').checked;
    var bidderPts = parseInt($('bidderPts').value, 10);
    var h = {
      bidder: bidder, call: call, pair: pair, stake: stake,
      single: single, singleWon: singleWon, bidderPts: bidderPts,
      lastTrick: state.lastTrick, minBid: state.minBid
    };
    var err = L.validateHand(h);
    var msg = $('handMsg');
    if (err) {
      msg.className = 'msg error';
      msg.textContent = t(err, { min: fmt(state.minBid), total: fmt(L.totalPoints(state.lastTrick)) });
      return;
    }
    var scored = L.scoreHand(h);
    var scores = [state.scores[0], state.scores[1]];
    scores[bidder] += scored.delta;
    var hand = {
      n: state.hands.length + 1, bidder: bidder, call: call, pair: pair, stake: stake,
      single: single, singleWon: singleWon, bidderPts: single ? null : bidderPts,
      oppPts: scored.oppPts, target: scored.target, made: scored.made,
      delta: scored.delta, scoresAfter: scores
    };
    state.hands.push(hand);
    state.scores = scores;
    save();
    msg.className = 'msg ok';
    msg.textContent = t('handAdded');
    $('bidderPts').value = '';
    renderScoreboard();
    renderHands();
    renderSettings();
    updateHandHint();
  }

  function undoHand() {
    if (!state.hands.length) return;
    var last = state.hands.pop();
    state.scores = [state.scores[0], state.scores[1]];
    state.scores[last.bidder] -= last.delta;
    save();
    renderScoreboard();
    renderHands();
    renderSettings();
    renderForm();
  }

  function newMatch() {
    var box = $('confirmBox');
    box.hidden = false;
    $('confirmText').textContent = t('confirmNewMatch');
    $('confirmYes').onclick = function () {
      state.hands = [];
      state.scores = [0, 0];
      save();
      box.hidden = true;
      renderAll();
    };
    $('confirmNo').onclick = function () { box.hidden = true; };
  }

  function exportData() {
    var payload = { app: 'twenty-nine-bd', version: 1, exportedAt: new Date().toISOString(), state: state };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'twenty-nine-bd-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function importData(file) {
    var msg = $('dataMsg');
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var payload = JSON.parse(reader.result);
        if (!payload || payload.app !== 'twenty-nine-bd' || !payload.state) throw new Error('bad');
        var s = payload.state;
        if (!Array.isArray(s.teams) || s.teams.length !== 2) throw new Error('bad');
        if (!Array.isArray(s.hands)) throw new Error('bad');
        // Re-validate every hand and recompute scores from scratch.
        var scores = [0, 0];
        s.hands.forEach(function (h) {
          var err = L.validateHand({
            bidder: h.bidder, call: h.call, pair: h.pair, stake: h.stake,
            single: !!h.single, singleWon: !!h.singleWon,
            bidderPts: h.single ? 0 : h.bidderPts,
            lastTrick: !!s.lastTrick, minBid: s.minBid === 15 ? 15 : 16
          });
          if (err) throw new Error('bad');
          var scored = L.scoreHand({
            bidder: h.bidder, call: h.call, pair: h.pair, stake: h.stake,
            single: !!h.single, singleWon: !!h.singleWon,
            bidderPts: h.single ? 0 : h.bidderPts, lastTrick: !!s.lastTrick
          });
          scores[h.bidder] += scored.delta;
        });
        state = loadState();
        state.teams = [String(s.teams[0]).slice(0, 40), String(s.teams[1]).slice(0, 40)];
        state.target = [3, 4, 5, 6, 7, 8, 9, 10].includes(s.target) ? s.target : 6;
        state.lastTrick = !!s.lastTrick;
        state.minBid = s.minBid === 15 ? 15 : 16;
        // Rebuild hands with running scores in order.
        var run = [0, 0];
        state.hands = s.hands.map(function (h, i) {
          var scored = L.scoreHand({
            bidder: h.bidder, call: h.call, pair: h.pair, stake: h.stake,
            single: !!h.single, singleWon: !!h.singleWon,
            bidderPts: h.single ? 0 : h.bidderPts, lastTrick: state.lastTrick
          });
          run[h.bidder] += scored.delta;
          return {
            n: i + 1, bidder: h.bidder, call: h.call, pair: h.pair, stake: h.stake,
            single: !!h.single, singleWon: !!h.singleWon,
            bidderPts: h.single ? null : h.bidderPts, oppPts: scored.oppPts,
            target: scored.target, made: scored.made, delta: scored.delta,
            scoresAfter: [run[0], run[1]]
          };
        });
        state.scores = run;
        state.counter = Array.isArray(s.counter) ? s.counter.filter(function (id) { return L.countSelected([id]) !== null; }) : [];
        save();
        msg.className = 'msg ok';
        msg.textContent = t('importOk', { n: fmt(state.hands.length) });
        renderAll();
      } catch (e) {
        msg.className = 'msg error';
        msg.textContent = t('importBad');
      }
    };
    reader.onerror = function () {
      msg.className = 'msg error';
      msg.textContent = t('fileReadError');
    };
    reader.readAsText(file);
  }

  /* ---------- wiring ---------- */

  function switchTab(name) {
    ['score', 'counter', 'rules'].forEach(function (n) {
      $('tab-' + n).hidden = n !== name;
      $('tabbtn-' + n).classList.toggle('active', n === name);
      $('tabbtn-' + n).setAttribute('aria-selected', n === name ? 'true' : 'false');
    });
  }

  function init() {
    $('langBtn').addEventListener('click', function () {
      state.lang = state.lang === 'bn' ? 'en' : 'bn';
      save();
      renderAll();
    });
    ['tabbtn-score', 'tabbtn-counter', 'tabbtn-rules'].forEach(function (id) {
      $(id).addEventListener('click', function () { switchTab(id.replace('tabbtn-', '')); });
    });
    $('saveSettings').addEventListener('click', function () {
      state.teams = [$('teamNameA').value.trim() || 'Team A', $('teamNameB').value.trim() || 'Team B'];
      var tg = parseInt($('matchTarget').value, 10);
      state.target = [3, 4, 5, 6, 7, 8, 9, 10].includes(tg) ? tg : 6;
      state.lastTrick = $('lastTrick').checked;
      state.minBid = $('minBid').value === '15' ? 15 : 16;
      save();
      renderAll();
      $('settingsMsg').className = 'msg ok';
      $('settingsMsg').textContent = t('settingsSaved');
    });
    $('addHandBtn').addEventListener('click', addHand);
    $('undoBtn').addEventListener('click', undoHand);
    $('newMatchBtn').addEventListener('click', newMatch);
    ['callInput', 'pairSel', 'bidderPts', 'singleCheck', 'singleWonCheck'].forEach(function (id) {
      $(id).addEventListener('input', updateHandHint);
      $(id).addEventListener('change', updateHandHint);
    });
    document.querySelectorAll('input[name="stake"]').forEach(function (r) {
      r.addEventListener('change', updateHandHint);
    });
    $('clearCounterBtn').addEventListener('click', function () {
      state.counter = [];
      save();
      renderCounter();
    });
    $('helperCall').addEventListener('input', renderBidHelper);
    $('helperPair').addEventListener('change', renderBidHelper);
    $('exportBtn').addEventListener('click', exportData);
    $('importBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importData(e.target.files[0]);
      e.target.value = '';
    });
    $('eraseBtn').addEventListener('click', function () {
      var box = $('eraseBox');
      box.hidden = false;
      $('eraseInput').value = '';
      $('eraseInput').focus();
    });
    $('eraseConfirm').addEventListener('click', function () {
      var msg = $('dataMsg');
      if ($('eraseInput').value.trim() === 'DELETE') {
        try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
        state = defaultState();
        $('eraseBox').hidden = true;
        msg.className = 'msg ok';
        msg.textContent = t('eraseDone');
        renderAll();
      } else {
        msg.className = 'msg error';
        msg.textContent = t('eraseCancel');
      }
    });
    $('eraseCancelBtn').addEventListener('click', function () {
      $('eraseBox').hidden = true;
    });
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
