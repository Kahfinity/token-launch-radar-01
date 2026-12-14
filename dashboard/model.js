// Launch Ledger v2 — Isomorphic Quantitative Valuation, Survival & Farm Engine.
// Runs identically in Node 22 (main.ts) and browser UI on window.SNAPSHOT_BUNDLE.
((global) => {
'use strict';
const DAY = 86400000;
const EXCL = { Bridge: 1, 'Canonical Bridge': 1, 'Liquid Staking': 1, 'Liquid Restaking': 1, 'Restaked BTC': 1, CEX: 1 };
const VER_RE = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/, WRAP_RE = /\b(wrapped|staked|staking)\b/i;
const EXCH_RE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const CAT_TABLE = [
  [/curator/, 4.0, 4.0, 'deposit USDC/WETH in top curated vault', 'compound vault yield & touch secondary market', 'lending bad debt & parameter lag'],
  [/allocator/, 4.25, 6.0, 'supply collateral in automated strategy vault', 'rebalance partner vault or compose receipts', 'contract composition & queue latency'],
  [/rwa/, 4.3, 4.5, 'mint/hold tokenized RWA yield note on-chain', 'roll yield or post RWA note in money market', 'redemption gates & custodian credit'],
  [/basis|cedefi/, 4.4, 5.5, 'mint & stake delta-neutral basis receipt', 'maintain staked receipt across funding epochs', 'negative funding & settlement custody'],
  [/lend|cdp|collateral/, 3.5, 6.0, 'supply collateral & open <=35% LTV borrow leg', 'keep health >=2.2 & cycle partial repay/borrow', 'oracle wick liquidation & kink spikes'],
  [/dex|liquidity/, 3.8, 6.5, 'provide active two-sided LP in deepest pair', 're-center LP range & route two spot swaps', 'impermanent loss / LVR on breakouts'],
  [/deriv|perp|option|prediction/, 2.6, 6.5, 'post USDC margin & hold delta-hedged OI', 'turn over low-slippage limit orders 2x/wk', 'funding bleed & wash-trade filters'],
  [/stak/, 3.4, 5.5, 'restake base collateral in active operator vault', 'verify delegation & unbonding queue', 'slashing & unbonding cooldown']
];

const rnd = (x, d = 4) => { const f = 10 ** d; return Math.round(x * f) / f; };
const clp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const med = (a) => {
  if (!a || !a.length) return 0;
  const s = a.slice().sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]);
};
const ageOf = (asOf, dt) => {
  if (!dt) return null;
  const a = Date.parse(asOf + 'T00:00:00Z'), b = Date.parse(dt + 'T00:00:00Z');
  return isFinite(a) && isFinite(b) ? Math.max(1, Math.floor((a - b) / DAY)) : null;
};
const noTok = (p) => p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
const exclKind = (p) => (p.category === 'CEX' || EXCH_RE.test(p.name)) ? 'cex' : (EXCL[p.category || ''] || WRAP_RE.test(p.name)) ? 'wrap' : VER_RE.test(p.name) ? 'ver' : null;
const isVehicle = (p) => p.category === 'CEX' || EXCH_RE.test(p.name) || Boolean(EXCL[p.category || '']) || WRAP_RE.test(p.name);
const family = (cat) => {
  const c = (cat || '').toLowerCase();
  return /dex|swap|liquidity/.test(c) ? 'amm' : /deriv|option|prediction|perp/.test(c) ? 'deriv'
    : /lend|cdp|collateral|stable/.test(c) ? 'credit' : /rwa|cedefi|basis/.test(c) ? 'inst_rwa'
    : /stak/.test(c) ? 'restake' : /yield|farm|index|curator|allocator/.test(c) ? 'yield' : 'infra';
};
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    const d = Math.abs(M[i][i]) < 1e-12 ? 1e-12 : M[i][i];
    for (let j = i; j <= n; j++) M[i][j] /= d;
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r) => r[n]);
}

