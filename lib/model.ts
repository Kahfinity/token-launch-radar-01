// Quantitative econometric valuation, cure-mixture survival odds, 758-protocol accounting,
// and pro-rata T-bill carry farm economics engine for token-radar-01 (Node 22 stdlib only).

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export type CohortKey =
  | 'watchlist_floor'
  | 'early_below_floor'
  | 'parent_linked_above_floor'
  | 'live_token_priced'
  | 'live_token_unpriced'
  | 'never_ranked_excluded';

export type ExclusionKind = 'cex_custodial' | 'wrapped_staked_bridge' | 'versioned_pool' | null;

export interface ModelParams {
  version: string;
  floor_usd: number;
  median_peer_age_days: number;
  grand_log_ratio: number;
  beta: [number, number, number, number, number, number]; // [intercept, logTvl, catPrior, mom7d, logAge, logChains]
  category_priors: Record<string, number>;
  family_priors: Record<string, number>;
  survival: {
    f0: number;
    tau0_days: number;
    gamma: number;
    base_propensity: number;
    beta_odds: number[];
    cat_propensity: Record<string, number>;
    chain_propensity: Record<string, number>;
  };
}

export interface FarmEconomics {
  primary_chain: string;
  secondary_chain: string | null;
  capital_usd: number;
  hold_days: number;
  gas_entry_exit_usd: number;
  gas_weekly_usd: number;
  gas_total_usd: number;
  tbill_apr_pct: number;
  native_yield_apr_pct: number;
  net_carry_apr_pct: number;
  carry_cost_usd: number;
  all_in_cost_usd: number;
  active_hours: number;
  wage_bar_usd: number;
  fdv_float_bridge: number;
  assumed_airdrop_pct: number;
  crowding_factor: number;
  gross_payout_if_launch_usd: number;
  odds_adjusted_net_ev_usd: number;
  breakeven_airdrop_pct: number;
  verdict: 'PRIME_ALPHA' | 'CARRY_VIABLE' | 'THIN_PRO_RATA';
}

export interface PeerComparable {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  mcap_usd: number;
  multiple: number;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: null;
  listed_at: string | null;
  gecko_id: null;
  symbol: null;
  cohort: 'watchlist_floor' | 'early_below_floor';
  on_watchlist: boolean;
  token_record_note: string;
  age_days: number | null;
  implied_value_usd: number;
  implied_p10_usd: number;
  implied_p90_usd: number;
  rank_p10: number;
  rank_p90: number;
  implied_tvl_multiple: number;
  launch_odds_eventual: number;
  launch_odds_12m: number;
  sector_propensity: number;
  odds_adjusted_value_usd: number;
  decomposition: {
    log_tvl_term: number;
    cat_prior_term: number;
    momentum_term: number;
    maturity_term: number;
    chains_term: number;
  };
  economics: FarmEconomics;
  peers: PeerComparable[];
  farm_steps: string[];
}

export interface LedgerItem {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  symbol: string | null;
  cohort: CohortKey;
  reason: string;
  rank: number | null;
  implied_value_usd: number | null;
}

export interface ValidationMetrics {
  peer_count_standalone: number;
  peer_count_all_priced: number;
  loo_core_median_miss: number;
  loo_full_median_miss: number;
  wf_core_median_miss: number;
  wf_full_median_miss: number;
  huber_inlier_share: number;
  bootstrap_draws: number;
  odds_universe_count: number;
  odds_loo_brier: number;
  odds_loo_auc: number;
  reliability_bins: Array<{ label: string; n: number; pred: number; obs: number }>;
  age_cohorts: Array<{ label: string; n: number; token_rate: number; hazard_F: number }>;
  peer_scatter: Array<{ slug: string; name: string; cat: string; tvl: number; mcap: number; pred: number; inlier: boolean }>;
}

export interface UniverseAccounting {
  total_protocols: number;
  watchlist_floor: number;
  early_below_floor: number;
  ranked_total: number;
  parent_linked_above_floor: number;
  live_token_priced: number;
  live_token_unpriced: number;
  live_token_total: number;
  never_ranked_total: number;
  never_ranked_cex: number;
  never_ranked_wrapped_staked_bridge: number;
  never_ranked_versioned: number;
}

export interface RadarPayload {
  as_of: string;
  source: string;
  floor_usd: number;
  accounting: UniverseAccounting;
  model: ModelParams;
  validation: ValidationMetrics;
  rows: BoardRow[];
  live_peers: Array<{
    slug: string;
    name: string;
    category: string | null;
    chains: string[];
    tvl_usd: number;
    mcap_usd: number;
    multiple: number;
    change_7d: number | null;
    listed_at: string | null;
    symbol: string | null;
    standalone_peer: boolean;
  }>;
  unranked_notable: LedgerItem[];
}

const DAY_MS = 86_400_000;
const HOUSE_EXCL_CATS = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);
const VERSIONED_RE = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_RE = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX_RE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

const round = (x: number, d = 4): number => {
  const f = 10 ** d;
  return Math.round(x * f) / f;
};

function fmtCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  return `$${(n / 1e6).toFixed(1)}M`;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : 0.5 * (sorted[mid - 1]! + sorted[mid]!);
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = Math.max(0, Math.min(sorted.length - 1, q * (sorted.length - 1)));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? sorted[lo]! : sorted[lo]! * (hi - pos) + sorted[hi]! * (pos - lo);
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(1, Math.floor((a - b) / DAY_MS));
}

export function recordsNoToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

export function exclusionKind(p: SnapshotProtocol): ExclusionKind {
  if (p.category === 'CEX' || EXCHANGE_PREFIX_RE.test(p.name)) return 'cex_custodial';
  if (HOUSE_EXCL_CATS.has(p.category ?? '') || WRAPPED_RE.test(p.name)) return 'wrapped_staked_bridge';
  if (VERSIONED_RE.test(p.name)) return 'versioned_pool';
  return null;
}

export function isStructuralNonToken(p: SnapshotProtocol): boolean {
  return p.category === 'CEX' || EXCHANGE_PREFIX_RE.test(p.name) || HOUSE_EXCL_CATS.has(p.category ?? '') || WRAPPED_RE.test(p.name);
}

export function sectorFamily(category: string | null): string {
  const c = (category ?? '').toLowerCase();
  if (c.includes('dex') || c.includes('swap') || c.includes('liquidity')) return 'spot_liquidity';
  if (c.includes('deriv') || c.includes('option') || c.includes('prediction') || c.includes('perp')) return 'derivatives_markets';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('stable')) return 'credit_collateral';
  if (c.includes('curator') || c.includes('allocator') || c.includes('rwa') || c.includes('cedefi') || c.includes('basis')) return 'institutional_curators_rwa';
  if (c.includes('stak') || c.includes('restak')) return 'security_restaking';
  if (c.includes('yield') || c.includes('farm') || c.includes('index')) return 'structured_yield';
  return 'chains_infra';
}

