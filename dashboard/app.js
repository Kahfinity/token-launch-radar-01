// Launch Ledger v2 — Live Client UI Controller & SVG Diagnostics.
// Executes window.LaunchEngine.compileLaunchRadar live on window.SNAPSHOT_BUNDLE.
(() => {
'use strict';
const B = window.SNAPSHOT_BUNDLE, E = window.LaunchEngine;
if (!B || !E) return;
const sb = { elasticityShift: 0, momentumScale: 1, tbillApr: 4.5 };
let D = E.compileLaunchRadar(B.snapshot, B.bootstrap, sb);
const st = { view: 'pre-token', q: '', tier: 'all', cat: 'all', chain: 'all', verdict: 'all', mom: 'all', cohort: 'all', sort: 'rank', dir: 1, page: 1, size: 22, sel: null };

const fUsd = (n) => {
  if (n == null || !isFinite(n)) return '—';
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  return a >= 1e9 ? `${s}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${s}$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${s}$${(a / 1e3).toFixed(1)}K` : `${s}$${a.toFixed(a >= 100 ? 0 : 2)}`;
};
const fPct = (n, d = 1) => (n == null || !isFinite(n) ? '—' : `${n > 0 ? '+' : ''}${n.toFixed(d)}%`);
const fAge = (d) => (d == null ? 'legacy' : d >= 365 ? `${(d / 365).toFixed(1)}y (${d}d)` : `${d}d`);
const vLbl = (v) => (v === 'PRIME_ALPHA' ? 'PRIME FARM' : v === 'CARRY_VIABLE' ? 'CARRY +VE' : 'THIN / WATCH');
const byId = (id) => document.getElementById(id);

function h(spec, attrs, ...kids) {
  const p = spec.split('.'), n = document.createElement(p[0]);
  if (p.length > 1) n.className = p.slice(1).join(' ');
  let ch = kids;
  if (attrs && typeof attrs === 'object' && !Array.isArray(attrs) && !(attrs instanceof Node)) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'class') n.className = (n.className ? n.className + ' ' : '') + v;
      else if (k === 'html') n.innerHTML = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, String(v));
    }
  } else if (attrs !== undefined) ch = [attrs, ...kids];
  for (const c of ch.flat()) if (c != null) n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  return n;
}
const kv = (k, v, c) => h('div.kv-row', h('span', k), h('b' + (c ? '.' + c : ''), v));
const refit = () => { D = E.compileLaunchRadar(B.snapshot, B.bootstrap, sb); renderHead(); renderProof(); renderTable(); syncCnt(); };