function classifyUniverse758(snap) {
  const wl = {}; snap.watchlist.forEach((s) => { wl[s] = 1; });
  const co = { watchlist_floor: [], early_below_floor: [], parent_linked_above_floor: [], live_token_priced: [], live_token_unpriced: [], never_ranked_excluded: [] };
  let nC = 0, nW = 0, nV = 0; const unr = [];
  for (const p of snap.protocols) {
    if (wl[p.slug]) co.watchlist_floor.push(p);
    else if (!noTok(p)) (p.mcap_usd > 0 ? co.live_token_priced : co.live_token_unpriced).push(p);
    else {
      const ex = exclKind(p);
      if (ex) {
        co.never_ranked_excluded.push(p);
        if (ex === 'cex') nC++; else if (ex === 'wrap') nW++; else nV++;
        unr.push({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d, cohort: 'never_ranked_excluded',
          reason: ex === 'cex' ? 'Centralized exchange custody reserve' : ex === 'wrap' ? 'Wrapped/staked/bridged receipt of trading asset' : 'Versioned pool release of existing protocol' });
      } else if (p.tvl_usd >= snap.floor_usd) {
        co.parent_linked_above_floor.push(p);
        unr.push({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d, cohort: 'parent_linked_above_floor',
          reason: 'Omitted from watchlist by DefiLlama parentProtocol linkage' });
      } else co.early_below_floor.push(p);
    }
  }
  unr.sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1));
  const wf = co.watchlist_floor.length, eb = co.early_below_floor.length, lp = co.live_token_priced.length, lu = co.live_token_unpriced.length;
  return {
    wlSet: wl, cohorts: co, unrankedNotable: unr,
    accounting: {
      total_protocols: snap.protocols.length, watchlist_floor: wf, early_below_floor: eb, ranked_total: wf + eb,
      parent_linked_above_floor: co.parent_linked_above_floor.length, live_token_priced: lp, live_token_unpriced: lu,
      live_token_total: lp + lu, never_ranked_total: co.never_ranked_excluded.length,
      never_ranked_cex: nC, never_ranked_wrapped_staked_bridge: nW, never_ranked_versioned: nV
    }
  };
}

const ancTvl = (p) => { const g = clp(p.change_7d ?? 0, -55, 120); return 0.75 * p.tvl_usd + 0.25 * (p.tvl_usd / Math.max(0.45, 1 + g / 100)); };
const sFeat = (p, asOf, fl, mAge) => {
  const g = clp(p.change_7d ?? 0, -55, 120), age = ageOf(asOf, p.listed_at), ch = p.chains?.length || 1;
  return [1, Math.log(Math.max(ancTvl(p), 1e5) / fl), Math.asinh(g / 20), Math.log(Math.max(14, age ?? mAge) / 365), Math.log(1 + Math.max(1, ch)) - Math.log(2)];
};

function fitHuberSizeCurve(peers, asOf, fl, mAge) {
  const n = peers.length, X = peers.map((p) => sFeat(p, asOf, fl, mAge)), y = peers.map((p) => Math.log(p.mcap_usd / ancTvl(p)));
  const gm = med(y), pr = [gm, -0.32, 0.08, 0.06, 0.04], rg = [1, 9, 9, 8, 12], w = new Array(n).fill(1);
  let beta = pr.slice();
  for (let it = 0; it < 28; it++) {
    const A = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]), B = [0, 0, 0, 0, 0];
    for (let r = 0; r < n; r++) for (let j = 0; j < 5; j++) { B[j] += w[r] * X[r][j] * y[r]; for (let k = 0; k < 5; k++) A[j][k] += w[r] * X[r][j] * X[r][k]; }
    for (let d = 0; d < 5; d++) { A[d][d] += rg[d]; B[d] += rg[d] * pr[d]; }
    beta = solve(A, B);
    if (beta[2] < 0.05) beta[2] = 0.05;
    if (beta[4] < 0.03) beta[4] = 0.03;
    for (let m = 0; m < n; m++) { const e = Math.abs(y[m] - X[m].reduce((s, v, c) => s + v * beta[c], 0)); w[m] = e <= 0.96 ? 1 : 0.96 / e; }
  }
  const fR = {}, cR = {}, fP = {}, cP = {};
  for (let q = 0; q < n; q++) {
    const cl = clp(y[q] - X[q].reduce((s, v, c) => s + v * beta[c], 0), -0.95, 0.95), fm = family(peers[q].category), ct = peers[q].category || 'Other';
    (fR[fm] = fR[fm] || []).push(cl); (cR[ct] = cR[ct] || []).push(cl);
  }
  for (const f of Object.keys(fR)) fP[f] = (fR[f].length * med(fR[f])) / (fR[f].length + 7);
  for (const cat of Object.keys(cR)) { const a = cR[cat], fp = fP[family(cat)] || 0; cP[cat] = a.length >= 3 ? (a.length * med(a) + 7 * fp) / (a.length + 7) : fp; }
  return { floor_usd: fl, median_peer_age_days: mAge, grand_log_ratio: rnd(gm, 5), tvl_elasticity: rnd(1 + beta[1], 4), beta_ratio: beta.map((v) => rnd(v, 6)), family_priors: fP, category_priors: cP, weights: w };
}