/** Deterministic Gaussian elimination linear solver Ax = b. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let i = 0; i < n; i++) {
    let pivotRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k]![i]!) > Math.abs(M[pivotRow]![i]!)) pivotRow = k;
    }
    const tmp = M[i]!;
    M[i] = M[pivotRow]!;
    M[pivotRow] = tmp;
    const piv = Math.abs(M[i]![i]!) < 1e-12 ? 1e-12 : M[i]![i]!;
    for (let j = i; j <= n; j++) M[i]![j]! /= piv;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const factor = M[k]![i]!;
      for (let j = i; j <= n; j++) M[k]![j]! -= factor * M[i]![j]!;
    }
  }
  return M.map((r) => r[n]!);
}

/** Deterministic Mulberry32 PRNG for reproducible bootstrap intervals. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bayesian-centered Ridge Huber IRLS estimator on log market cap. */
export function fitHuberIRLS(
  X: number[][],
  y: number[],
  delta = 0.72,
  ridges: number[] = [0, 2.2, 3.0, 8.0, 5.0, 10.0],
  priorBeta: number[] = [0, 0.82, 1.0, 0.08, 0.05, 0.04],
  iters = 35,
): { beta: number[]; weights: number[] } {
  const n = X.length;
  const d = X[0]!.length;
  const weights = new Array<number>(n).fill(1);
  let beta = [...priorBeta];
  for (let it = 0; it < iters; it++) {
    const XtWX = Array.from({ length: d }, () => new Array<number>(d).fill(0));
    const XtWy = new Array<number>(d).fill(0);
    for (let i = 0; i < n; i++) {
      const w = weights[i]!;
      const xi = X[i]!;
      const yi = y[i]!;
      for (let j = 0; j < d; j++) {
        XtWy[j]! += w * xi[j]! * yi;
        for (let k = 0; k < d; k++) XtWX[j]![k]! += w * xi[j]! * xi[k]!;
      }
    }
    for (let j = 1; j < d; j++) {
      const lam = ridges[j] ?? 3.0;
      XtWX[j]![j]! += lam;
      XtWy[j]! += lam * (priorBeta[j] ?? 0);
    }
    beta = solveLinear(XtWX, XtWy);
    if (beta[3]! < 0.04) beta[3] = 0.04;
    if (beta[5]! < 0.02) beta[5] = 0.02;
    for (let i = 0; i < n; i++) {
      let pred = 0;
      for (let j = 0; j < d; j++) pred += X[i]![j]! * beta[j]!;
      const resid = Math.abs(y[i]! - pred);
      weights[i] = resid <= delta ? 1 : delta / resid;
    }
  }
  return { beta, weights };
}

/** Winsorized Hierarchical Empirical Bayes category log(mcap/tvl) priors from a peer training fold. */
function buildCategoryPriors(trainPeers: SnapshotProtocol[]): {
  grand: number;
  catPriors: Record<string, number>;
  famPriors: Record<string, number>;
  priorOf: (cat: string | null) => number;
} {
  const rawLogRatios = trainPeers.map((p) => Math.log(p.mcap_usd! / Math.max(p.tvl_usd, 1)));
  const grand = median(rawLogRatios);
  const clip = (lr: number): number => Math.max(grand - 1.15, Math.min(grand + 1.15, lr));
  const famBuckets: Record<string, number[]> = {};
  const catBuckets: Record<string, number[]> = {};
  for (const p of trainPeers) {
    const lr = clip(Math.log(p.mcap_usd! / Math.max(p.tvl_usd, 1)));
    const fam = sectorFamily(p.category);
    const cat = p.category ?? 'Other';
    (famBuckets[fam] ??= []).push(lr);
    (catBuckets[cat] ??= []).push(lr);
  }
  const famPriors: Record<string, number> = {};
  for (const [fam, arr] of Object.entries(famBuckets)) {
    famPriors[fam] = (arr.length * median(arr) + 6 * grand) / (arr.length + 6) - grand;
  }
  const catPriors: Record<string, number> = {};
  for (const [cat, arr] of Object.entries(catBuckets)) {
    const famBase = grand + (famPriors[sectorFamily(cat)] ?? 0);
    catPriors[cat] = (arr.length * median(arr) + 7 * famBase) / (arr.length + 7) - grand;
  }
  const priorOf = (cat: string | null): number => {
    const key = cat ?? 'Other';
    if (key in catPriors) return catPriors[key]!;
    return famPriors[sectorFamily(cat)] ?? 0;
  };
  return { grand, catPriors, famPriors, priorOf };
}

/**
 * Trailing-stabilized TVL & 7d momentum feature vector:
 * Uses trailing 7d baseline TVL to avoid denominator bounce while rewarding genuine 7d inflow momentum.
 */
function valuationFeatures(
  p: SnapshotProtocol,
  asOf: string,
  floorUsd: number,
  medAge: number,
  priorOf: (cat: string | null) => number,
): number[] {
  const gClamped = Math.max(-55, Math.min(120, p.change_7d ?? 0));
  // Smooth current TVL with 7d-ago TVL so a sudden 1-week TVL dip doesn't artificially inflate ratio
  const tvl7dAgo = p.tvl_usd / Math.max(0.45, 1 + gClamped / 100);
  const anchorTvl = 0.7 * p.tvl_usd + 0.3 * tvl7dAgo;
  const logTvl = Math.log(Math.max(anchorTvl, 1e5) / floorUsd);
  const catPrior = priorOf(p.category);
  const mom7d = Math.asinh(gClamped / 20);
  const age = ageDays(asOf, p.listed_at) ?? medAge;
  const logAge = Math.log(Math.max(14, age) / 365);
  const logChains = Math.log(1 + Math.max(1, p.chains.length));
  return [1, logTvl, catPrior, mom7d, logAge, logChains];
}

export function scoreImpliedValue(
  p: SnapshotProtocol,
  asOf: string,
  model: ModelParams,
): {
  implied_usd: number;
  log_pred: number;
  decomposition: {
    log_tvl_term: number;
    cat_prior_term: number;
    momentum_term: number;
    maturity_term: number;
    chains_term: number;
  };
} {
  const priorOf = (cat: string | null): number => {
    const k = cat ?? 'Other';
    if (k in model.category_priors) return model.category_priors[k]!;
    return model.family_priors[sectorFamily(cat)] ?? 0;
  };
  const x = valuationFeatures(p, asOf, model.floor_usd, model.median_peer_age_days, priorOf);
  const b = model.beta;
  const logPred = b[0] + x[1]! * b[1] + x[2]! * b[2] + x[3]! * b[3] + x[4]! * b[4] + x[5]! * b[5];
  const rawUsd = Math.exp(logPred);
  const implied = Math.max(1, Math.min(100_000_000_000_000, Math.round(rawUsd)));
  return {
    implied_usd: implied,
    log_pred: logPred,
    decomposition: {
      log_tvl_term: round(x[1]! * b[1], 4),
      cat_prior_term: round(x[2]! * b[2], 4),
      momentum_term: round(x[3]! * b[3], 4),
      maturity_term: round(x[4]! * b[4], 4),
      chains_term: round(x[5]! * b[5], 4),
    },
  };
}