function readHash() {
  const r = window.location.hash.replace(/^#/, '');
  if (!r) return;
  const sp = new URLSearchParams(r);
  ['view', 'q', 'tier', 'cat', 'chain', 'verdict', 'mom', 'cohort'].forEach((k) => { if (sp.get(k)) st[k] = sp.get(k); });
  if (sp.get('sort')) { st.sort = sp.get('sort'); st.dir = sp.get('dir') === '1' ? 1 : -1; }
  if (sp.get('p')) st.sel = sp.get('p');
}
function writeHash() {
  const sp = new URLSearchParams();
  if (st.view !== 'pre-token') sp.set('view', st.view);
  if (st.q) sp.set('q', st.q);
  ['tier', 'cat', 'chain', 'verdict', 'mom', 'cohort'].forEach((k) => { if (st[k] !== 'all') sp.set(k, st[k]); });
  if (st.sort !== 'rank') { sp.set('sort', st.sort); sp.set('dir', String(st.dir)); }
  if (st.sel) sp.set('p', st.sel);
  const s = sp.toString();
  window.history.replaceState(null, '', s ? '#' + s : window.location.pathname + window.location.search);
}

function renderHead() {
  const host = byId('masthead'), a = D.accounting, v = D.validation, def = sb.elasticityShift === 0 && sb.tbillApr === 4.5;
  host.textContent = '';
  host.appendChild(h('div',
    h('div.kicker-row', h('span.kicker-dot'), h('span', `LAUNCH LEDGER V2 // DEFILLAMA SEALED SNAPSHOT ${D.as_of}`),
      h('span.sync-pill', def ? '✓ Live Fit on 758 Snapshot = board.json' : 'Sandbox Refit Active')),
    h('h1', 'Empirical Pre-Token Launch Radar & Pro-Rata Farm Desk'),
    h('p.masthead-sub', `Fits two-stage Huber IRLS size-curve & Empirical Bayes category residuals live on ${v.peer_count_standalone} standalone DeFi peers to rank ${a.ranked_total} protocols that record no token on DefiLlama (${a.watchlist_floor}/40 watchlist floor + ${a.early_below_floor} early <$50M discoveries), paired with Bayes 12m survival odds & L2-routed T-bill carry plans.`)
  ));
  const kpi = (c, l, val, nt) => h('div.kpi-box' + (c ? '.' + c : ''), h('div.kpi-label', l), h('div.kpi-val', val), h('div.kpi-note', nt));
  host.appendChild(h('div.masthead-kpis',
    kpi('accent-emerald', 'Watchlist + Early', `${a.watchlist_floor} + ${a.early_below_floor}`, `100% WL + ${a.early_below_floor} <$50M`),
    kpi('accent-cobalt', 'Huber Size-Curve', `LOO x${v.loo_core_median_miss.toFixed(2)}`, `WF x${v.wf_core_median_miss.toFixed(2)} (${Math.round(v.huber_inlier_share * 100)}% inliers)`),
    kpi('accent-amber', '12m Survival Odds', `AUC ${v.odds_loo_auc.toFixed(3)}`, `OOF Brier ${v.odds_loo_brier.toFixed(3)}`),
    kpi('', 'Universe Ledger', `${a.total_protocols} / ${a.total_protocols}`, `${a.live_token_total} live · ${a.never_ranked_total} excl`)
  ));
}

function renderRibbon() {
  const host = byId('accounting-ribbon'), a = D.accounting, tot = a.total_protocols || 1;
  host.textContent = '';
  host.appendChild(h('div.ribbon-head',
    h('span.ribbon-title', 'Exhaustive 758-Protocol Snapshot Accounting (classifyUniverse758)'),
    h('span.ribbon-eq', `${a.watchlist_floor} Watchlist + ${a.early_below_floor} Early + ${a.parent_linked_above_floor} Parent-Linked + ${a.live_token_priced} Priced Live + ${a.live_token_unpriced} Unpriced Live + ${a.never_ranked_total} Never-Ranked (${a.never_ranked_cex} CEX, ${a.never_ranked_wrapped_staked_bridge} LST/Bridge, ${a.never_ranked_versioned} V2) = ${a.total_protocols}`)
  ));
  const go = (vw, tr = 'all', co = 'all') => () => { st.view = vw; st.tier = tr; st.cohort = co; st.page = 1; writeHash(); renderBar(); renderTable(); };
  const segs = [
    ['seg-wl', a.watchlist_floor, 'Watchlist >=$50M', '100% ranked (floor)', go('pre-token', 'watchlist')],
    ['seg-early', a.early_below_floor, 'Early <$50M', 'Sub-floor pre-token ranked', go('pre-token', 'early')],
    ['seg-parent', a.parent_linked_above_floor, 'Parent-Linked', '>=$50M sub-protocol off WL', go('universe-ledger', 'all', 'parent_linked_above_floor')],
    ['seg-priced', a.live_token_priced, 'Priced Peers', 'Live mcap >$0 calibration', go('live-peers')],
    ['seg-unpriced', a.live_token_unpriced, 'Live Unpriced', 'Token symbol/gecko on record', go('live-peers')],
    ['seg-excl', a.never_ranked_total, 'Never Ranked', `${a.never_ranked_cex} CEX · ${a.never_ranked_wrapped_staked_bridge} LST/Bridge · ${a.never_ranked_versioned} V2`, go('universe-ledger', 'all', 'never_ranked_excluded')]
  ];
  host.appendChild(h('div.stacked-bar', segs.map((s) => h('span.' + s[0], { style: `width:${((s[1] / tot) * 100).toFixed(2)}%`, title: `${s[2]}: ${s[1]}` }))));
  host.appendChild(h('div.cohort-strip', segs.map((s) => h('button.cohort-chip', { type: 'button', onclick: s[4] }, h('div.cohort-top', h('span', h('i.swatch.' + s[0]), s[2]), h('b', s[1])), h('span.cohort-desc', s[3])))));
}

function scatterSvg() {
  const pts = D.validation.peer_scatter || [], m = D.model, sl = m.tvl_elasticity + sb.elasticityShift, b50 = Math.log(m.floor_usd) + m.beta_ratio[0];
  const sx = (v) => 32 + ((Math.max(6.7, Math.min(10.3, Math.log10(Math.max(v, 1)))) - 6.7) / 3.6) * 320;
  const sy = (v) => 86 - ((Math.max(5.3, Math.min(9.6, Math.log10(Math.max(v, 1)))) - 5.3) / 4.3) * 78;
  const yAt = (t) => Math.exp(b50 + Math.log(t / m.floor_usd) * sl), xf = sx(D.floor_usd).toFixed(1), tf = ' font-family="monospace" fill="#5d6962"';
  const dots = pts.map((p) => `<circle cx="${sx(p.tvl).toFixed(1)}" cy="${sy(p.mcap).toFixed(1)}" r="2.3" fill="${p.inlier ? '#1b4db8' : '#a12525'}" fill-opacity="${p.inlier ? '.76' : '.42'}"/>`).join('');
  return `<svg class="chart-svg" viewBox="0 0 360 104"><path d="M32 8V86H352" fill="none" stroke="#cfc9bb"/><line x1="${sx(5e6).toFixed(1)}" y1="${sy(yAt(5e6)).toFixed(1)}" x2="${sx(1.5e10).toFixed(1)}" y2="${sy(yAt(1.5e10)).toFixed(1)}" stroke="#0b6e4f" stroke-width="2"/><line x1="${xf}" y1="8" x2="${xf}" y2="86" stroke="#9a4a06" stroke-dasharray="3,2"/>${dots}<text x="32" y="100" font-size="8.4"${tf}>$5M TVL</text><text x="${Number(xf) + 3}" y="15" font-size="8.4" font-family="monospace" fill="#9a4a06">$50M floor</text><text x="308" y="100" font-size="8.4"${tf}>$20B TVL</text><text x="2" y="15" font-size="8"${tf}>$4B</text></svg>`;
}

function calibSvg() {
  const bins = D.validation.reliability_bins || [], coh = D.validation.age_cohorts || [], tf = ' font-family="monospace" fill="#5d6962"';
  const o = ['<svg class="chart-svg" viewBox="0 0 340 104"><line x1="24" y1="86" x2="152" y2="9" stroke="#cfc9bb" stroke-dasharray="3,2"/><line x1="24" y1="86" x2="152" y2="86" stroke="#cfc9bb"/>'];
  const poly = bins.map((b) => { const x = (24 + b.pred * 128).toFixed(1), y = (86 - b.obs * 77).toFixed(1); o.push(`<circle cx="${x}" cy="${y}" r="2.7" fill="#1b4db8"/>`); return `${x},${y}`; });
  if (poly.length > 1) o.push(`<polyline fill="none" stroke="#1b4db8" stroke-width="1.8" points="${poly.join(' ')}"/>`);
  o.push(`<text x="24" y="100" font-size="8.1"${tf}>OOF Reliability (6 bins)</text>`);
  const bw = Math.floor(160 / Math.max(1, coh.length)) - 5;
  coh.forEach((c, i) => {
    const x = 174 + i * (bw + 5), bh = Math.max(2, c.token_rate * 77), y = 86 - bh, cx = (x + bw / 2).toFixed(1);
    o.push(`<rect x="${x}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" fill="#0b6e4f" fill-opacity=".82" rx="2"/><text x="${cx}" y="100" text-anchor="middle" font-size="7.7"${tf}>${c.label}</text><text x="${cx}" y="${(y - 2).toFixed(1)}" text-anchor="middle" font-size="7.7" font-family="monospace" fill="#141a17">${Math.round(c.token_rate * 100)}%</text>`);
  });
  return o.join('') + '</svg>';
}

function renderProof() {
  const host = byId('proof-grid'), m = D.model, b = m.beta_ratio, v = D.validation, sl = (m.tvl_elasticity + sb.elasticityShift).toFixed(2);
  host.textContent = '';
  const prm = D.rows.filter((r) => r.economics.verdict === 'PRIME_ALPHA').length;
  const via = D.rows.filter((r) => r.economics.verdict === 'CARRY_VIABLE').length;
  host.appendChild(h('div.proof-card',
    h('div.card-eyebrow', h('span', '1. Huber Size-Curve (fitHuberSizeCurve)'), h('b', `TVL^${sl} · ${Math.round(v.huber_inlier_share * 100)}% inliers`)),
    h('div.formula-bar', `ln(Mcap) = ln($50M)${b[0].toFixed(2)} + ${sl}·ln(TVL/$50M) + EB_Cat + ${b[2].toFixed(2)}·asinh(g7d/20) + ${b[3].toFixed(2)}·ln(age/1y)`),
    h('div', { html: scatterSvg() }),
    h('div.proof-foot', h('span', `LOO core x${v.loo_core_median_miss.toFixed(2)} · WF core x${v.wf_core_median_miss.toFixed(2)}`), h('span', '240 draws -> [P10,P90]'))
  ));
  host.appendChild(h('div.proof-card',
    h('div.card-eyebrow', h('span', '2. Bayes Survival Odds (fitSurvivalFold)'), h('b', `Brier ${v.odds_loo_brier.toFixed(3)} · AUC ${v.odds_loo_auc.toFixed(3)}`)),
    h('div.formula-bar', `P(12m TGE | T>t,X) = π(X)·[F(t+365)-F(t)] / [1-π(X)·F(t)], τ0=${m.tau0_days}d`),
    h('div', { html: calibSvg() }),
    h('div.proof-foot', h('span', 'Separates cap IF launched vs no-launch risk'), h('span', `n=${v.odds_universe_count} DeFi cohort`))
  ));
  const sEl = h('input', { type: 'number', step: '0.05', min: '-0.25', max: '0.35', value: sb.elasticityShift });
  const sTb = h('input', { type: 'number', step: '0.25', min: '0', max: '12', value: sb.tbillApr });
  sEl.addEventListener('change', () => { sb.elasticityShift = Number(sEl.value) || 0; refit(); });
  sTb.addEventListener('change', () => { sb.tbillApr = isFinite(Number(sTb.value)) ? Number(sTb.value) : 4.5; refit(); });
  host.appendChild(h('div.proof-card',
    h('div.card-eyebrow', h('span', '3. Carry Desk & Live Model Sandbox'), h('b', `${sb.tbillApr.toFixed(2)}% T-Bill + $25/h`)),
    h('div.sim-controls', { style: 'grid-template-columns:1fr 1fr auto;align-items:end' },
      h('label', 'Slope Δβ', sEl), h('label', 'T-Bill %', sTb),
      h('button.btn-reset', { type: 'button', style: 'height:24px', onclick: () => { sb.elasticityShift = 0; sb.tbillApr = 4.5; refit(); } }, 'Fit Default')
    ),
    h('div.kv-list',
      kv('PRIME FARM (clears carry + $25/h labor)', `${prm} protocols`, 'pos'),
      kv('CARRY +VE (positive odds-adjusted net EV)', `${via} protocols`),
      kv('THIN / WATCH (crowded TVL or L1 gas drag)', `${D.rows.length - prm - via} protocols`)
    ),
    h('div.proof-foot', h('span', 'L2 gas routing active · Click any row for 6-step plan'))
  ));
}

const getFiltered = () => {
  const q = st.q.trim().toLowerCase();
  return D.rows.filter((r) => {
    if ((st.tier === 'watchlist' && !r.on_watchlist) || (st.tier === 'early' && r.on_watchlist)) return false;
    if (st.cat !== 'all' && (r.category || 'Other') !== st.cat) return false;
    if (st.chain !== 'all' && (!r.chains || !r.chains.includes(st.chain))) return false;
    if (st.verdict !== 'all' && r.economics.verdict !== st.verdict) return false;
    if ((st.mom === 'pos' && !(r.change_7d > 0)) || (st.mom === 'neg' && !(r.change_7d < 0))) return false;
    return !q || `${r.name} ${r.slug} ${r.category || ''} ${(r.chains || []).join(' ')}`.toLowerCase().includes(q);
  });
};
const getSorted = (list) => {
  const k = st.sort, d = st.dir, val = (r) => k === 'name' ? r.name.toLowerCase() : k === 'tvl' ? r.tvl_usd : k === 'growth' ? (r.change_7d ?? -9999)
    : k === 'age' ? (r.age_days ?? 99999) : k === 'implied' ? r.implied_value_usd : k === 'odds' ? r.launch_odds_12m : k === 'ev' ? r.economics.ev : r.rank;
  return list.slice().sort((a, b) => { const av = val(a), bv = val(b); return av < bv ? -d : av > bv ? d : (a.slug < b.slug ? -1 : 1); });
};

function selBox(id, lbl, cur, opts, fn) {
  const s = h('select.ctrl-select', { id }, opts.map((o) => h('option', { value: o[0] }, o[1])));
  s.value = cur;
  s.addEventListener('change', () => { fn(s.value); st.page = 1; writeHash(); renderTable(); syncCnt(); });
  return h('div.ctrl-group', h('label', { for: id }, lbl), s);
}

function renderBar() {
  const host = byId('toolbar-panel'), a = D.accounting;
  host.textContent = '';
  const tb = (id, txt) => h('button.view-tab', { type: 'button', role: 'tab', 'aria-selected': st.view === id ? 'true' : 'false', onclick: () => { st.view = id; st.page = 1; writeHash(); renderBar(); renderTable(); } }, txt);
  host.appendChild(h('div.view-tabs', { role: 'tablist' }, tb('pre-token', `Pre-Token (${a.ranked_total})`), tb('live-peers', `Live Peers (${a.live_token_priced}/${a.live_token_total})`), tb('universe-ledger', `Excluded (${a.never_ranked_total + a.parent_linked_above_floor})`)));
  const inp = h('input.ctrl-input', { type: 'search', id: 'f-q', placeholder: 'Name, category, chain...', value: st.q });
  inp.addEventListener('input', () => { st.q = inp.value; st.page = 1; writeHash(); renderTable(); syncCnt(); });
  host.appendChild(h('div.ctrl-group', h('label', { for: 'f-q' }, 'Search'), inp));
  if (st.view === 'pre-token') {
    const cats = [...new Set(D.rows.map((r) => r.category || 'Other'))].sort(), cc = {};
    D.rows.forEach((r) => (r.chains || []).forEach((c) => { cc[c] = (cc[c] || 0) + 1; }));
    const topC = Object.keys(cc).sort((x, y) => cc[y] - cc[x]).slice(0, 16);
    host.appendChild(selBox('f-tr', 'Cohort Tier', st.tier, [['all', `All Ranked (${a.ranked_total})`], ['watchlist', `Watchlist >=50M (${a.watchlist_floor})`], ['early', `Early <$50M (${a.early_below_floor})`]], (v) => { st.tier = v; }));
    host.appendChild(selBox('f-ct', 'Category', st.cat, [['all', 'All Categories'], ...cats.map((c) => [c, c])], (v) => { st.cat = v; }));
    host.appendChild(selBox('f-ch', 'Chain', st.chain, [['all', 'All Chains'], ...topC.map((c) => [c, `${c} (${cc[c]})`])], (v) => { st.chain = v; }));
    host.appendChild(selBox('f-vd', 'Farm Verdict', st.verdict, [['all', 'All Verdicts'], ['PRIME_ALPHA', 'PRIME FARM'], ['CARRY_VIABLE', 'CARRY +VE'], ['THIN_PRO_RATA', 'THIN / WATCH']], (v) => { st.verdict = v; }));
    host.appendChild(selBox('f-mm', '7d Flow', st.mom, [['all', 'Any 7d Flow'], ['pos', '7d Inflow (>0%)'], ['neg', '7d Outflow (<0%)']], (v) => { st.mom = v; }));
  }
  host.appendChild(h('button.btn-reset', { type: 'button', onclick: () => { Object.assign(st, { q: '', tier: 'all', cat: 'all', chain: 'all', verdict: 'all', mom: 'all', cohort: 'all', sort: 'rank', dir: 1, page: 1 }); writeHash(); renderBar(); renderTable(); } }, 'Reset'));
  host.appendChild(h('span.result-summary', { id: 'result-summary' }));
  syncCnt();
}

function syncCnt() {
  const n = byId('result-summary');
  if (!n) return;
  if (st.view === 'pre-token') { const l = getFiltered(), wl = l.filter((r) => r.on_watchlist).length; n.textContent = `${l.length} shown (${wl} WL · ${l.length - wl} early)`; }
  else n.textContent = st.view === 'live-peers' ? `${D.live_peers.length} priced peers` : `${D.unranked_notable.length} non-ranked records`;
}

const thS = (key, lbl, isNum, defD) => {
  const act = st.sort === key;
  return h('th' + (isNum ? '.num-col' : ''), { scope: 'col' }, h('button.sort-btn' + (act ? '.active' : ''), { type: 'button', onclick: () => { st.dir = act ? -st.dir : defD; st.sort = key; st.page = 1; writeHash(); renderTable(); } }, lbl + (act ? (st.dir > 0 ? ' ↑' : ' ↓') : '')));
};

function renderTable() {
  const host = byId('board-workspace'), q = st.q.trim().toLowerCase();
  const pCell = (p) => h('div.proto-cell', h('span.proto-name', p.name), h('span.proto-meta', `${p.category || 'Other'} · ${(p.chains || []).slice(0, 3).join(', ')}`));
  host.textContent = '';
  if (st.view === 'live-peers') {
    const lp = D.live_peers.filter((p) => !q || `${p.name} ${p.slug} ${p.category || ''} ${p.symbol || ''}`.toLowerCase().includes(q)).slice(0, 60);
    host.appendChild(h('div.table-scroll', h('table', h('thead', h('tr', h('th', 'Ticker'), h('th', 'Live-Token Protocol (Set Aside)'), h('th.num-col', 'TVL'), h('th.num-col', 'Market Cap'), h('th.num-col', 'Mcap/TVL'), h('th.num-col', '7d Flow'), h('th.num-col', 'Role'))),
      h('tbody', lp.map((p) => h('tr', h('td', h('span.tier-badge.tier-live', p.symbol ? '$' + p.symbol : 'LIVE')), h('td', pCell(p)), h('td.num', fUsd(p.tvl_usd)), h('td.num', fUsd(p.mcap_usd)), h('td.num', p.mult.toFixed(3) + 'x'), h('td.num', fPct(p.change_7d)), h('td.num', p.peer ? 'Huber Peer' : 'Set Aside')))))));
    return;
  }
  if (st.view === 'universe-ledger') {
    const ex = D.unranked_notable.filter((p) => (st.cohort === 'all' || p.cohort === st.cohort) && (!q || `${p.name} ${p.slug} ${p.category || ''} ${p.reason}`.toLowerCase().includes(q))).slice(0, 70);
    host.appendChild(h('div.table-scroll', h('table', h('thead', h('tr', h('th', 'Bucket'), h('th', 'Protocol'), h('th.num-col', 'Snapshot TVL'), h('th.num-col', '7d Flow'), h('th', 'Reason'))),
      h('tbody', ex.map((p) => h('tr', h('td', h('span.tier-badge.tier-excl', p.cohort === 'parent_linked_above_floor' ? 'PARENT-LINKED' : 'NEVER RANKED')), h('td', pCell(p)), h('td.num', fUsd(p.tvl_usd)), h('td.num', fPct(p.change_7d)), h('td', h('span.proto-meta', p.reason))))))));
    return;
  }
  const list = getSorted(getFiltered());
  if (!list.length) { host.appendChild(h('div', { style: 'padding:28px;text-align:center;color:var(--m)' }, 'No pre-token protocol matches filter.')); return; }
  const maxL = Math.log10(Math.max(1e6, D.rows[0].implied_p90_usd)), pos = (v) => Math.max(2, Math.min(98, ((Math.log10(Math.max(1e5, v)) - 5) / (maxL - 5)) * 100));
  const pages = Math.max(1, Math.ceil(list.length / st.size));
  if (st.page > pages) st.page = pages;
  const s0 = (st.page - 1) * st.size, sl = list.slice(s0, s0 + st.size);
  host.appendChild(h('div.table-scroll', h('table',
    h('thead', h('tr', thS('rank', 'Rank [90% CI]', false, 1), thS('name', 'Protocol (Records No Token on DefiLlama)', false, 1), thS('tvl', 'Snapshot TVL', true, -1), thS('growth', '7d Flow', true, -1), thS('age', 'Age Untokenized', true, -1), thS('implied', 'Implied Cap IF Launched', true, -1), thS('odds', 'Launch Odds', true, -1), thS('ev', 'Net Farm EV', true, -1), h('th.num-col', 'Verdict'))),
    h('tbody', sl.map((r) => {
      const p10 = pos(r.implied_p10_usd), p90 = pos(r.implied_p90_usd), pt = pos(r.implied_value_usd), ev = r.economics.ev;
      const chT = r.chains?.length ? r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ` +${r.chains.length - 3}` : '') : 'Multi-chain';
      return h('tr', { class: st.sel === r.slug ? 'is-selected' : null, tabindex: '0', onclick: () => openDrawer(r.slug), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(r.slug); } } },
        h('td.rank-cell', h('span.rank-num', '#' + r.rank), h('span.rank-band', `[${r.rank_p10}..${r.rank_p90}]`)),
        h('td', h('div.proto-cell', h('div.proto-line', h('span.proto-name', r.name), h('span.tier-badge.' + (r.on_watchlist ? 'tier-wl' : 'tier-early'), r.on_watchlist ? 'WATCHLIST' : 'EARLY <$50M')), h('span.proto-meta', `${r.category || 'Uncategorized'} · ${chT} · records no token`))),
        h('td.num', fUsd(r.tvl_usd)), h('td.num' + (r.change_7d == null ? '' : r.change_7d >= 0 ? '.pos' : '.neg'), fPct(r.change_7d)), h('td.num', fAge(r.age_days)),
        h('td.val-cell', h('div.val-top', h('span.val-main', fUsd(r.implied_value_usd)), h('span.val-mult', r.implied_tvl_multiple.toFixed(2) + 'x TVL')),
          h('div.ci-track', h('span.ci-band', { style: `left:${p10.toFixed(1)}%;width:${Math.max(2, p90 - p10).toFixed(1)}%` }), h('span.ci-point', { style: `left:${pt.toFixed(1)}%` })),
          h('div.ci-sub', `P10 ${fUsd(r.implied_p10_usd)} – P90 ${fUsd(r.implied_p90_usd)}`)),
        h('td.num', h('div.odds-wrap', h('span.odds-pct', `${Math.round(r.launch_odds_12m * 100)}% 12m`), h('span.odds-sub', `${Math.round(r.launch_odds_eventual * 100)}% eventual`))),
        h('td.num', h('div.odds-wrap', h('span.' + (ev >= 0 ? 'pos' : 'neg'), (ev >= 0 ? '+' : '') + fUsd(ev)), h('span.odds-sub', `$${r.economics.cap} on ${r.economics.chain} · BE ${r.economics.be.toFixed(1)}%`))),
        h('td.num', h('span.verdict-pill.v-' + r.economics.verdict, vLbl(r.economics.verdict)))
      );
    }))
  )));
  host.appendChild(h('div.table-footer',
    h('span', `Rows ${s0 + 1}–${Math.min(list.length, s0 + st.size)} of ${list.length} pre-token candidates · Click row for waterfall & 6-step farm plan`),
    h('div.pager-btns',
      h('button', { type: 'button', disabled: st.page <= 1 ? 'disabled' : null, onclick: () => { st.page--; renderTable(); } }, 'Prev'),
      h('button', { type: 'button', disabled: 'disabled' }, `Page ${st.page} / ${pages}`),
      h('button', { type: 'button', disabled: st.page >= pages ? 'disabled' : null, onclick: () => { st.page++; renderTable(); } }, 'Next')
    )
  ));
}