function scoreProtocolValue(p, asOf, fit, sb) {
  const x = sFeat(p, asOf, fit.floor_usd, fit.median_peer_age_days), b = fit.beta_ratio;
  const sA = sb && isFinite(sb.elasticityShift) ? sb.elasticityShift : 0, mS = sb && isFinite(sb.momentumScale) ? sb.momentumScale : 1;
  const ck = p.category || 'Other', cT = Object.hasOwn(fit.category_priors, ck) ? fit.category_priors[ck] : (fit.family_priors[family(p.category)] || 0);
  const szT = Math.log(Math.max(ancTvl(p), 1e5) / fit.floor_usd) * (1 + b[1] + sA), moT = x[2] * b[2] * mS, agT = x[3] * b[3], chT = x[4] * b[4];
  const lm = Math.log(fit.floor_usd) + b[0] + szT + cT + moT + agT + chT;
  return { implied_usd: clp(Math.round(Math.exp(lm)), 1, 1e14), log_pred: lm, decomposition: { log_tvl_term: rnd(szT), cat_prior_term: rnd(cT), momentum_term: rnd(moT), maturity_term: rnd(agT), chains_term: rnd(chT) } };
}

function crossValidateValuation(peers, asOf, fl, mAge, bW) {
  const lA = [], lC = [], wA = [], wC = [];
  peers.forEach((p, i) => {
    const e = Math.abs(Math.log(p.mcap_usd) - scoreProtocolValue(p, asOf, fitHuberSizeCurve(peers.filter((_, k) => k !== i), asOf, fl, mAge)).log_pred);
    lA.push(e); if (bW[i] >= 0.999) lC.push(e);
  });
  const ch = peers.slice().sort((a, b) => { const x = a.listed_at || '2020-01-01', y = b.listed_at || '2020-01-01'; return x < y ? -1 : x > y ? 1 : (a.slug < b.slug ? -1 : 1); });
  for (let t = Math.max(20, Math.floor(ch.length * 0.28)); t < ch.length; t++) {
    const we = Math.abs(Math.log(ch[t].mcap_usd) - scoreProtocolValue(ch[t], asOf, fitHuberSizeCurve(ch.slice(0, t), asOf, fl, mAge)).log_pred);
    wA.push(we); const rt = ch[t].mcap_usd / Math.max(1, ch[t].tvl_usd); if (rt >= 0.04 && rt <= 2.4) wC.push(we);
  }
  return { loo_core_median_miss: rnd(Math.exp(med(lC)), 2), loo_full_median_miss: rnd(Math.exp(med(lA)), 2), wf_core_median_miss: rnd(Math.exp(med(wC)), 2), wf_full_median_miss: rnd(Math.exp(med(wA)), 2), huber_inlier_share: rnd(bW.filter((w) => w >= 0.999).length / Math.max(1, peers.length), 3) };
}

const hazCdf = (t, f0, t0, gm) => { const tg = Math.max(1, t) ** gm; return f0 + (1 - f0) * (tg / (tg + t0 ** gm)); };