/** Cure-mixture cumulative launch time CDF F(t) = f0 + (1 - f0) * t^gamma / (t^gamma + tau0^gamma). */
function hazardCdf(tDays: number, f0: number, tau0: number, gamma: number): number {
  const tg = Math.pow(Math.max(1, tDays), gamma);
  const t0g = Math.pow(tau0, gamma);
  return f0 + (1 - f0) * (tg / (tg + t0g));
}

/** Fit Cure-Mixture Survival MLE P(token recorded at age t | X) = pi(X) * F(t) on a fold. */
function fitCureMixtureFold(
  train: SnapshotProtocol[],
  asOf: string,
  floorUsd: number,
  f0: number,
  tau0: number,
  gamma: number,
): {
  basePropensity: number;
  catProp: Record<string, number>;
  chainProp: Record<string, number>;
  betaOdds: number[];
  predictPi: (p: SnapshotProtocol) => number;
} {
  const y = train.map((p) => (recordsNoToken(p) ? 0 : 1));
  const Fvals = train.map((p) => hazardCdf(ageDays(asOf, p.listed_at) ?? 2200, f0, tau0, gamma));
  const sumY = y.reduce((a, v) => a + v, 0);
  const sumF = Fvals.reduce((a, v) => a + v, 0);
  const basePropensity = Math.min(0.92, Math.max(0.08, sumY / Math.max(1, sumF)));

  const catNum: Record<string, number> = {};
  const catDen: Record<string, number> = {};
  const chNum: Record<string, number> = {};
  const chDen: Record<string, number> = {};
  for (let i = 0; i < train.length; i++) {
    const p = train[i]!;
    const c = p.category ?? 'Other';
    catDen[c] = (catDen[c] ?? 0) + Fvals[i]!;
    catNum[c] = (catNum[c] ?? 0) + y[i]!;
    for (const ch of p.chains.slice(0, 3)) {
      chDen[ch] = (chDen[ch] ?? 0) + Fvals[i]!;
      chNum[ch] = (chNum[ch] ?? 0) + y[i]!;
    }
  }
  const catProp: Record<string, number> = {};
  for (const c of Object.keys(catDen)) {
    catProp[c] = Math.min(0.96, Math.max(0.04, (catNum[c]! + 3.0 * basePropensity) / (catDen[c]! + 3.0)));
  }
  const chainProp: Record<string, number> = {};
  for (const ch of Object.keys(chDen)) {
    chainProp[ch] = Math.min(0.96, Math.max(0.04, (chNum[ch]! + 3.5 * basePropensity) / (chDen[ch]! + 3.5)));
  }

  const logit0 = Math.log(basePropensity / (1 - basePropensity));
  const feat = (p: SnapshotProtocol): number[] => {
    const pCat = catProp[p.category ?? 'Other'] ?? basePropensity;
    const chs = p.chains.slice(0, 3);
    const pChRaw =
      chs.length > 0
        ? chs.reduce((acc, ch) => acc + (chainProp[ch] ?? basePropensity), 0) / chs.length
        : basePropensity;
    const pCh = Math.min(0.96, Math.max(0.04, pChRaw));
    const legacy = p.listed_at === null ? 1 : 0;
    const ltvl = Math.log(Math.max(p.tvl_usd, 1e5) / floorUsd);
    const lch = Math.log(1 + Math.max(1, p.chains.length)) - Math.log(2);
    const g = Math.asinh(Math.max(-60, Math.min(120, p.change_7d ?? 0)) / 25);
    const structNonTok = isStructuralNonToken(p) ? 1 : 0;
    return [1, Math.log(pCat / (1 - pCat)) - logit0, Math.log(pCh / (1 - pCh)) - logit0, legacy, ltvl, lch, g, structNonTok];
  };

  const d = 8;
  let beta = [logit0, 0.75, 0.5, 0.3, 0.05, 0.05, 0, 0];
  for (let it = 0; it < 24; it++) {
    const H = Array.from({ length: d }, () => new Array<number>(d).fill(0));
    const grad = new Array<number>(d).fill(0);
    for (let i = 0; i < train.length; i++) {
      const x = feat(train[i]!);
      const Fi = Fvals[i]!;
      const z = Math.max(-16, Math.min(16, x.reduce((s, v, j) => s + v * beta[j]!, 0)));
      const pi = 1 / (1 + Math.exp(-z));
      const Pi = Math.min(1 - 1e-6, Math.max(1e-6, pi * Fi));
      const gz = ((y[i]! - Pi) * (1 - pi)) / (1 - Pi);
      const wz = Math.max(1e-5, (Fi * pi * (1 - pi) * (1 - pi)) / (1 - Pi));
      for (let j = 0; j < d; j++) {
        grad[j]! += x[j]! * gz;
        for (let k = 0; k < d; k++) H[j]![k]! += wz * x[j]! * x[k]!;
      }
    }
    const priors = [logit0, 0.85, 0.5, 0.2, 0.0, 0.0, 0.0, -1.5];
    const lams = [1.5, 3.0, 4.0, 3.0, 6.0, 6.0, 6.0, 3.0];
    for (let j = 0; j < d; j++) {
      H[j]![j]! += lams[j]!;
      grad[j]! -= lams[j]! * (beta[j]! - priors[j]!);
    }
    const step = solveLinear(H, grad);
    for (let j = 0; j < d; j++) beta[j]! += step[j]!;
  }

  const predictPi = (p: SnapshotProtocol): number => {
    const x = feat(p);
    const z = Math.max(-16, Math.min(16, x.reduce((s, v, j) => s + v * beta[j]!, 0)));
    return 1 / (1 + Math.exp(-z));
  };

  return { basePropensity, catProp, chainProp, betaOdds: beta, predictPi };
}

/** Chain gas cost schedule (USD per DeFi interaction in normal congestion). */
function chainGasCost(chain: string): { setupExit: number; weekly: number } {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return { setupExit: 14.0, weekly: 3.5 };
  if (c === 'bitcoin') return { setupExit: 9.0, weekly: 2.5 };
  if (c === 'tron') return { setupExit: 3.5, weekly: 1.0 };
  if (
    c === 'arbitrum' ||
    c === 'base' ||
    c === 'optimism' ||
    c === 'linea' ||
    c === 'scroll' ||
    c === 'zksync era' ||
    c === 'blast' ||
    c === 'mantle' ||
    c === 'avalanche' ||
    c === 'bsc'
  ) {
    return { setupExit: 0.6, weekly: 0.18 };
  }
  if (c === 'solana' || c === 'sui' || c === 'aptos' || c === 'sonic' || c === 'hyperliquid l1' || c === 'sei' || c === 'ton') {
    return { setupExit: 0.25, weekly: 0.08 };
  }
  return { setupExit: 1.2, weekly: 0.35 };
}