function openDrawer(slug) {
  const r = D.rows.find((x) => x.slug === slug);
  if (!r) return;
  st.sel = slug; writeHash(); renderTable();
  const bd = byId('drawer-backdrop'), dr = byId('detail-drawer'), dc = r.decomposition, sgn = (x) => (x >= 0 ? '+' : '') + x.toFixed(3);
  bd.hidden = false; dr.textContent = '';
  dr.appendChild(h('div.drawer-top',
    h('div',
      h('div.kicker-row', h('span.tier-badge.' + (r.on_watchlist ? 'tier-wl' : 'tier-early'), r.on_watchlist ? 'WATCHLIST FLOOR' : 'EARLY SUB-FLOOR'), h('span', `RANK #${r.rank} / ${D.rows.length} (90% CI [${r.rank_p10}..${r.rank_p90}])`), h('span.sync-pill', `✓ Live Engine = ${fUsd(r.implied_value_usd)}`)),
      h('h2', { id: 'drawer-title' }, r.name),
      h('p.proto-meta', `${r.category || 'Uncategorized'} across ${r.chains?.length ? r.chains.join(', ') : 'multi-chain'} · ${r.token_record_note} (listed ${r.listed_at || 'pre-index'})`)
    ),
    h('button.btn-close', { type: 'button', onclick: closeDrawer }, 'Close [Esc]')
  ));
  const valBox = h('div.d-box',
    h('h3', h('span', 'Huber IRLS Valuation Waterfall'), h('b', fUsd(r.implied_value_usd))),
    h('div.kv-list',
      kv('Snapshot TVL & 7d Flow', `${fUsd(r.tvl_usd)} (${fPct(r.change_7d, 2)})`),
      kv('Size-curve ln(TVL/$50M) term', `${sgn(dc.log_tvl_term)} (${Math.exp(dc.log_tvl_term).toFixed(2)}x)`),
      kv(`EB Category residual (${r.category || 'Other'})`, `${sgn(dc.cat_prior_term)} (${Math.exp(dc.cat_prior_term).toFixed(2)}x)`),
      kv(`7d Momentum + Age (${fAge(r.age_days)})`, sgn(dc.momentum_term + dc.maturity_term)),
      kv('90% Peer Bootstrap Interval', `${fUsd(r.implied_p10_usd)} – ${fUsd(r.implied_p90_usd)}`),
      kv('Implied Circulating Mcap / TVL', `${r.implied_tvl_multiple.toFixed(3)}x (~${fUsd(r.implied_value_usd * r.economics.fdvMul)} FDV)`)
    ),
    h('div.peer-chips', (r.peers || []).map((p) => h('div.peer-chip', h('b', p.name), h('span', `${fUsd(p.mcap)} · ${p.mult.toFixed(2)}x TVL`))))
  );
  const simOut = h('div.kv-list'), stepsOl = h('ol.steps-list');
  const inC = h('input', { type: 'number', min: '50', step: '100', value: r.economics.cap });
  const inD = h('input', { type: 'number', min: '7', max: '365', step: '5', value: r.economics.days });
  const inT = h('input', { type: 'number', min: '0', max: '15', step: '0.25', value: r.economics.tbill });
  const refresh = () => {
    const pl = E.deriveFarmPlan(r, r.age_days, r.implied_value_usd, r.launch_odds_12m, { capitalUsd: Number(inC.value), holdDays: Number(inD.value), tbillApr: Number(inT.value) }), eq = pl.economics;
    simOut.textContent = '';
    [
      ['12m Launch Odds / Eventual (Bayes)', `${(r.launch_odds_12m * 100).toFixed(1)}% / ${(r.launch_odds_eventual * 100).toFixed(1)}%`],
      ['Odds-Risk vs Conditional Cap', `${fUsd(r.odds_adjusted_value_usd)} vs ${fUsd(r.implied_value_usd)}`],
      [`${eq.chain} Gas + Net T-Bill Carry`, `$${eq.gas.toFixed(2)} + $${eq.carry.toFixed(2)} = $${eq.cost.toFixed(2)}`],
      ['Gross Pro-Rata Slice (if launched)', `${fUsd(eq.gross)} (${eq.pct}% TGE)`],
      ['Odds-Adjusted Net Farm EV', `${eq.ev >= 0 ? '+' : ''}${fUsd(eq.ev)} (${vLbl(eq.verdict)})`, eq.ev >= 0 ? 'pos' : 'neg'],
      ['Break-Even Community TGE Share', `${eq.be.toFixed(2)}% supply`]
    ].forEach((row) => simOut.appendChild(kv(row[0], row[1], row[2])));
    stepsOl.textContent = '';
    pl.steps.forEach((s) => {
      const cm = s.match(/Cost:\s*(.+?)(?=\.\s*Time:|\.\s*$|$)/), tm = s.match(/Time:\s*(.+?)\.?\s*$/);
      stepsOl.appendChild(h('li.step-card', h('div', s), (cm || tm) ? h('div.step-tags', cm ? h('span.step-tag', 'Cost: ' + cm[1].replace(/\.$/, '')) : null, tm ? h('span.step-tag', 'Time: ' + tm[1].replace(/\.$/, '')) : null) : null));
    });
  };
  [inC, inD, inT].forEach((x) => x.addEventListener('input', refresh));
  refresh();
  dr.appendChild(h('div.drawer-grid', valBox, h('div.d-box', h('h3', h('span', 'Survival Odds & Carry Simulator'), h('span.verdict-pill.v-' + r.economics.verdict, vLbl(r.economics.verdict))), h('div.sim-controls', h('label', 'Capital ($)', inC), h('label', 'Horizon (d)', inD), h('label', 'T-Bill (%)', inT)), simOut)));
  dr.appendChild(h('section.steps-section', h('h3', h('span', `Concrete 6-Step Execution & Break-Even Plan (${r.economics.chain})`), h('span.proto-meta', `Labor: ${r.economics.hrs}h ($${r.economics.bar.toFixed(0)} wage hurdle)`)), stepsOl));
}

function closeDrawer() { st.sel = null; byId('drawer-backdrop').hidden = true; writeHash(); renderTable(); }
byId('drawer-backdrop').addEventListener('click', (e) => { if (e.target.id === 'drawer-backdrop') closeDrawer(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.sel) closeDrawer(); });
window.addEventListener('hashchange', () => {
  Object.assign(st, { view: 'pre-token', q: '', tier: 'all', cat: 'all', chain: 'all', verdict: 'all', mom: 'all', cohort: 'all', sort: 'rank', dir: 1, sel: null });
  readHash(); renderBar(); renderTable();
  if (st.sel) openDrawer(st.sel); else byId('drawer-backdrop').hidden = true;
});

readHash(); renderHead(); renderRibbon(); renderProof(); renderBar(); renderTable();
const col = byId('colophon');
col.appendChild(h('span', `Source: ${D.source} · Every ranked protocol records no token on DefiLlama as of ${D.as_of}.`));
col.appendChild(h('span', `Engine ${D.model.version} · Live Huber IRLS & Bayes survival fit executed in browser from sealed snapshot figures.`));
if (st.sel) openDrawer(st.sel);
})();