function fitSurvivalFold(tr, asOf, fl, f0, t0, gm) {
  const n = tr.length, y = tr.map((p) => (noTok(p) ? 0 : 1)), Fv = tr.map((p) => hazCdf(ageOf(asOf, p.listed_at) ?? 2200, f0, t0, gm));
  let sY = 0, sF = 0; for (let i = 0; i < n; i++) { sY += y[i]; sF += Fv[i]; }
  const bP = clp(sY / Math.max(1, sF), 0.1, 0.9), l0 = Math.log(bP / (1 - bP)), cN = {}, cD = {}, hN = {}, hD = {}, catP = {}, chP = {};
  tr.forEach((p, k) => {
    const c = p.category || 'Other'; cD[c] = (cD[c] || 0) + Fv[k]; cN[c] = (cN[c] || 0) + y[k];
    (p.chains || []).slice(0, 4).forEach((ch) => { hD[ch] = (hD[ch] || 0) + Fv[k]; hN[ch] = (hN[ch] || 0) + y[k]; });
  });
  for (const c of Object.keys(cD)) catP[c] = clp((cN[c] + 3.5 * bP) / (cD[c] + 3.5), 0.05, 0.95);
  for (const ch of Object.keys(hD)) chP[ch] = clp((hN[ch] + 4 * bP) / (hD[ch] + 4), 0.05, 0.95);
  const feat = (p) => {
    const pc = catP[p.category || 'Other'] || bP, chs = (p.chains || []).slice(0, 4);
    const pch = clp(chs.length ? Math.max(...chs.map((c) => chP[c] || bP)) : bP, 0.05, 0.95);
    return [1, Math.log(pc / (1 - pc)) - l0, Math.log(pch / (1 - pch)) - l0, p.listed_at === null ? 1 : 0, Math.log(Math.max(p.tvl_usd, 1e5) / fl), Math.log(1 + Math.max(1, p.chains?.length || 1)) - Math.log(2), Math.asinh(clp(p.change_7d || 0, -60, 120) / 25)];
  };
  const beta = [l0, 0.85, 0.45, 0.25, 0.04, 0.08, 0], pr = [l0, 0.85, 0.45, 0.25, 0.02, 0.08, 0], lm = [1.5, 3, 4.5, 3, 6, 5, 6];
  for (let it = 0; it < 20; it++) {
    const H = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0, 0, 0]), g = [0, 0, 0, 0, 0, 0, 0];
    for (let r = 0; r < n; r++) {
      const x = feat(tr[r]), Fi = Fv[r], z = x.reduce((s, v, j) => s + v * beta[j], 0);
      const pi = 1 / (1 + Math.exp(-clp(z, -15, 15))), Pi = clp(pi * Fi, 1e-6, 1 - 1e-6);
      const gz = ((y[r] - Pi) * (1 - pi)) / (1 - Pi), wz = Math.max(1e-5, (Fi * pi * (1 - pi) ** 2) / (1 - Pi));
      for (let a = 0; a < 7; a++) { g[a] += x[a] * gz; for (let b = 0; b < 7; b++) H[a][b] += wz * x[a] * x[b]; }
    }
    for (let d = 0; d < 7; d++) { H[d][d] += lm[d]; g[d] -= lm[d] * (beta[d] - pr[d]); }
    solve(H, g).forEach((st, s) => { beta[s] += st; });
  }
  return {
    tau0_days: t0, beta, feat,
    predictOdds(p, age) {
      const z = feat(p).reduce((s, v, j) => s + v * beta[j], 0), pi = 1 / (1 + Math.exp(-clp(z, -15, 15))), t = age ?? 1500;
      const Ft = hazCdf(t, f0, t0, gm), Ft12 = hazCdf(t + 365, f0, t0, gm), den = Math.max(1e-6, 1 - pi * Ft);
      const ev = clp((pi * (1 - Ft)) / den, 0.04, 0.95);
      return { pi: rnd(pi), eventual: rnd(ev), odds12m: rnd(clp((pi * (Ft12 - Ft)) / den, 0.03, ev)) };
    }
  };
}