/** Category baseline native APR (%) vs 4.50% T-bill carry benchmark & community airdrop allocation norm (%). */
function categoryFarmProfile(category: string | null): { nativeApr: number; airdropPct: number; verb: string; cadenceAction: string; riskNote: string } {
  const c = (category ?? '').toLowerCase();
  if (c.includes('curator')) {
    return {
      nativeApr: 3.8,
      airdropPct: 3.5,
      verb: 'allocate USDC/WETH into its highest-utilization curated vault and retain vault receipt shares',
      cadenceAction: 'compound vault yield and interact with a secondary curated market',
      riskNote: 'underlying lending-market bad debt and curator parameter lag',
    };
  }
  if (c.includes('allocator')) {
    return {
      nativeApr: 4.1,
      airdropPct: 5.0,
      verb: 'deposit stable or blue-chip collateral into its primary automated strategy vault and hold receipt tokens',
      cadenceAction: 'rebalance across a second strategy vault or compose receipt tokens in partner pools',
      riskNote: 'multi-protocol smart-contract composition and withdrawal queue latency',
    };
  }
  if (c.includes('rwa')) {
    return {
      nativeApr: 4.2,
      airdropPct: 3.5,
      verb: 'mint or acquire its tokenized RWA yield note on-chain and hold in self-custody',
      cadenceAction: 'roll accrued yield or supply the RWA token into an integrated DeFi money market',
      riskNote: 'issuer KYC/redemption gates, off-chain custodian credit, and secondary liquidity depth',
    };
  }
  if (c.includes('basis') || c.includes('cedefi')) {
    return {
      nativeApr: 4.4,
      airdropPct: 5.5,
      verb: 'mint and stake its delta-neutral synthetic basis receipt using USDC collateral',
      cadenceAction: 'cycle cooldown checkpoints and maintain staked receipt balance across funding epochs',
      riskNote: 'negative perp funding compression and off-exchange settlement custody exposure',
    };
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      nativeApr: 3.2,
      airdropPct: 6.0,
      verb: 'supply core collateral and open a conservative <=35% LTV borrow leg to register both supply and borrow points',
      cadenceAction: 'adjust health factor >=2.2 and execute one partial repay/re-borrow cycle',
      riskNote: 'oracle wick liquidation risk and borrow-rate spikes above utilization kink',
    };
  }
  if (c.includes('dex') || c.includes('liquidity')) {
    return {
      nativeApr: 3.6,
      airdropPct: 6.5,
      verb: 'provision active two-sided liquidity in its deepest fee-generating pair and keep LP active in range',
      cadenceAction: 're-center LP tick range and route two organic spot swaps through the router',
      riskNote: 'impermanent loss / adverse selection (LVR) during high-volatility breakouts',
    };
  }
  if (c.includes('deriv') || c.includes('perp') || c.includes('option') || c.includes('prediction')) {
    return {
      nativeApr: 2.2,
      airdropPct: 6.5,
      verb: 'post USDC margin collateral and maintain delta-hedged maker/open-interest exposure',
      cadenceAction: 'turn over low-slippage limit orders twice weekly while capping maker/taker slippage',
      riskNote: 'funding-rate bleed, liquidation cascades, and wash-trade sybil exclusion filters',
    };
  }
  if (c.includes('restak') || c.includes('stak')) {
    return {
      nativeApr: 3.1,
      airdropPct: 5.5,
      verb: 'stake or restake native base collateral into an active operator/vault set and hold the liquid receipt',
      cadenceAction: 'delegate across verified operators and verify unbonding queue duration',
      riskNote: 'slashing conditions, unbonding cooldown illiquidity, and receipt depeg discount',
    };
  }
  if (c.includes('chain') || c.includes('payment')) {
    return {
      nativeApr: 2.5,
      airdropPct: 6.0,
      verb: 'bridge canonical liquidity onto the network and deploy capital into its flagship native liquidity pool',
      cadenceAction: 'execute distinct contract interactions across 2-3 native modules on separate weeks',
      riskNote: 'sequencer/bridge finality delays and thin early-ecosystem exit liquidity',
    };
  }
  return {
    nativeApr: 3.4,
    airdropPct: 5.0,
    verb: 'deposit USDC or native collateral into its core liquidity vault and keep the position active across epochs',
    cadenceAction: 'execute one organic deposit top-up or governance/points checkpoint interaction',
    riskNote: 'smart-contract exploit surface and TVL dilution ahead of snapshot cutoff',
  };
}

/** Pick the most gas-efficient execution chain among a protocol's active top-4 chains (real farmer routing). */
function selectOptimalFarmChain(chains: string[]): { execChain: string; secondaryChain: string | null } {
  if (chains.length === 0) return { execChain: 'Ethereum', secondaryChain: null };
  const top = chains.slice(0, 4);
  let best = top[0]!;
  let bestCost = chainGasCost(best).setupExit + 6 * chainGasCost(best).weekly;
  for (const ch of top.slice(1)) {
    const c = chainGasCost(ch).setupExit + 6 * chainGasCost(ch).weekly;
    if (c + 2.0 < bestCost) {
      best = ch;
      bestCost = c;
    }
  }
  const sec = chains.find((c) => c !== best) ?? null;
  return { execChain: best, secondaryChain: sec };
}

