// Launch Ledger — Offline Editorial Dashboard Controller & SVG Data Visualizations.
(function () {
  'use strict';

  var DATA = window.RADAR_DATA;
  var MODEL = window.RadarModel;
  if (!DATA || !MODEL) return;

  var SYNC = MODEL.verifyBoardSync(DATA);
  var state = {
    view: 'pre-token', q: '', tier: 'all', category: 'all', chain: 'all',
    verdict: 'all', momentum: 'all', ledgerCohort: 'all',
    sort: 'rank', dir: 1, page: 1, pageSize: 22, selected: null
  };

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var a = Math.abs(n), s = n < 0 ? '-' : '';
    if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(1) + 'K';
    return s + '$' + a.toFixed(a >= 100 ? 0 : 2);
  }
  function fmtPct(n, d) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(d === undefined ? 1 : d) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'legacy';
    return days >= 365 ? (days / 365).toFixed(1) + 'y (' + days + 'd)' : days + 'd';
  }
  function vLabel(v) {
    return v === 'PRIME_ALPHA' ? 'PRIME FARM' : v === 'CARRY_VIABLE' ? 'CARRY +VE' : 'THIN / WATCH';
  }

  function el(tag, attrs) {
    var n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined) return;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k === 'html') n.innerHTML = v;
        else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) n.appendChild(x); });
      else n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }

  function kvRow(k, v, cls) {
    return el('div', { class: 'kv-row' }, el('span', { text: k }), el('b', { class: cls || null, text: v }));
  }

  function parseHash() {
    var raw = window.location.hash.replace(/^#/, '');
    if (!raw) return;
    var sp = new URLSearchParams(raw);
    ['view', 'q', 'tier', 'verdict'].forEach(function (k) { if (sp.get(k)) state[k] = sp.get(k); });
    if (sp.get('cat')) state.category = sp.get('cat');
    if (sp.get('chain')) state.chain = sp.get('chain');
    if (sp.get('mom')) state.momentum = sp.get('mom');
    if (sp.get('sort')) { state.sort = sp.get('sort'); state.dir = sp.get('dir') === '1' ? 1 : -1; }
    if (sp.get('p')) state.selected = sp.get('p');
  }

  function syncHash() {
    var sp = new URLSearchParams();
    if (state.view !== 'pre-token') sp.set('view', state.view);
    if (state.q) sp.set('q', state.q);
    if (state.tier !== 'all') sp.set('tier', state.tier);
    if (state.category !== 'all') sp.set('cat', state.category);
    if (state.chain !== 'all') sp.set('chain', state.chain);
    if (state.verdict !== 'all') sp.set('verdict', state.verdict);
    if (state.momentum !== 'all') sp.set('mom', state.momentum);
    if (state.sort !== 'rank') { sp.set('sort', state.sort); sp.set('dir', String(state.dir)); }
    if (state.selected) sp.set('p', state.selected);
    var s = sp.toString();
    window.history.replaceState(null, '', s ? '#' + s : window.location.pathname + window.location.search);
  }

  function renderMasthead() {
    var host = document.getElementById('masthead');
    host.textContent = '';
    var a = DATA.accounting, v = DATA.validation;
    var syncTxt = SYNC.accountingExact && SYNC.rowsMatched === SYNC.rowsTotal
      ? 'Verified: ' + SYNC.rowsMatched + '/' + SYNC.rowsTotal + ' rows match live JS & ' + SYNC.totalSum + '/758 accounted'
      : 'Sync check warning';

    host.appendChild(el('div', null,
      el('div', { class: 'kicker-row' },
        el('span', { class: 'kicker-dot' }),
        el('span', { text: 'LAUNCH LEDGER // DEFILLAMA SEALED SNAPSHOT ' + DATA.as_of }),
        el('span', { class: 'sync-pill', text: syncTxt })
      ),
      el('h1', { text: 'Empirical Pre-Token Launch Radar & Pro-Rata Farm Desk' }),
      el('p', {
        class: 'masthead-sub',
        text: 'Ranks ' + a.ranked_total + ' standalone protocols that record no token on DefiLlama (' +
          a.watchlist_floor + '/' + a.watchlist_floor + ' house watchlist >=$' + Math.round(DATA.floor_usd / 1e6) + 'M floor + ' +
          a.early_below_floor + ' early sub-floor discoveries), separating Huber IRLS conditional launch valuation from Bayes cure-mixture 12m launch odds and 4.5% T-bill carry farming costs.'
      })
    ));

    function kpi(cls, lbl, val, note) {
      return el('div', { class: 'kpi-box ' + cls },
        el('div', { class: 'kpi-label', text: lbl }),
        el('div', { class: 'kpi-val', text: val }),
        el('div', { class: 'kpi-note', text: note })
      );
    }
    host.appendChild(el('div', { class: 'masthead-kpis' },
      kpi('accent-emerald', 'Watchlist + Early', a.watchlist_floor + ' + ' + a.early_below_floor, '100% WL + ' + a.early_below_floor + ' <$50M'),
      kpi('accent-cobalt', 'Huber Size-Curve', 'x' + v.wf_core_median_miss.toFixed(2) + ' / x' + v.loo_core_median_miss.toFixed(2), 'WF / LOO (n=' + v.peer_count_standalone + ' peers)'),
      kpi('accent-amber', '12m Survival Odds', 'AUC ' + v.odds_loo_auc.toFixed(3), 'OOF Brier ' + v.odds_loo_brier.toFixed(3)),
      kpi('', 'Universe Ledger', a.total_protocols + ' / ' + a.total_protocols, a.live_token_total + ' live · ' + a.never_ranked_total + ' excl')
    ));
  }

  function renderAccountingRibbon() {
    var host = document.getElementById('accounting-ribbon');
    host.textContent = '';
    var a = DATA.accounting, tot = a.total_protocols || 1;
    host.appendChild(el('div', { class: 'ribbon-head' },
      el('span', { class: 'ribbon-title', text: 'Full 758-Protocol Snapshot Accounting (Zero Unaccounted Slugs)' }),
      el('span', {
        class: 'ribbon-eq',
        text: a.watchlist_floor + ' Watchlist + ' + a.early_below_floor + ' Early + ' + a.parent_linked_above_floor +
          ' Parent-Linked + ' + a.live_token_priced + ' Priced Live + ' + a.live_token_unpriced + ' Unpriced Live + ' +
          a.never_ranked_total + ' Never-Ranked (' + a.never_ranked_cex + ' CEX, ' + a.never_ranked_wrapped_staked_bridge +
          ' Wrapped/LST/Bridge, ' + a.never_ranked_versioned + ' V2) = ' + a.total_protocols
      })
    ));

    function jump(view, tier, cohort) {
      return function () {
        state.view = view; state.tier = tier || 'all'; state.ledgerCohort = cohort || 'all'; state.page = 1;
        syncHash(); renderToolbar(); renderWorkspace();
      };
    }
    var segs = [
      { c: 'seg-wl', n: a.watchlist_floor, l: 'Watchlist >=$50M', d: '100% ranked (floor)', fn: jump('pre-token', 'watchlist') },
      { c: 'seg-early', n: a.early_below_floor, l: 'Early <$50M', d: 'Sub-floor pre-token ranked', fn: jump('pre-token', 'early') },
      { c: 'seg-parent', n: a.parent_linked_above_floor, l: 'Parent-Linked', d: '>=$50M sub-protocol off WL', fn: jump('universe-ledger', 'all', 'parent_linked_above_floor') },
      { c: 'seg-priced', n: a.live_token_priced, l: 'Priced Peers', d: 'Live mcap >$0 calibration', fn: jump('live-peers') },
      { c: 'seg-unpriced', n: a.live_token_unpriced, l: 'Live Unpriced', d: 'Token symbol/gecko on record', fn: jump('live-peers') },
      { c: 'seg-excl', n: a.never_ranked_total, l: 'Never Ranked', d: a.never_ranked_cex + ' CEX · ' + a.never_ranked_wrapped_staked_bridge + ' LST/Bridge · ' + a.never_ranked_versioned + ' V2', fn: jump('universe-ledger', 'all', 'never_ranked_excluded') }
    ];
    host.appendChild(el('div', { class: 'stacked-bar' }, segs.map(function (s) {
      return el('span', { class: s.c, style: 'width:' + ((s.n / tot) * 100).toFixed(2) + '%', title: s.l + ': ' + s.n });
    })));
    host.appendChild(el('div', { class: 'cohort-strip' }, segs.map(function (s) {
      return el('button', { type: 'button', class: 'cohort-chip', onclick: s.fn },
        el('div', { class: 'cohort-top' }, el('span', null, el('i', { class: 'swatch ' + s.c }), s.l), el('b', { text: String(s.n) })),
        el('span', { class: 'cohort-desc', text: s.d })
      );
    })));
  }

  function buildScatterSvg() {
    var pts = DATA.validation.peer_scatter || [];
    var w = 360, h = 108, pL = 32, pR = 8, pT = 8, pB = 19;
    var minX = Math.log10(5e6), maxX = Math.log10(2e10), minY = Math.log10(2e5), maxY = Math.log10(4e9);
    var sx = function (v) { return pL + ((Math.max(minX, Math.min(maxX, Math.log10(Math.max(v, 1)))) - minX) / (maxX - minX)) * (w - pL - pR); };
    var sy = function (v) { return h - pB - ((Math.max(minY, Math.min(maxY, Math.log10(Math.max(v, 1)))) - minY) / (maxY - minY)) * (h - pT - pB); };
    var b = DATA.model.beta;
    var yAt = function (tvl) { return Math.exp(b[0] + Math.log(tvl / DATA.model.floor_usd) * b[1] + Math.log(2) * b[5]); };
    var xf = sx(DATA.floor_usd).toFixed(1);
    var s = ['<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Log-log Huber IRLS peer size curve">'];
    s.push('<line x1="' + pL + '" y1="' + (h - pB) + '" x2="' + (w - pR) + '" y2="' + (h - pB) + '" stroke="#cfc9bb"/>');
    s.push('<line x1="' + pL + '" y1="' + pT + '" x2="' + pL + '" y2="' + (h - pB) + '" stroke="#cfc9bb"/>');
    s.push('<line x1="' + sx(5e6).toFixed(1) + '" y1="' + sy(yAt(5e6)).toFixed(1) + '" x2="' + sx(1.5e10).toFixed(1) + '" y2="' + sy(yAt(1.5e10)).toFixed(1) + '" stroke="#0b6e4f" stroke-width="2"/>');
    s.push('<line x1="' + xf + '" y1="' + pT + '" x2="' + xf + '" y2="' + (h - pB) + '" stroke="#9a4a06" stroke-dasharray="3,2"/>');
    pts.forEach(function (p) {
      s.push('<circle cx="' + sx(p.tvl).toFixed(1) + '" cy="' + sy(p.mcap).toFixed(1) + '" r="2.3" fill="' + (p.inlier ? '#1b4db8' : '#a12525') + '" fill-opacity="' + (p.inlier ? '0.74' : '0.45') + '"/>');
    });
    s.push('<text x="' + pL + '" y="' + (h - 5) + '" font-size="8.5" font-family="monospace" fill="#5d6962">$5M TVL</text>');
    s.push('<text x="' + (Number(xf) + 3) + '" y="16" font-size="8.5" font-family="monospace" fill="#9a4a06">$50M floor</text>');
    s.push('<text x="' + (w - 52) + '" y="' + (h - 5) + '" font-size="8.5" font-family="monospace" fill="#5d6962">$20B TVL</text>');
    s.push('<text x="2" y="16" font-size="8" font-family="monospace" fill="#5d6962">$4B</text></svg>');
    return s.join('');
  }

  function buildReliabilitySvg() {
    var bins = DATA.validation.reliability_bins || [], cohorts = DATA.validation.age_cohorts || [];
    var w = 340, h = 108, pL = 24, pB = 19, pT = 10, mid = 154;
    var s = ['<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Survival calibration and age TGE rates">'];
    s.push('<line x1="' + pL + '" y1="' + (h - pB) + '" x2="' + mid + '" y2="' + pT + '" stroke="#cfc9bb" stroke-dasharray="3,2"/>');
    s.push('<line x1="' + pL + '" y1="' + (h - pB) + '" x2="' + mid + '" y2="' + (h - pB) + '" stroke="#cfc9bb"/>');
    var poly = [];
    bins.forEach(function (b) {
      var bx = (pL + b.pred * (mid - pL)).toFixed(1), by = ((h - pB) - b.obs * (h - pB - pT)).toFixed(1);
      poly.push(bx + ',' + by);
      s.push('<circle cx="' + bx + '" cy="' + by + '" r="2.7" fill="#1b4db8"/>');
    });
    if (poly.length > 1) s.push('<polyline fill="none" stroke="#1b4db8" stroke-width="1.8" points="' + poly.join(' ') + '"/>');
    s.push('<text x="' + pL + '" y="' + (h - 5) + '" font-size="8.2" font-family="monospace" fill="#5d6962">OOF Reliability (6 bins)</text>');
    var rx0 = 176, bw = Math.floor((w - rx0 - 6) / Math.max(1, cohorts.length)) - 5;
    cohorts.forEach(function (ch, idx) {
      var x = rx0 + idx * (bw + 5), bh = Math.max(2, ch.token_rate * (h - pB - pT)), y = (h - pB) - bh;
      s.push('<rect x="' + x + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + bh.toFixed(1) + '" fill="#0b6e4f" fill-opacity="0.8" rx="2"/>');
      s.push('<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 5) + '" text-anchor="middle" font-size="7.8" font-family="monospace" fill="#5d6962">' + ch.label + '</text>');
      s.push('<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 2).toFixed(1) + '" text-anchor="middle" font-size="7.8" font-family="monospace" fill="#141a17">' + Math.round(ch.token_rate * 100) + '%</text>');
    });
    s.push('</svg>');
    return s.join('');
  }

  function renderProofGrid() {
    var host = document.getElementById('proof-grid');
    host.textContent = '';
    var b = DATA.model.beta, v = DATA.validation;
    var prime = DATA.rows.filter(function (r) { return r.economics.verdict === 'PRIME_ALPHA'; }).length;
    var viable = DATA.rows.filter(function (r) { return r.economics.verdict === 'CARRY_VIABLE'; }).length;

    host.appendChild(el('div', { class: 'proof-card' },
      el('div', { class: 'card-eyebrow' }, el('span', { text: '1. Huber IRLS Size-Curve' }), el('b', { text: 'β_tvl=' + b[1].toFixed(2) + ' · ' + Math.round(v.huber_inlier_share * 100) + '% inliers' })),
      el('div', { class: 'formula-bar', text: 'ln(V)=' + b[0].toFixed(2) + '+' + b[1].toFixed(2) + '·ln(TVL/$50M)+' + b[2].toFixed(2) + '·EB_Cat+' + b[3].toFixed(2) + '·asinh(g7d/20)+' + b[4].toFixed(2) + '·ln(age/1y)+' + b[5].toFixed(2) + '·ln(1+ch)' }),
      el('div', { html: buildScatterSvg() }),
      el('div', { class: 'proof-foot' }, el('span', { text: 'Blue: Huber w=1 inliers · Red: outliers' }), el('span', { text: v.bootstrap_draws + ' draws -> [P10,P90]' }))
    ));
    host.appendChild(el('div', { class: 'proof-card' },
      el('div', { class: 'card-eyebrow' }, el('span', { text: '2. Bayes Survival Launch Odds' }), el('b', { text: 'Brier ' + v.odds_loo_brier.toFixed(3) + ' · AUC ' + v.odds_loo_auc.toFixed(3) })),
      el('div', { class: 'formula-bar', text: 'P(12m TGE | T>t,X) = π(X)·[F(t+365)-F(t)] / [1-π(X)·F(t)], τ0=' + DATA.model.survival.tau0_days + 'd' }),
      el('div', { html: buildReliabilitySvg() }),
      el('div', { class: 'proof-foot' }, el('span', { text: 'Separates value IF launched vs no-launch risk' }), el('span', { text: 'n=' + v.odds_universe_count + ' DeFi cohort' }))
    ));
    host.appendChild(el('div', { class: 'proof-card' },
      el('div', { class: 'card-eyebrow' }, el('span', { text: '3. Pro-Rata Farm & Carry Desk' }), el('b', { text: '4.50% T-Bill + $25/h Bar' })),
      el('div', { class: 'formula-bar', text: 'Net_EV = Odds_12m × [FDV_Slice × (Cap / TVL_crowded)] - (Gas + Carry)' }),
      el('div', { class: 'kv-list' },
        kvRow('PRIME FARM (clears carry + $25/h labor)', prime + ' protocols', 'pos'),
        kvRow('CARRY +VE (clears gas + T-bill spread)', viable + ' protocols'),
        kvRow('THIN / WATCH (TVL diluted or high L1 gas)', (DATA.rows.length - prime - viable) + ' protocols'),
        kvRow('DefiLlama record discipline', '"records no token"')
      ),
      el('div', { class: 'proof-foot' }, el('span', { text: 'Click any row for interactive capital & carry simulator' }))
    ));
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.tier === 'watchlist' && !r.on_watchlist) return false;
      if (state.tier === 'early' && r.on_watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (!r.chains || r.chains.indexOf(state.chain) < 0)) return false;
      if (state.verdict !== 'all' && r.economics.verdict !== state.verdict) return false;
      if (state.momentum === 'pos' && (r.change_7d === null || r.change_7d <= 0)) return false;
      if (state.momentum === 'neg' && (r.change_7d === null || r.change_7d >= 0)) return false;
      if (!q) return true;
      return (r.name + ' ' + r.slug + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ')).toLowerCase().indexOf(q) >= 0;
    });
  }

  function sortedRows(list) {
    var k = state.sort, d = state.dir;
    return list.slice().sort(function (a, b) {
      var av = k === 'name' ? a.name.toLowerCase() : k === 'tvl' ? a.tvl_usd : k === 'growth' ? (a.change_7d === null ? -9999 : a.change_7d)
        : k === 'age' ? (a.age_days === null ? 99999 : a.age_days) : k === 'implied' ? a.implied_value_usd
        : k === 'odds' ? a.launch_odds_12m : k === 'ev' ? a.economics.odds_adjusted_net_ev_usd : a.rank;
      var bv = k === 'name' ? b.name.toLowerCase() : k === 'tvl' ? b.tvl_usd : k === 'growth' ? (b.change_7d === null ? -9999 : b.change_7d)
        : k === 'age' ? (b.age_days === null ? 99999 : b.age_days) : k === 'implied' ? b.implied_value_usd
        : k === 'odds' ? b.launch_odds_12m : k === 'ev' ? b.economics.odds_adjusted_net_ev_usd : b.rank;
      return av < bv ? -d : av > bv ? d : (a.slug < b.slug ? -1 : 1);
    });
  }

  function makeSelect(id, label, val, opts, onChange) {
    var s = el('select', { class: 'ctrl-select', id: id }, opts.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    s.value = val;
    s.addEventListener('change', function () { onChange(s.value); state.page = 1; syncHash(); renderWorkspace(); updateCount(); });
    return el('div', { class: 'ctrl-group' }, el('label', { for: id, text: label }), s);
  }

  function renderToolbar() {
    var host = document.getElementById('toolbar-panel');
    host.textContent = '';
    var a = DATA.accounting;
    function tabBtn(id, txt) {
      return el('button', {
        type: 'button', class: 'view-tab', role: 'tab', 'aria-selected': state.view === id ? 'true' : 'false', text: txt,
        onclick: function () { state.view = id; state.page = 1; syncHash(); renderToolbar(); renderWorkspace(); }
      });
    }
    host.appendChild(el('div', { class: 'view-tabs', role: 'tablist' },
      tabBtn('pre-token', 'Pre-Token (' + a.ranked_total + ')'),
      tabBtn('live-peers', 'Live Peers (' + a.live_token_priced + '/' + a.live_token_total + ')'),
      tabBtn('universe-ledger', 'Excluded (' + (a.never_ranked_total + a.parent_linked_above_floor) + ')')
    ));

    var inp = el('input', { type: 'search', class: 'ctrl-input', id: 'f-q', placeholder: 'Name, category, chain...', value: state.q });
    inp.addEventListener('input', function () { state.q = inp.value; state.page = 1; syncHash(); renderWorkspace(); updateCount(); });
    host.appendChild(el('div', { class: 'ctrl-group' }, el('label', { for: 'f-q', text: 'Search' }), inp));

    if (state.view === 'pre-token') {
      var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
      var chCnt = {};
      DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { chCnt[c] = (chCnt[c] || 0) + 1; }); });
      var topCh = Object.keys(chCnt).sort(function (x, y) { return chCnt[y] - chCnt[x]; }).slice(0, 16);

      host.appendChild(makeSelect('f-tier', 'Cohort Tier', state.tier, [
        ['all', 'All Ranked (' + a.ranked_total + ')'],
        ['watchlist', 'Watchlist >=' + Math.round(DATA.floor_usd / 1e6) + 'M (' + a.watchlist_floor + ')'],
        ['early', 'Early <$' + Math.round(DATA.floor_usd / 1e6) + 'M (' + a.early_below_floor + ')']
      ], function (v) { state.tier = v; }));
      host.appendChild(makeSelect('f-cat', 'Category', state.category, [['all', 'All Categories']].concat(cats.map(function (c) { return [c, c]; })), function (v) { state.category = v; }));
      host.appendChild(makeSelect('f-ch', 'Chain', state.chain, [['all', 'All Chains']].concat(topCh.map(function (c) { return [c, c + ' (' + chCnt[c] + ')']; })), function (v) { state.chain = v; }));
      host.appendChild(makeSelect('f-vd', 'Farm Verdict', state.verdict, [['all', 'All Verdicts'], ['PRIME_ALPHA', 'PRIME FARM'], ['CARRY_VIABLE', 'CARRY +VE'], ['THIN_PRO_RATA', 'THIN / WATCH']], function (v) { state.verdict = v; }));
      host.appendChild(makeSelect('f-mm', '7d Flow', state.momentum, [['all', 'Any 7d Flow'], ['pos', '7d Inflow (>0%)'], ['neg', '7d Outflow (<0%)']], function (v) { state.momentum = v; }));
    }

    host.appendChild(el('button', {
      type: 'button', class: 'btn-reset', text: 'Reset',
      onclick: function () {
        state.q = ''; state.tier = 'all'; state.category = 'all'; state.chain = 'all';
        state.verdict = 'all'; state.momentum = 'all'; state.ledgerCohort = 'all';
        state.sort = 'rank'; state.dir = 1; state.page = 1;
        syncHash(); renderToolbar(); renderWorkspace();
      }
    }));
    host.appendChild(el('span', { class: 'result-summary', id: 'result-summary' }));
    updateCount();
  }

  function updateCount() {
    var node = document.getElementById('result-summary');
    if (!node) return;
    if (state.view === 'pre-token') {
      var list = filteredRows(), wl = list.filter(function (r) { return r.on_watchlist; }).length;
      node.textContent = list.length + ' shown (' + wl + ' WL · ' + (list.length - wl) + ' early)';
    } else {
      node.textContent = (state.view === 'live-peers' ? DATA.live_peers.length + ' priced peers' : DATA.unranked_notable.length + ' non-ranked records');
    }
  }

  function thSort(key, label, isNum, defDir) {
    var act = state.sort === key;
    return el('th', { scope: 'col', class: isNum ? 'num-col' : null },
      el('button', {
        type: 'button', class: 'sort-btn' + (act ? ' active' : ''), text: label + (act ? (state.dir > 0 ? ' ↑' : ' ↓') : ''),
        onclick: function () {
          if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = defDir; }
          state.page = 1; syncHash(); renderWorkspace();
        }
      })
    );
  }

  function renderPreTokenTable(host) {
    var list = sortedRows(filteredRows());
    if (!list.length) {
      host.appendChild(el('div', { style: 'padding:28px;text-align:center;color:var(--muted)', text: 'No pre-token protocol matches the active filter criteria.' }));
      return;
    }
    var maxL = Math.log10(Math.max(1e6, DATA.rows[0].implied_p90_usd)), minL = Math.log10(1e5);
    var pos = function (v) { return Math.max(2, Math.min(98, ((Math.log10(Math.max(1e5, v)) - minL) / (maxL - minL)) * 100)); };

    var pages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.page > pages) state.page = pages;
    var st = (state.page - 1) * state.pageSize;
    var slice = list.slice(st, st + state.pageSize);

    var tbody = el('tbody', null, slice.map(function (r) {
      var p10 = pos(r.implied_p10_usd), p90 = pos(r.implied_p90_usd), pt = pos(r.implied_value_usd);
      var ev = r.economics.odds_adjusted_net_ev_usd;
      var chTxt = (r.chains && r.chains.length) ? r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') : 'Multi-chain';
      return el('tr', {
        class: state.selected === r.slug ? 'is-selected' : '', tabindex: '0',
        onclick: function () { openDrawer(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(r.slug); } }
      },
        el('td', { class: 'rank-cell' }, el('span', { class: 'rank-num', text: '#' + r.rank }), el('span', { class: 'rank-band', text: '[' + r.rank_p10 + '..' + r.rank_p90 + ']' })),
        el('td', null, el('div', { class: 'proto-cell' },
          el('div', { class: 'proto-line' }, el('span', { class: 'proto-name', text: r.name }), el('span', { class: 'tier-badge ' + (r.on_watchlist ? 'tier-wl' : 'tier-early'), text: r.on_watchlist ? 'WATCHLIST' : 'EARLY <$50M' })),
          el('span', { class: 'proto-meta', text: (r.category || 'Uncategorized') + ' · ' + chTxt + ' · records no token' })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d, 1) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'val-cell' },
          el('div', { class: 'val-top' }, el('span', { class: 'val-main', text: fmtUsd(r.implied_value_usd) }), el('span', { class: 'val-mult', text: r.implied_tvl_multiple.toFixed(2) + 'x TVL' })),
          el('div', { class: 'ci-track', 'aria-hidden': 'true' }, el('span', { class: 'ci-band', style: 'left:' + p10.toFixed(1) + '%;width:' + Math.max(2, p90 - p10).toFixed(1) + '%' }), el('span', { class: 'ci-point', style: 'left:' + pt.toFixed(1) + '%' })),
          el('div', { class: 'ci-sub', text: 'P10 ' + fmtUsd(r.implied_p10_usd) + ' – P90 ' + fmtUsd(r.implied_p90_usd) })
        ),
        el('td', { class: 'num' }, el('div', { class: 'odds-wrap' }, el('span', { class: 'odds-pct', text: Math.round(r.launch_odds_12m * 100) + '% 12m' }), el('span', { class: 'odds-sub', text: Math.round(r.launch_odds_eventual * 100) + '% eventual' }))),
        el('td', { class: 'num' }, el('div', { class: 'odds-wrap' }, el('span', { class: ev >= 0 ? 'pos' : 'neg', text: (ev >= 0 ? '+' : '') + fmtUsd(ev) }), el('span', { class: 'odds-sub', text: '$' + r.economics.capital_usd + ' · ' + r.economics.hold_days + 'd · BE ' + r.economics.breakeven_airdrop_pct.toFixed(1) + '%' }))),
        el('td', { class: 'num' }, el('span', { class: 'verdict-pill v-' + r.economics.verdict, text: vLabel(r.economics.verdict) }))
      );
    }));

    host.appendChild(el('div', { class: 'table-scroll' }, el('table', { class: 'ledger-table' },
      el('thead', null, el('tr', null,
        thSort('rank', 'Rank [90% CI]', false, 1),
        thSort('name', 'Protocol (Records No Token on DefiLlama)', false, 1),
        thSort('tvl', 'Snapshot TVL', true, -1),
        thSort('growth', '7d Flow', true, -1),
        thSort('age', 'Age Untokenized', true, -1),
        thSort('implied', 'Implied Cap IF Launched', true, -1),
        thSort('odds', 'Launch Odds', true, -1),
        thSort('ev', 'Net Farm EV', true, -1),
        el('th', { scope: 'col', class: 'num-col', text: 'Verdict' })
      )), tbody
    )));
    host.appendChild(el('div', { class: 'table-footer' },
      el('span', { text: 'Rows ' + (st + 1) + '–' + Math.min(list.length, st + state.pageSize) + ' of ' + list.length + ' pre-token candidates · Click any row for waterfall & 6-step farm plan' }),
      el('div', { class: 'pager-btns' },
        el('button', { type: 'button', text: 'Prev', disabled: state.page <= 1 ? 'disabled' : null, onclick: function () { state.page--; renderWorkspace(); } }),
        el('button', { type: 'button', text: 'Page ' + state.page + ' / ' + pages, disabled: 'disabled' }),
        el('button', { type: 'button', text: 'Next', disabled: state.page >= pages ? 'disabled' : null, onclick: function () { state.page++; renderWorkspace(); } })
      )
    ));
  }

  function renderSecondaryTable(host, isLive) {
    var q = state.q.trim().toLowerCase();
    if (isLive) {
      var peers = DATA.live_peers.filter(function (p) { return !q || (p.name + ' ' + p.slug + ' ' + (p.category || '') + ' ' + (p.symbol || '')).toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
      host.appendChild(el('div', { class: 'table-scroll' }, el('table', { class: 'ledger-table' },
        el('thead', null, el('tr', null, el('th', { text: 'Ticker' }), el('th', { text: 'Live-Token Protocol (Set Aside From Pre-Token Board)' }), el('th', { class: 'num-col', text: 'TVL' }), el('th', { class: 'num-col', text: 'Market Cap' }), el('th', { class: 'num-col', text: 'Mcap/TVL' }), el('th', { class: 'num-col', text: '7d Flow' }), el('th', { class: 'num-col', text: 'Calibration Role' }))),
        el('tbody', null, peers.map(function (p) {
          return el('tr', null,
            el('td', null, el('span', { class: 'tier-badge tier-live', text: p.symbol ? '$' + p.symbol : 'LIVE' })),
            el('td', null, el('div', { class: 'proto-cell' }, el('span', { class: 'proto-name', text: p.name }), el('span', { class: 'proto-meta', text: (p.category || 'Other') + ' · ' + (p.chains || []).slice(0, 3).join(', ') }))),
            el('td', { class: 'num', text: fmtUsd(p.tvl_usd) }), el('td', { class: 'num', text: fmtUsd(p.mcap_usd) }),
            el('td', { class: 'num', text: p.multiple.toFixed(3) + 'x' }), el('td', { class: 'num', text: fmtPct(p.change_7d, 1) }),
            el('td', { class: 'num', text: p.standalone_peer ? 'Huber Calibration Peer' : 'Set Aside (CEX/LST/Bridge/V2)' })
          );
        }))
      )));
    } else {
      var ex = DATA.unranked_notable.filter(function (p) {
        return (state.ledgerCohort === 'all' || p.cohort === state.ledgerCohort) && (!q || (p.name + ' ' + p.slug + ' ' + (p.category || '') + ' ' + p.reason).toLowerCase().indexOf(q) >= 0);
      }).slice(0, 70);
      host.appendChild(el('div', { class: 'table-scroll' }, el('table', { class: 'ledger-table' },
        el('thead', null, el('tr', null, el('th', { text: 'Bucket' }), el('th', { text: 'Protocol' }), el('th', { class: 'num-col', text: 'Snapshot TVL' }), el('th', { class: 'num-col', text: '7d Flow' }), el('th', { text: 'Exclusion / Parent-Linkage Reason' }))),
        el('tbody', null, ex.map(function (p) {
          return el('tr', null,
            el('td', null, el('span', { class: 'tier-badge tier-excl', text: p.cohort === 'parent_linked_above_floor' ? 'PARENT-LINKED' : 'NEVER RANKED' })),
            el('td', null, el('div', { class: 'proto-cell' }, el('span', { class: 'proto-name', text: p.name }), el('span', { class: 'proto-meta', text: (p.category || 'Other') + ' · ' + (p.chains || []).slice(0, 3).join(', ') }))),
            el('td', { class: 'num', text: fmtUsd(p.tvl_usd) }), el('td', { class: 'num', text: fmtPct(p.change_7d, 1) }),
            el('td', null, el('span', { class: 'proto-meta', text: p.reason }))
          );
        }))
      )));
    }
  }

  function renderWorkspace() {
    var host = document.getElementById('board-workspace');
    host.textContent = '';
    if (state.view === 'pre-token') renderPreTokenTable(host);
    else renderSecondaryTable(host, state.view === 'live-peers');
  }

  function openDrawer(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug; syncHash(); renderWorkspace();

    var backdrop = document.getElementById('drawer-backdrop'), drawer = document.getElementById('detail-drawer');
    backdrop.hidden = false; drawer.textContent = '';
    var liveVal = MODEL.recomputeImpliedValue(row, DATA.model);
    var dec = row.decomposition;

    drawer.appendChild(el('div', { class: 'drawer-top' },
      el('div', null,
        el('div', { class: 'kicker-row' },
          el('span', { class: 'tier-badge ' + (row.on_watchlist ? 'tier-wl' : 'tier-early'), text: row.on_watchlist ? 'WATCHLIST FLOOR' : 'EARLY SUB-FLOOR' }),
          el('span', { text: 'RANK #' + row.rank + ' / ' + DATA.rows.length + ' (90% CI [' + row.rank_p10 + '..' + row.rank_p90 + '])' }),
          el('span', { class: 'sync-pill', text: Math.abs(liveVal - row.implied_value_usd) <= 1 ? '✓ Live JS = board.json (' + fmtUsd(liveVal) + ')' : fmtUsd(liveVal) })
        ),
        el('h2', { id: 'drawer-title', text: row.name }),
        el('p', { class: 'proto-meta', text: (row.category || 'Uncategorized') + ' across ' + ((row.chains && row.chains.length) ? row.chains.join(', ') : 'multi-chain') + ' · ' + row.token_record_note + ' (listed ' + (row.listed_at || 'pre-index') + ')' })
      ),
      el('button', { type: 'button', class: 'btn-close', text: 'Close [Esc]', onclick: closeDrawer })
    ));

    var valBox = el('div', { class: 'd-box' },
      el('h3', null, el('span', { text: 'Huber IRLS Valuation Waterfall' }), el('b', { text: fmtUsd(row.implied_value_usd) })),
      el('div', { class: 'kv-list' },
        kvRow('Snapshot TVL & 7d Flow', fmtUsd(row.tvl_usd) + ' (' + fmtPct(row.change_7d, 2) + ')'),
        kvRow('Size-curve ln(TVL/$50M) term', (dec.log_tvl_term >= 0 ? '+' : '') + dec.log_tvl_term.toFixed(3) + ' (' + Math.exp(dec.log_tvl_term).toFixed(2) + 'x)'),
        kvRow('EB Category prior (' + (row.category || 'Other') + ')', (dec.cat_prior_term >= 0 ? '+' : '') + dec.cat_prior_term.toFixed(3) + ' (' + Math.exp(dec.cat_prior_term).toFixed(2) + 'x)'),
        kvRow('7d Momentum + Age (' + fmtAge(row.age_days) + ')', (dec.momentum_term + dec.maturity_term >= 0 ? '+' : '') + (dec.momentum_term + dec.maturity_term).toFixed(3)),
        kvRow('90% Peer Bootstrap Interval', fmtUsd(row.implied_p10_usd) + ' – ' + fmtUsd(row.implied_p90_usd)),
        kvRow('Implied Circulating Mcap / TVL', row.implied_tvl_multiple.toFixed(3) + 'x (~' + fmtUsd(row.implied_value_usd * (row.economics.fdv_float_bridge || 4.5)) + ' FDV)')
      ),
      el('div', { class: 'peer-chips' }, (row.peers || []).map(function (p) {
        return el('div', { class: 'peer-chip' }, el('b', { text: p.name }), el('span', { text: fmtUsd(p.mcap_usd) + ' · ' + p.multiple.toFixed(2) + 'x TVL' }));
      }))
    );

    var simOut = el('div', { class: 'kv-list' });
    var inCap = el('input', { type: 'number', min: '50', step: '100', value: String(row.economics.capital_usd) });
    var inDays = el('input', { type: 'number', min: '7', max: '365', step: '5', value: String(row.economics.hold_days) });
    var inTb = el('input', { type: 'number', min: '0', max: '15', step: '0.25', value: String(row.economics.tbill_apr_pct) });
    function refresh() {
      var res = MODEL.simulateFarmEconomics(row, inCap.value, inDays.value, inTb.value);
      simOut.textContent = '';
      simOut.appendChild(kvRow('12m Launch Odds / Eventual (Bayes)', (row.launch_odds_12m * 100).toFixed(1) + '% / ' + (row.launch_odds_eventual * 100).toFixed(1) + '%'));
      simOut.appendChild(kvRow('Odds-Risk vs Conditional Cap', fmtUsd(row.odds_adjusted_value_usd) + ' vs ' + fmtUsd(row.implied_value_usd)));
      simOut.appendChild(kvRow('Chain Gas + Net T-Bill Carry', '$' + res.gas_total_usd.toFixed(2) + ' + $' + res.carry_cost_usd.toFixed(2) + ' = $' + res.all_in_cost_usd.toFixed(2)));
      simOut.appendChild(kvRow('Gross Pro-Rata Slice (if launched)', fmtUsd(res.gross_payout_usd) + ' (' + row.economics.assumed_airdrop_pct + '% TGE)'));
      simOut.appendChild(kvRow('Odds-Adjusted Net Farm EV', (res.odds_net_ev_usd >= 0 ? '+' : '') + fmtUsd(res.odds_net_ev_usd) + ' (' + vLabel(res.verdict) + ')', res.odds_net_ev_usd >= 0 ? 'pos' : 'neg'));
      simOut.appendChild(kvRow('Break-Even Community TGE Share', res.breakeven_pct.toFixed(2) + '% supply'));
    }
    [inCap, inDays, inTb].forEach(function (x) { x.addEventListener('input', refresh); });
    refresh();

    drawer.appendChild(el('div', { class: 'drawer-grid' }, valBox, el('div', { class: 'd-box' },
      el('h3', null, el('span', { text: 'Survival Odds & Carry Simulator' }), el('span', { class: 'verdict-pill v-' + row.economics.verdict, text: vLabel(row.economics.verdict) })),
      el('div', { class: 'sim-controls' }, el('label', null, 'Capital ($)', inCap), el('label', null, 'Horizon (d)', inDays), el('label', null, 'T-Bill (%)', inTb)),
      simOut
    )));

    drawer.appendChild(el('section', { class: 'steps-section' },
      el('h3', null, el('span', { text: 'Concrete 6-Step Execution & Break-Even Plan (' + row.economics.primary_chain + ')' }), el('span', { class: 'proto-meta', text: 'Labor: ' + row.economics.active_hours + 'h ($' + row.economics.wage_bar_usd.toFixed(0) + ' wage hurdle)' })),
      el('ol', { class: 'steps-list' }, (row.farm_steps || []).map(function (s) {
        var cm = s.match(/Cost:\s*(.+?)(?=\.\s*Time:|\.\s*$|$)/), tm = s.match(/Time:\s*(.+?)\.?\s*$/);
        return el('li', { class: 'step-card' }, el('div', { text: s }), (cm || tm) ? el('div', { class: 'step-tags' },
          cm ? el('span', { class: 'step-tag', text: 'Cost: ' + cm[1].replace(/\.$/, '') }) : null,
          tm ? el('span', { class: 'step-tag', text: 'Time: ' + tm[1].replace(/\.$/, '') }) : null
        ) : null);
      }))
    ));
  }

  function closeDrawer() {
    state.selected = null; document.getElementById('drawer-backdrop').hidden = true; syncHash(); renderWorkspace();
  }

  document.getElementById('drawer-backdrop').addEventListener('click', function (e) { if (e.target.id === 'drawer-backdrop') closeDrawer(); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.selected) closeDrawer(); });
  window.addEventListener('hashchange', function () {
    state.view = 'pre-token'; state.q = ''; state.tier = 'all'; state.category = 'all'; state.chain = 'all';
    state.verdict = 'all'; state.momentum = 'all'; state.sort = 'rank'; state.dir = 1; state.selected = null;
    parseHash();
    renderToolbar();
    renderWorkspace();
    if (state.selected) openDrawer(state.selected);
    else document.getElementById('drawer-backdrop').hidden = true;
  });

  parseHash();
  renderMasthead();
  renderAccountingRibbon();
  renderProofGrid();
  renderToolbar();
  renderWorkspace();
  var col = document.getElementById('colophon');
  col.appendChild(el('span', { text: 'Source: ' + DATA.source.replace(/https?:\/\//g, '') + ' · Every ranked protocol records no token on DefiLlama as of ' + DATA.as_of + '.' }));
  col.appendChild(el('span', { text: 'Model ' + DATA.model.version + ' · Implied valuation is an empirical estimate from snapshot figures, never a promise of token issuance.' }));
  if (state.selected) openDrawer(state.selected);
})();