function calibrateSurvivalUniverse(protos, asOf, fl) {
  const f0 = 0.25, t0 = 660, gm = 1.75, pool = protos.filter((p) => !isVehicle(p));
  const y = pool.map((p) => (noTok(p) ? 0 : 1)), oof = new Array(pool.length).fill(0);
  for (let f = 0; f < 20; f++) {
    const tr = [], te = [];
    pool.forEach((p, i) => (i % 20 === f ? te.push(i) : tr.push(p)));
    const fm = fitSurvivalFold(tr, asOf, fl, f0, t0, gm);
    for (const idx of te) {
      const p = pool[idx], z = fm.feat(p).reduce((s, v, j) => s + v * fm.beta[j], 0);
      oof[idx] = (1 / (1 + Math.exp(-clp(z, -15, 15)))) * hazCdf(ageOf(asOf, p.listed_at) ?? 2200, f0, t0, gm);
    }
  }
  const bs = oof.reduce((s, v, i) => s + (v - y[i]) ** 2, 0);
  let cc = 0, pr = 0;
  for (let a = 0; a < pool.length; a++) if (y[a] === 1) for (let b = 0; b < pool.length; b++) if (y[b] === 0) { pr++; cc += oof[a] > oof[b] ? 1 : oof[a] === oof[b] ? 0.5 : 0; }
  const pd = oof.map((v, i) => ({ pr: v, y: y[i] })).sort((u, v) => u.pr - v.pr), bins = [];
  for (let bn = 0; bn < 6; bn++) {
    const sl = pd.slice(Math.floor((bn * pd.length) / 6), Math.floor(((bn + 1) * pd.length) / 6));
    bins.push({ label: 'B' + (bn + 1), n: sl.length, pred: rnd(sl.reduce((s, x) => s + x.pr, 0) / Math.max(1, sl.length), 3), obs: rnd(sl.reduce((s, x) => s + x.y, 0) / Math.max(1, sl.length), 3) });
  }
  return { full: fitSurvivalFold(pool, asOf, fl, f0, t0, gm), poolCount: pool.length, brier: rnd(bs / Math.max(1, pool.length)), auc: rnd(cc / Math.max(1, pr)), bins, pool };
}

const gasOf = (ch) => {
  const c = (ch || '').toLowerCase();
  if (c === 'ethereum') return { s: 14, w: 3.5 };
  if (c === 'bitcoin') return { s: 9, w: 2.5 };
  if (c === 'tron') return { s: 3.5, w: 1 };
  if (/^(solana|sui|aptos|sonic|hyperliquid l1|sei|ton)$/.test(c)) return { s: 0.25, w: 0.08 };
  return /^(arbitrum|base|optimism|linea|scroll|zksync era|blast|mantle|avalanche|bsc|ink|monad)$/.test(c) ? { s: 0.6, w: 0.18 } : { s: 1.1, w: 0.32 };
};
const bestChain = (chs) => {
  if (!chs?.length) return { c1: 'Ethereum', c2: null };
  let b = chs[0], bc = gasOf(b).s + 6 * gasOf(b).w;
  for (const ch of chs.slice(1, 5)) { const c = gasOf(ch).s + 6 * gasOf(ch).w; if (c + 2 < bc) { b = ch; bc = c; } }
  return { c1: b, c2: chs.find((x) => x !== b) || null };
};
const catProf = (cat) => CAT_TABLE.find((r) => r[0].test((cat || '').toLowerCase())) || [null, 3.6, 5.5, 'deposit collateral in core vault across epochs', 'run organic top-up or epoch checkpoint', 'contract exploit & TVL dilution'];
const fCmp = (n) => (n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : '$' + (n / 1e6).toFixed(1) + 'M');