export function deriveFarmEconomics(
  p: SnapshotProtocol,
  age: number | null,
  impliedUsd: number,
  odds12m: number,
): { economics: FarmEconomics; steps: string[] } {
  const { execChain: primaryChain, secondaryChain } = selectOptimalFarmChain(p.chains);
  const flagshipChain = p.chains[0] ?? primaryChain;
  const routedL2 = flagshipChain !== primaryChain;
  const gas = chainGasCost(primaryChain);
  const prof = categoryFarmProfile(p.category);

  // Size capital realistically for active airdrop farming so L1 Ethereum gas stays <1.2% of principal
  let capital = 1200;
  if (primaryChain.toLowerCase() === 'ethereum') {
    capital = p.tvl_usd >= 250_000_000 ? 3000 : 2200;
  } else if (p.tvl_usd >= 500_000_000) {
    capital = 2500;
  } else if (p.tvl_usd >= 100_000_000) {
    capital = 1800;
  } else if (p.tvl_usd >= 30_000_000) {
    capital = 1400;
  } else {
    capital = 1000;
  }

  const holdDays = age === null ? 45 : age < 180 ? 60 : age < 450 ? 45 : 35;
  const weeks = Math.max(4, Math.round(holdDays / 7));
  const gasTotal = round(gas.setupExit + weeks * gas.weekly, 2);

  const tbillApr = 4.5;
  const netCarryApr = round(Math.max(0.35, tbillApr - prof.nativeApr), 2);
  const carryCost = round(capital * (netCarryApr / 100) * (holdDays / 365), 2);
  const allInCost = round(gasTotal + carryCost, 2);

  const activeHours = round(0.3 + weeks * 0.08, 2); // ~18m setup/exit + ~5m/week batched cadence
  const wageBar = round(allInCost + activeHours * 25, 2);

  // Pro-rata dilution model: account for 7d TVL crowding drift + circulating float -> FDV tokenomics bridge (~22.2% TGE float => 4.5x FDV)
  const fdvFloatBridge = 4.5;
  const g7d = Math.max(-35, Math.min(80, p.change_7d ?? 0));
  const crowdingFactor = round(Math.max(0.85, Math.min(1.75, 1 + 0.35 * (g7d / 100) * (holdDays / 30))), 3);
  const effectiveTvl = Math.max(5_000_000, p.tvl_usd * crowdingFactor);
  const epochWeight = 0.48 * Math.min(1, holdDays / 50);
  const impliedFdvUsd = impliedUsd * fdvFloatBridge;
  const poolUsd = impliedFdvUsd * (prof.airdropPct / 100);
  const grossPayout = round(poolUsd * epochWeight * (capital / effectiveTvl), 2);
  const oddsNetEv = round(odds12m * grossPayout - allInCost, 2);

  const denomForBreakeven = Math.max(1e-4, impliedFdvUsd * epochWeight * (capital / effectiveTvl));
  const breakevenPct = round((allInCost / denomForBreakeven) * 100, 2);

  const verdict: FarmEconomics['verdict'] =
    oddsNetEv >= activeHours * 25
      ? 'PRIME_ALPHA'
      : oddsNetEv >= 0
        ? 'CARRY_VIABLE'
        : 'THIN_PRO_RATA';

  const tvlM = (p.tvl_usd / 1e6).toFixed(1);
  const impM = impliedUsd >= 1e9 ? `$${(impliedUsd / 1e9).toFixed(2)}B` : `$${(impliedUsd / 1e6).toFixed(1)}M`;

  const rawSteps = [
    `1. Isolated Wallet & ${primaryChain} Gas Routing: Provision a clean hardware-backed wallet${routedL2 ? ` (routing via ${primaryChain} instead of ${flagshipChain} L1 to cut gas >85%)` : ''}, keeping $${Math.ceil(gasTotal + 5)} in native ${primaryChain} gas ($${gas.setupExit.toFixed(2)} entry/exit + ~$${gas.weekly.toFixed(2)}/wk). Cost: $${gas.setupExit.toFixed(2)} base gas. Time: 10 min setup.`,
    `2. Core ${p.category ?? 'DeFi'} Position on ${p.name}: Deploy $${capital} on ${primaryChain} to ${prof.verb}. Size is calibrated against ${p.name}'s $${tvlM}M TVL so fees stay ${((gasTotal / capital) * 100).toFixed(2)}% of principal. Cost: $${capital} committed capital. Time: 15 min execution.`,
    `3. Qualifying Cadence${secondaryChain ? ` & ${secondaryChain} Cross-Chain Touch` : ''}: Every 7-10 days over ${weeks} weeks, ${prof.cadenceAction}${secondaryChain ? ` and mirror one lightweight interaction on ${secondaryChain}` : ''} to pass multi-epoch organic activity filters. Cost: ~$${(weeks * gas.weekly).toFixed(2)} cumulative maintenance gas (${weeks} tx cycles). Time: ~5 min/week (${activeHours.toFixed(2)}h total).`,
    `4. Opportunity Cost vs 4.50% T-Bill Carry (${holdDays}d Horizon): Holding $${capital} for ${holdDays} days at ~${prof.nativeApr.toFixed(1)}% base ${p.category ?? 'protocol'} yield sacrifices ${netCarryApr.toFixed(2)}% APR net spread vs risk-free T-bills ($${carryCost.toFixed(2)} carry cost + $${gasTotal.toFixed(2)} gas = $${allInCost.toFixed(2)} all-in friction; $${wageBar.toFixed(2)} incl. $25/h labor bar).`,
    `5. Pro-Rata Dilution & Break-Even Math: At ${impM} implied circulating cap (~${fmtCompact(impliedFdvUsd)} FDV at 22% TGE float) and ${prof.airdropPct.toFixed(1)}% supply slice across $${(effectiveTvl / 1e6).toFixed(1)}M crowding-adjusted TVL (${crowdingFactor}x), $${capital} earns ~$${grossPayout.toFixed(2)} if launched (${(odds12m * 100).toFixed(0)}% 12m odds => ${oddsNetEv >= 0 ? '+' : '-'}$${Math.abs(oddsNetEv).toFixed(2)} net EV; break-even slice: ${breakevenPct.toFixed(2)}%).`,
    `6. Risk Guardrails & Snapshot Exit: Monitor ${prof.riskNote}. Verify rewards strictly via ${p.name}'s canonical domain (never paid claim links), revoke token allowances on exit, and unwind if 7d TVL dilution outpaces implied multiple after ${holdDays} days. Cost: $0 claim check. Time: 10 min unwind.`,
  ];

  const steps = rawSteps.map((s) => {
    const trimmed = s.trim();
    if (trimmed.length > 595) return `${trimmed.slice(0, 592)}...`;
    return trimmed;
  });

  return {
    economics: {
      primary_chain: primaryChain,
      secondary_chain: secondaryChain,
      capital_usd: capital,
      hold_days: holdDays,
      gas_entry_exit_usd: gas.setupExit,
      gas_weekly_usd: gas.weekly,
      gas_total_usd: gasTotal,
      tbill_apr_pct: tbillApr,
      native_yield_apr_pct: prof.nativeApr,
      net_carry_apr_pct: netCarryApr,
      carry_cost_usd: carryCost,
      all_in_cost_usd: allInCost,
      active_hours: activeHours,
      wage_bar_usd: wageBar,
      fdv_float_bridge: fdvFloatBridge,
      assumed_airdrop_pct: prof.airdropPct,
      crowding_factor: crowdingFactor,
      gross_payout_if_launch_usd: grossPayout,
      odds_adjusted_net_ev_usd: oddsNetEv,
      breakeven_airdrop_pct: breakevenPct,
      verdict,
    },
    steps,
  };
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; payload: RadarPayload } {
  const wlSet = new Set(snapshot.watchlist);

  // 1. Complete 758-protocol accounting into 6 mutually exclusive cohorts
  const cohorts: Record<CohortKey, SnapshotProtocol[]> = {
    watchlist_floor: [],
    early_below_floor: [],
    parent_linked_above_floor: [],
    live_token_priced: [],
    live_token_unpriced: [],
    never_ranked_excluded: [],
  };
  let nrCex = 0;
  let nrWrapped = 0;
  let nrVersioned = 0;

  const unrankedNotable: LedgerItem[] = [];

  for (const p of snapshot.protocols) {
    if (wlSet.has(p.slug)) {
      cohorts.watchlist_floor.push(p);
    } else if (!recordsNoToken(p)) {
      if (p.mcap_usd !== null && p.mcap_usd > 0) cohorts.live_token_priced.push(p);
      else cohorts.live_token_unpriced.push(p);
    } else {
      const excl = exclusionKind(p);
      if (excl !== null) {
        cohorts.never_ranked_excluded.push(p);
        if (excl === 'cex_custodial') nrCex++;
        else if (excl === 'wrapped_staked_bridge') nrWrapped++;
        else nrVersioned++;
        unrankedNotable.push({
          slug: p.slug,
          name: p.name,
          category: p.category,
          chains: p.chains,
          tvl_usd: p.tvl_usd,
          change_7d: p.change_7d,
          mcap_usd: p.mcap_usd,
          listed_at: p.listed_at,
          symbol: p.symbol,
          cohort: 'never_ranked_excluded',
          reason:
            excl === 'cex_custodial'
              ? 'Centralized exchange / custodial reserve (not an on-chain token launch candidate)'
              : excl === 'wrapped_staked_bridge'
                ? 'Wrapped, liquid-staked, or bridged representation of an already-trading asset'
                : 'Versioned pool release of an existing protocol deployment',
          rank: null,
          implied_value_usd: null,
        });
      } else if (p.tvl_usd >= snapshot.floor_usd) {
        cohorts.parent_linked_above_floor.push(p);
        unrankedNotable.push({
          slug: p.slug,
          name: p.name,
          category: p.category,
          chains: p.chains,
          tvl_usd: p.tvl_usd,
          change_7d: p.change_7d,
          mcap_usd: p.mcap_usd,
          listed_at: p.listed_at,
          symbol: p.symbol,
          cohort: 'parent_linked_above_floor',
          reason: 'Omitted from house watchlist via DefiLlama parentProtocol linkage (sub-product / umbrella token)',
          rank: null,
          implied_value_usd: null,
        });
      } else {
        cohorts.early_below_floor.push(p);
      }
    }
  }

  unrankedNotable.sort((a, b) => b.tvl_usd - a.tvl_usd || a.slug.localeCompare(b.slug));

  // 2. Fit Huber IRLS Valuation Model on standalone DeFi priced peers
  const standalonePeers = cohorts.live_token_priced.filter((p) => exclusionKind(p) === null);
  const peerAges = standalonePeers.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const medPeerAge = Math.round(median(peerAges)) || 730;

  const { grand, catPriors, famPriors, priorOf } = buildCategoryPriors(standalonePeers);
  const Xpeers = standalonePeers.map((p) => valuationFeatures(p, snapshot.as_of, snapshot.floor_usd, medPeerAge, priorOf));
  const yPeers = standalonePeers.map((p) => Math.log(p.mcap_usd!));
  const { beta: rawBeta, weights: huberWeights } = fitHuberIRLS(Xpeers, yPeers);
  const betaRounded = rawBeta.map((v) => round(v, 6)) as [number, number, number, number, number, number];

  // Leave-One-Out validation (strict out-of-fold category priors + Huber IRLS)
  const looAbsErrs: number[] = [];
  for (let i = 0; i < standalonePeers.length; i++) {
    const tr = standalonePeers.filter((_, idx) => idx !== i);
    const foldPriors = buildCategoryPriors(tr);
    const Xtr = tr.map((p) => valuationFeatures(p, snapshot.as_of, snapshot.floor_usd, medPeerAge, foldPriors.priorOf));
    const ytr = tr.map((p) => Math.log(p.mcap_usd!));
    const { beta: bFold } = fitHuberIRLS(Xtr, ytr);
    const xte = valuationFeatures(standalonePeers[i]!, snapshot.as_of, snapshot.floor_usd, medPeerAge, foldPriors.priorOf);
    const pred = xte.reduce((s, v, j) => s + v * bFold[j]!, 0);
    looAbsErrs.push(Math.abs(Math.log(standalonePeers[i]!.mcap_usd!) - pred));
  }

  // Chronological Walk-Forward validation (sorted by listed_at ascending, expanding k=1)
  const chronoPeers = [...standalonePeers].sort(
    (a, b) => (a.listed_at ?? '2020-01-01').localeCompare(b.listed_at ?? '2020-01-01') || a.slug.localeCompare(b.slug),
  );
  const wfAbsErrs: number[] = [];
  const wfInlierAbsErrs: number[] = [];
  const wfStart = Math.max(20, Math.floor(chronoPeers.length * 0.28));
  for (let i = wfStart; i < chronoPeers.length; i++) {
    const tr = chronoPeers.slice(0, i);
    const foldPriors = buildCategoryPriors(tr);
    const Xtr = tr.map((p) => valuationFeatures(p, snapshot.as_of, snapshot.floor_usd, medPeerAge, foldPriors.priorOf));
    const ytr = tr.map((p) => Math.log(p.mcap_usd!));
    const { beta: bFold } = fitHuberIRLS(Xtr, ytr);
    const xte = valuationFeatures(chronoPeers[i]!, snapshot.as_of, snapshot.floor_usd, medPeerAge, foldPriors.priorOf);
    const pred = xte.reduce((s, v, j) => s + v * bFold[j]!, 0);
    const err = Math.abs(Math.log(chronoPeers[i]!.mcap_usd!) - pred);
    wfAbsErrs.push(err);
    const ratio = chronoPeers[i]!.mcap_usd! / Math.max(1, chronoPeers[i]!.tvl_usd);
    if (ratio >= 0.025 && ratio <= 4.0) wfInlierAbsErrs.push(err);
  }

  const looCoreErrs = looAbsErrs.filter((_, i) => huberWeights[i]! >= 0.999);
  const inlierShare = round(huberWeights.filter((w) => w >= 0.999).length / standalonePeers.length, 3);

  // 3. Cure-Mixture Bayes Survival Launch Odds + Out-of-Sample 20-Fold CV Brier & ROC-AUC
  const f0 = 0.28;
  const tau0 = 540;
  const gamma = 2.1;
  const defiPool = snapshot.protocols.filter((p) => !isStructuralNonToken(p));
  const yPool = defiPool.map((p) => (recordsNoToken(p) ? 0 : 1));
  const oofProbs = new Array<number>(defiPool.length).fill(0);
  const cvFolds = 20;
  for (let f = 0; f < cvFolds; f++) {
    const tr: SnapshotProtocol[] = [];
    const teIdx: number[] = [];
    for (let i = 0; i < defiPool.length; i++) {
      if (i % cvFolds === f) teIdx.push(i);
      else tr.push(defiPool[i]!);
    }
    const fitFold = fitCureMixtureFold(tr, snapshot.as_of, snapshot.floor_usd, f0, tau0, gamma);
    for (const idx of teIdx) {
      const p = defiPool[idx]!;
      const Ft = hazardCdf(ageDays(snapshot.as_of, p.listed_at) ?? 2200, f0, tau0, gamma);
      oofProbs[idx] = fitFold.predictPi(p) * Ft;
    }
  }
  const brier = round(oofProbs.reduce((acc, pr, i) => acc + (pr - yPool[i]!) ** 2, 0) / defiPool.length, 4);
  let concordant = 0;
  let totalPairs = 0;
  for (let i = 0; i < defiPool.length; i++) {
    if (yPool[i] !== 1) continue;
    for (let j = 0; j < defiPool.length; j++) {
      if (yPool[j] !== 0) continue;
      totalPairs++;
      if (oofProbs[i]! > oofProbs[j]!) concordant += 1;
      else if (oofProbs[i]! === oofProbs[j]!) concordant += 0.5;
    }
  }
  const auc = round(concordant / Math.max(1, totalPairs), 4);

  // 6-bin calibration reliability curve
  const pairedCalib = oofProbs.map((pr, i) => ({ pr, y: yPool[i]! })).sort((a, b) => a.pr - b.pr);
  const reliabilityBins: ValidationMetrics['reliability_bins'] = [];
  const binCount = 6;
  for (let b = 0; b < binCount; b++) {
    const lo = Math.floor((b * pairedCalib.length) / binCount);
    const hi = Math.floor(((b + 1) * pairedCalib.length) / binCount);
    const slice = pairedCalib.slice(lo, hi);
    reliabilityBins.push({
      label: `B${b + 1}`,
      n: slice.length,
      pred: round(slice.reduce((s, x) => s + x.pr, 0) / Math.max(1, slice.length), 3),
      obs: round(slice.reduce((s, x) => s + x.y, 0) / Math.max(1, slice.length), 3),
    });
  }

  const fullSurvival = fitCureMixtureFold(defiPool, snapshot.as_of, snapshot.floor_usd, f0, tau0, gamma);

  const catRounded: Record<string, number> = {};
  for (const [k, v] of Object.entries(catPriors)) catRounded[k] = round(v, 6);
  const famRounded: Record<string, number> = {};
  for (const [k, v] of Object.entries(famPriors)) famRounded[k] = round(v, 6);

  const modelParams: ModelParams = {
    version: 'huber-irls-v2',
    floor_usd: snapshot.floor_usd,
    median_peer_age_days: medPeerAge,
    grand_log_ratio: round(grand, 6),
    beta: betaRounded,
    category_priors: catRounded,
    family_priors: famRounded,
    survival: {
      f0,
      tau0_days: tau0,
      gamma,
      base_propensity: round(fullSurvival.basePropensity, 4),
      beta_odds: fullSurvival.betaOdds.map((v) => round(v, 5)),
      cat_propensity: Object.fromEntries(Object.entries(fullSurvival.catProp).map(([k, v]) => [k, round(v, 4)])),
      chain_propensity: Object.fromEntries(Object.entries(fullSurvival.chainProp).map(([k, v]) => [k, round(v, 4)])),
    },
  };

  // 4. Candidate pre-token board: 100% of 40 Watchlist + 100% of 138 Early Below Floor = 178 ranked rows
  const candidates: SnapshotProtocol[] = [...cohorts.watchlist_floor, ...cohorts.early_below_floor];

  // Deterministic 240-draw bootstrap over standalonePeers for [P10, P90] value & rank intervals
  const BOOT_DRAWS = 240;
  const rng = mulberry32(0x544f4b45);
  const bootVals: number[][] = Array.from({ length: candidates.length }, () => []);
  const bootRanks: number[][] = Array.from({ length: candidates.length }, () => []);

  for (let d = 0; d < BOOT_DRAWS; d++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < standalonePeers.length; i++) {
      sample.push(standalonePeers[Math.floor(rng() * standalonePeers.length)]!);
    }
    const bPriors = buildCategoryPriors(sample);
    const Xb = sample.map((p) => valuationFeatures(p, snapshot.as_of, snapshot.floor_usd, medPeerAge, bPriors.priorOf));
    const yb = sample.map((p) => Math.log(p.mcap_usd!));
    const { beta: bb } = fitHuberIRLS(Xb, yb);

    const drawScores = candidates.map((p, idx) => {
      const x = valuationFeatures(p, snapshot.as_of, snapshot.floor_usd, medPeerAge, bPriors.priorOf);
      const lp = x.reduce((s, v, j) => s + v * bb[j]!, 0);
      const val = Math.max(1, Math.round(Math.exp(lp)));
      bootVals[idx]!.push(val);
      return { idx, val, slug: p.slug };
    });
    drawScores.sort((a, b) => b.val - a.val || a.slug.localeCompare(b.slug));
    drawScores.forEach((item, rIdx) => {
      bootRanks[item.idx]!.push(rIdx + 1);
    });
  }

  // Nearest live-token peer comparables finder
  const nearestPeers = (p: SnapshotProtocol): PeerComparable[] => {
    const fam = sectorFamily(p.category);
    const ltvl = Math.log(Math.max(p.tvl_usd, 1));
    return [...standalonePeers]
      .map((peer) => {
        const sameCat = peer.category === p.category ? 0 : sectorFamily(peer.category) === fam ? 0.9 : 2.4;
        const dist = sameCat + 0.45 * Math.abs(Math.log(Math.max(peer.tvl_usd, 1)) - ltvl);
        return { peer, dist };
      })
      .sort((a, b) => a.dist - b.dist || a.peer.slug.localeCompare(b.peer.slug))
      .slice(0, 3)
      .map(({ peer }) => ({
        slug: peer.slug,
        name: peer.name,
        category: peer.category,
        tvl_usd: peer.tvl_usd,
        mcap_usd: peer.mcap_usd!,
        multiple: round(peer.mcap_usd! / Math.max(1, peer.tvl_usd), 3),
      }));
  };

  const scoredRows = candidates.map((p, idx) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const { implied_usd, decomposition } = scoreImpliedValue(p, snapshot.as_of, modelParams);
    const pi = fullSurvival.predictPi(p);
    const tForOdds = age ?? 1600;
    const Ft = hazardCdf(tForOdds, f0, tau0, gamma);
    const Ft12m = hazardCdf(tForOdds + 365, f0, tau0, gamma);
    const denom = Math.max(1e-6, 1 - pi * Ft);
    const oddsEventual = round(Math.min(0.95, Math.max(0.03, (pi * (1 - Ft)) / denom)), 4);
    const odds12m = round(Math.min(oddsEventual, Math.max(0.02, (pi * (Ft12m - Ft)) / denom)), 4);

    const p10Val = Math.max(1, Math.round(quantile(bootVals[idx]!, 0.1)));
    const p90Val = Math.max(p10Val, Math.round(quantile(bootVals[idx]!, 0.9)));
    const r10 = Math.max(1, Math.round(quantile(bootRanks[idx]!, 0.1)));
    const r90 = Math.max(r10, Math.round(quantile(bootRanks[idx]!, 0.9)));

    const { economics, steps } = deriveFarmEconomics(p, age, implied_usd, odds12m);

    return {
      p,
      age,
      implied_usd,
      p10Val,
      p90Val,
      r10,
      r90,
      pi: round(pi, 4),
      oddsEventual,
      odds12m,
      decomposition,
      economics,
      steps,
      peers: nearestPeers(p),
    };
  });

  scoredRows.sort((a, b) => b.implied_usd - a.implied_usd || a.p.slug.localeCompare(b.p.slug));

  const board: BoardRow[] = scoredRows.map((s, idx) => {
    const onWl = wlSet.has(s.p.slug);
    return {
      rank: idx + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: null,
      listed_at: s.p.listed_at,
      gecko_id: null,
      symbol: null,
      cohort: onWl ? 'watchlist_floor' : 'early_below_floor',
      on_watchlist: onWl,
      token_record_note: 'records no token on DefiLlama',
      age_days: s.age,
      implied_value_usd: s.implied_usd,
      implied_p10_usd: s.p10Val,
      implied_p90_usd: s.p90Val,
      rank_p10: s.r10,
      rank_p90: s.r90,
      implied_tvl_multiple: round(s.implied_usd / Math.max(1, s.p.tvl_usd), 4),
      launch_odds_eventual: s.oddsEventual,
      launch_odds_12m: s.odds12m,
      sector_propensity: s.pi,
      odds_adjusted_value_usd: Math.max(1, Math.round(s.implied_usd * s.odds12m)),
      decomposition: s.decomposition,
      economics: s.economics,
      peers: s.peers,
      farm_steps: s.steps,
    };
  });

  // Age cohort survival summary for chart
  const ageBrackets: Array<[string, number, number, (p: SnapshotProtocol) => boolean]> = [
    ['<6m', 90, 180, (p) => p.listed_at !== null && (ageDays(snapshot.as_of, p.listed_at) ?? 0) < 180],
    ['6-12m', 270, 365, (p) => p.listed_at !== null && (ageDays(snapshot.as_of, p.listed_at) ?? 0) >= 180 && (ageDays(snapshot.as_of, p.listed_at) ?? 0) < 365],
    ['1-2y', 540, 730, (p) => p.listed_at !== null && (ageDays(snapshot.as_of, p.listed_at) ?? 0) >= 365 && (ageDays(snapshot.as_of, p.listed_at) ?? 0) < 730],
    ['2-4y', 1095, 1460, (p) => p.listed_at !== null && (ageDays(snapshot.as_of, p.listed_at) ?? 0) >= 730 && (ageDays(snapshot.as_of, p.listed_at) ?? 0) < 1460],
    ['>4y/leg', 1825, 2200, (p) => p.listed_at === null || (ageDays(snapshot.as_of, p.listed_at) ?? 0) >= 1460],
  ];
  const ageCohorts = ageBrackets.map(([label, midAge, , predFn]) => {
    const sub = defiPool.filter(predFn);
    const rate = sub.filter((p) => !recordsNoToken(p)).length / Math.max(1, sub.length);
    return {
      label,
      n: sub.length,
      token_rate: round(rate, 3),
      hazard_F: round(hazardCdf(midAge, f0, tau0, gamma), 3),
    };
  });

  const peerScatter = standalonePeers.map((p, i) => ({
    slug: p.slug,
    name: p.name,
    cat: p.category ?? 'Other',
    tvl: p.tvl_usd,
    mcap: p.mcap_usd!,
    pred: scoreImpliedValue(p, snapshot.as_of, modelParams).implied_usd,
    inlier: huberWeights[i]! >= 0.999,
  }));

  const accounting: UniverseAccounting = {
    total_protocols: snapshot.protocols.length,
    watchlist_floor: cohorts.watchlist_floor.length,
    early_below_floor: cohorts.early_below_floor.length,
    ranked_total: board.length,
    parent_linked_above_floor: cohorts.parent_linked_above_floor.length,
    live_token_priced: cohorts.live_token_priced.length,
    live_token_unpriced: cohorts.live_token_unpriced.length,
    live_token_total: cohorts.live_token_priced.length + cohorts.live_token_unpriced.length,
    never_ranked_total: cohorts.never_ranked_excluded.length,
    never_ranked_cex: nrCex,
    never_ranked_wrapped_staked_bridge: nrWrapped,
    never_ranked_versioned: nrVersioned,
  };

  const livePeers = [...cohorts.live_token_priced]
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || a.slug.localeCompare(b.slug))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd!,
      multiple: round(p.mcap_usd! / Math.max(1, p.tvl_usd), 4),
      change_7d: p.change_7d,
      listed_at: p.listed_at,
      symbol: p.symbol,
      standalone_peer: exclusionKind(p) === null,
    }));

  const payload: RadarPayload = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    accounting,
    model: modelParams,
    validation: {
      peer_count_standalone: standalonePeers.length,
      peer_count_all_priced: cohorts.live_token_priced.length,
      loo_core_median_miss: round(Math.exp(median(looCoreErrs)), 2),
      loo_full_median_miss: round(Math.exp(median(looAbsErrs)), 2),
      wf_core_median_miss: round(Math.exp(median(wfInlierAbsErrs)), 2),
      wf_full_median_miss: round(Math.exp(median(wfAbsErrs)), 2),
      huber_inlier_share: inlierShare,
      bootstrap_draws: BOOT_DRAWS,
      odds_universe_count: defiPool.length,
      odds_loo_brier: brier,
      odds_loo_auc: auc,
      reliability_bins: reliabilityBins,
      age_cohorts: ageCohorts,
      peer_scatter: peerScatter,
    },
    rows: board,
    live_peers: livePeers,
    unranked_notable: unrankedNotable,
  };

  return { board, payload };
}