function deriveFarmPlan(p, age, impUsd, odds12m, ov) {
  const { c1: ch1, c2: ch2 } = bestChain(p.chains), flg = p.chains?.[0] || ch1, g = gasOf(ch1), pf = catProf(p.category);
  const dCap = ch1.toLowerCase() === 'ethereum' ? (p.tvl_usd >= 250e6 ? 4000 : 2500) : (p.tvl_usd >= 500e6 ? 4500 : p.tvl_usd >= 100e6 ? 2500 : p.tvl_usd >= 30e6 ? 1500 : 1000);
  const dDays = age == null ? 45 : age < 180 ? 60 : age < 450 ? 45 : 35;
  const cap = ov?.capitalUsd ? Math.max(50, Number(ov.capitalUsd)) : dCap;
  const days = ov?.holdDays ? Math.max(7, Number(ov.holdDays)) : dDays;
  const tb = ov && isFinite(ov.tbillApr) ? Math.max(0, Number(ov.tbillApr)) : 4.5;
  const wks = Math.max(4, Math.round(days / 7)), gTot = rnd(g.s + wks * g.w, 2), nApr = rnd(Math.max(0.25, tb - pf[1]), 2);
  const carry = rnd(cap * (nApr / 100) * (days / 365), 2), cost = rnd(gTot + carry, 2), hrs = rnd(0.3 + wks * 0.08, 2), bar = rnd(cost + hrs * 25, 2);
  const fdvMul = 5.0, crd = rnd(clp(1 + 0.35 * (clp(p.change_7d || 0, -35, 80) / 100) * (days / 30), 0.85, 1.75), 3);
  const eTvl = Math.max(5e6, p.tvl_usd * crd), epW = 0.52 * Math.min(1, days / 45), fdv = impUsd * fdvMul;
  const gross = rnd(fdv * (pf[2] / 100) * epW * (cap / eTvl), 2), ev = rnd(odds12m * gross - cost, 2);
  const be = rnd((cost / Math.max(1e-4, fdv * epW * (cap / eTvl))) * 100, 2);
  const verdict = ev >= hrs * 25 ? 'PRIME_ALPHA' : ev >= 0 ? 'CARRY_VIABLE' : 'THIN_PRO_RATA';
  return {
    economics: { chain: ch1, chain2: ch2, cap, days, gas: gTot, tbill: tb, carry, cost, hrs, bar, fdvMul, pct: pf[2], gross, ev, be, verdict },
    steps: [
      `1. Wallet & ${ch1} Gas Routing: Provision hardware wallet${flg !== ch1 ? ` (via ${ch1} over ${flg} L1 to cut gas >85%)` : ''} with $${Math.ceil(gTot + 5)} ${ch1} gas. Cost: $${g.s.toFixed(2)} base gas. Time: 10 min setup.`,
      `2. Core ${p.category || 'DeFi'} Leg on ${p.name}: Deploy $${cap} on ${ch1} to ${pf[3]} (${((gTot / cap) * 100).toFixed(2)}% gas/principal vs $${(p.tvl_usd / 1e6).toFixed(1)}M TVL). Cost: $${cap} capital. Time: 15 min.`,
      `3. Epoch Cadence${ch2 ? ` & ${ch2} Touch` : ''}: Every 7-10d over ${wks} weeks, ${pf[4]}${ch2 ? ` + 1 tx on ${ch2}` : ''}. Cost: ~$${(wks * g.w).toFixed(2)} gas (${wks} cycles). Time: ~5 min/wk (${hrs.toFixed(2)}h total).`,
      `4. Carry vs ${tb.toFixed(2)}% T-Bill (${days}d): Holding $${cap} at ~${pf[1].toFixed(2)}% yield forfeits ${nApr.toFixed(2)}% spread ($${carry.toFixed(2)} carry + $${gTot.toFixed(2)} gas = $${cost.toFixed(2)} friction; $${bar.toFixed(2)} w/ $25/h bar). Cost: $${cost.toFixed(2)} friction. Time: ${days} days.`,
      `5. Pro-Rata & Break-Even: At ${fCmp(impUsd)} mcap (~${fCmp(fdv)} FDV) & ${pf[2].toFixed(1)}% slice across $${(eTvl / 1e6).toFixed(1)}M crowded TVL (${crd}x), $${cap} earns ~$${gross.toFixed(2)} if launched (${Math.round(odds12m * 100)}% 12m odds => ${ev >= 0 ? '+' : '-'}$${Math.abs(ev).toFixed(2)} EV; BE: ${be.toFixed(2)}%). Cost: ${be.toFixed(2)}% BE share. Time: 5 min.`,
      `6. Risk & Exit Guardrails: Monitor ${pf[5]}. Claim via ${p.name} official domain, revoke approvals on exit, and unwind if TVL dilution outpaces multiple after ${days}d. Cost: $0 check. Time: 10 min unwind.`
    ]
  };
}

function compileLaunchRadar(snap, bootMap, sb) {
  const uni = classifyUniverse758(snap), asOf = snap.as_of, fl = snap.floor_usd;
  const peers = uni.cohorts.live_token_priced.filter((p) => exclKind(p) === null);
  const mAge = Math.round(med(peers.map((p) => ageOf(asOf, p.listed_at)).filter(Boolean))) || 730;
  const fit = fitHuberSizeCurve(peers, asOf, fl, mAge), cv = crossValidateValuation(peers, asOf, fl, mAge, fit.weights);
  const surv = calibrateSurvivalUniverse(snap.protocols, asOf, fl);
  const near = (p) => {
    const fm = family(p.category), lt = Math.log(Math.max(p.tvl_usd, 1));
    return peers.map((pr) => ({ pr, d: (pr.category === p.category ? 0 : family(pr.category) === fm ? 0.9 : 2.4) + 0.45 * Math.abs(Math.log(Math.max(pr.tvl_usd, 1)) - lt) }))
      .sort((a, b) => a.d - b.d || (a.pr.slug < b.pr.slug ? -1 : 1)).slice(0, 3)
      .map((x) => ({ name: x.pr.name, mcap: x.pr.mcap_usd, mult: rnd(x.pr.mcap_usd / Math.max(1, x.pr.tvl_usd), 3) }));
  };
  const cands = uni.cohorts.watchlist_floor.concat(uni.cohorts.early_below_floor), tbOv = sb && isFinite(sb.tbillApr) ? sb.tbillApr : 4.5;
  const rows = cands.map((p) => {
    const age = ageOf(asOf, p.listed_at), val = scoreProtocolValue(p, asOf, fit, sb), odds = surv.full.predictOdds(p, age);
    const farm = deriveFarmPlan(p, age, val.implied_usd, odds.odds12m, { tbillApr: tbOv });
    const bt = bootMap?.[p.slug] || { p10: Math.round(val.implied_usd * 0.56), p90: Math.round(val.implied_usd * 1.85), r10: 1, r90: cands.length };
    return { p, age, val, odds, farm, bt, peers: near(p) };
  }).sort((a, b) => b.val.implied_usd - a.val.implied_usd || (a.p.slug < b.p.slug ? -1 : 1)).map((s, i) => ({
    rank: i + 1, slug: s.p.slug, name: s.p.name, category: s.p.category, chains: s.p.chains, tvl_usd: s.p.tvl_usd, change_7d: s.p.change_7d,
    listed_at: s.p.listed_at, on_watchlist: Boolean(uni.wlSet[s.p.slug]), token_record_note: 'records no token on DefiLlama', age_days: s.age,
    implied_value_usd: s.val.implied_usd, implied_p10_usd: s.bt.p10, implied_p90_usd: s.bt.p90, rank_p10: s.bt.r10, rank_p90: s.bt.r90,
    implied_tvl_multiple: rnd(s.val.implied_usd / Math.max(1, s.p.tvl_usd)),
    launch_odds_eventual: s.odds.eventual, launch_odds_12m: s.odds.odds12m,
    odds_adjusted_value_usd: Math.max(1, Math.round(s.val.implied_usd * s.odds.odds12m)),
    decomposition: s.val.decomposition, economics: s.farm.economics, peers: s.peers, farm_steps: s.farm.steps
  }));
  const ageCo = [['<6m', 0, 180], ['6-12m', 180, 365], ['1-2y', 365, 730], ['2-4y', 730, 1460], ['>4y/leg', 1460, 1e9]].map((b) => {
    const s = surv.pool.filter((p) => { const a = p.listed_at ? (ageOf(asOf, p.listed_at) || 0) : 9999; return a >= b[1] && a < b[2]; });
    return { label: b[0], n: s.length, token_rate: rnd(s.filter((p) => !noTok(p)).length / Math.max(1, s.length), 3) };
  });
  const liveP = uni.cohorts.live_token_priced.slice().sort((a, b) => (b.mcap_usd || 0) - (a.mcap_usd || 0)).map((p) => ({
    slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, mult: rnd(p.mcap_usd / Math.max(1, p.tvl_usd)), change_7d: p.change_7d, symbol: p.symbol, peer: exclKind(p) === null
  }));
  return {
    as_of: asOf, source: snap.source, floor_usd: fl, accounting: uni.accounting,
    model: { version: 'huber-size-eb-v2', floor_usd: fl, tvl_elasticity: fit.tvl_elasticity, beta_ratio: fit.beta_ratio, tau0_days: surv.full.tau0_days },
    validation: { peer_count_standalone: peers.length, ...cv, odds_universe_count: surv.poolCount, odds_loo_brier: surv.brier, odds_loo_auc: surv.auc, reliability_bins: surv.bins, age_cohorts: ageCo, peer_scatter: peers.map((p, i) => ({ tvl: p.tvl_usd, mcap: p.mcap_usd, inlier: fit.weights[i] >= 0.999 })) },
    rows, live_peers: liveP, unranked_notable: uni.unrankedNotable
  };
}

global.LaunchEngine = { classifyUniverse758, fitHuberSizeCurve, scoreProtocolValue, crossValidateValuation, calibrateSurvivalUniverse, deriveFarmPlan, compileLaunchRadar };
})(typeof globalThis !== 'undefined' ? globalThis : window);