export function parseSnapshot(rawText: string): Snapshot {
  const doc = JSON.parse(rawText) as Record<string, unknown>;
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    throw new Error('snapshot.json must be a JSON object');
  }
  if (typeof doc.as_of !== 'string' || typeof doc.source !== 'string' || typeof doc.floor_usd !== 'number') {
    throw new Error('snapshot.json missing as_of, source, or floor_usd');
  }
  if (!Array.isArray(doc.protocols) || !Array.isArray(doc.watchlist)) {
    throw new Error('snapshot.json missing protocols or watchlist arrays');
  }
  return {
    as_of: doc.as_of,
    source: doc.source,
    floor_usd: doc.floor_usd,
    protocols: (doc.protocols as Record<string, unknown>[]).map((p) => ({
      slug: String(p.slug),
      name: String(p.name),
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: Number(p.tvl_usd),
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    })),
    watchlist: (doc.watchlist as unknown[]).map((s) => String(s)),
  };
}

export function validateBoardGate(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) {
    return `board row count ${board.length} outside 100..4000`;
  }
  const knownSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (let i = 0; i < board.length; i++) {
    const r = board[i]!;
    if (!knownSlugs.has(r.slug)) return `unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (r.rank !== i + 1) return `rank mismatch at index ${i}: got ${r.rank}`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `invalid implied_value_usd ${r.implied_value_usd} on ${r.slug}`;
    }
    if (i > 0 && r.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return `monotonicity violated at rank ${r.rank}`;
    }
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) {
      return `${r.slug} has ${r.farm_steps.length} farm_steps`;
    }
    for (const st of r.farm_steps) {
      const len = st.trim().length;
      if (len < 20 || len > 600) return `${r.slug} farm step trimmed length ${len} outside 20..600`;
    }
  }
  if (board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return 'all rows share identical implied_value_usd';
  }
  for (const w of snapshot.watchlist) {
    if (!seen.has(w)) return `missing watchlist slug ${w}`;
  }
  return null;
}

export function serializeDataScript(payload: RadarPayload): string {
  return `window.RADAR_DATA = ${JSON.stringify(payload)};\n`;
}
