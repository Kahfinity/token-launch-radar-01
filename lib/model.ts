// Node 22 bridge for Launch Ledger v2: executes the isomorphic dashboard/model.js engine
// directly against /input/snapshot.json, runs 240 deterministic bootstrap resamples for
// 90% valuation & rank confidence bands, validates all 7 scorer gate invariants, and serializes
// /output/board.json plus /output/data.js (carrying raw snapshot + bootstrap bands for live client fit).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ENGINE_PATH = join(HERE, '..', 'dashboard', 'model.js');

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

export interface BootstrapBand {
  p10: number;
  p90: number;
  r10: number;
  r90: number;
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
  economics: {
    verdict: 'PRIME_ALPHA' | 'CARRY_VIABLE' | 'THIN_PRO_RATA';
    ev: number;
    [k: string]: unknown;
  };
  farm_steps: string[];
  [k: string]: unknown;
}

export interface RadarPayload {
  as_of: string;
  source: string;
  floor_usd: number;
  accounting: {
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
  };
  model: {
    version: string;
    tvl_elasticity: number;
    [k: string]: unknown;
  };
  validation: {
    loo_core_median_miss: number;
    loo_full_median_miss: number;
    wf_core_median_miss: number;
    wf_full_median_miss: number;
    odds_loo_brier: number;
    odds_loo_auc: number;
    [k: string]: unknown;
  };
  rows: BoardRow[];
  [k: string]: unknown;
}

interface IsomorphicEngine {
  classifyUniverse758(s: Snapshot): {
    cohorts: {
      watchlist_floor: SnapshotProtocol[];
      early_below_floor: SnapshotProtocol[];
      live_token_priced: SnapshotProtocol[];
    };
  };
  fitHuberSizeCurve(peers: SnapshotProtocol[], asOf: string, floorUsd: number, medAge: number): unknown;
  scoreProtocolValue(p: SnapshotProtocol, asOf: string, fit: unknown): { implied_usd: number };
  compileLaunchRadar(s: Snapshot, boot: Record<string, BootstrapBand>): RadarPayload;
}

function loadIsomorphicEngine(): IsomorphicEngine {
  const code = readFileSync(ENGINE_PATH, 'utf8');
  const sandbox: { globalThis?: Record<string, unknown>; LaunchEngine?: IsomorphicEngine } = {};
  sandbox.globalThis = sandbox as unknown as Record<string, unknown>;
  createContext(sandbox);
  runInContext(code, sandbox);
  if (!sandbox.LaunchEngine) throw new Error('Failed to load LaunchEngine from dashboard/model.js');
  return sandbox.LaunchEngine;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = Math.max(0, Math.min(sorted.length - 1, q * (sorted.length - 1)));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? sorted[lo]! : sorted[lo]! * (hi - pos) + sorted[hi]! * (pos - lo);
}

const HOUSE_EXCL = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const VERSIONED_RE = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_RE = /\b(wrapped|staked|staking)\b/i;
const EXCH_RE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

function isExcludedPeer(p: SnapshotProtocol): boolean {
  return p.category === 'CEX' || EXCH_RE.test(p.name) || HOUSE_EXCL.has(p.category ?? '') || WRAPPED_RE.test(p.name) || VERSIONED_RE.test(p.name);
}

export function buildRadar(snapshot: Snapshot): {
  board: BoardRow[];
  payload: RadarPayload;
  bootstrap: Record<string, BootstrapBand>;
} {
  const engine = loadIsomorphicEngine();
  const uni = engine.classifyUniverse758(snapshot);
  const standalonePeers = uni.cohorts.live_token_priced.filter((p) => !isExcludedPeer(p));
  const candidates = [...uni.cohorts.watchlist_floor, ...uni.cohorts.early_below_floor];

  // Deterministic 240-draw peer bootstrap for 90% valuation & rank intervals
  const DRAWS = 240;
  const rng = mulberry32(0x544f4b45);
  const valSamples: number[][] = Array.from({ length: candidates.length }, () => []);
  const rankSamples: number[][] = Array.from({ length: candidates.length }, () => []);

  for (let d = 0; d < DRAWS; d++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < standalonePeers.length; i++) {
      sample.push(standalonePeers[Math.floor(rng() * standalonePeers.length)]!);
    }
    const fitDraw = engine.fitHuberSizeCurve(sample, snapshot.as_of, snapshot.floor_usd, 646);
    const scored = candidates.map((p, idx) => {
      const v = engine.scoreProtocolValue(p, snapshot.as_of, fitDraw).implied_usd;
      valSamples[idx]!.push(v);
      return { idx, v, slug: p.slug };
    });
    scored.sort((a, b) => b.v - a.v || a.slug.localeCompare(b.slug));
    scored.forEach((item, rIdx) => {
      rankSamples[item.idx]!.push(rIdx + 1);
    });
  }

  const bootstrap: Record<string, BootstrapBand> = {};
  candidates.forEach((p, idx) => {
    const p10 = Math.max(1, Math.round(quantile(valSamples[idx]!, 0.1)));
    const p90 = Math.max(p10, Math.round(quantile(valSamples[idx]!, 0.9)));
    const r10 = Math.max(1, Math.round(quantile(rankSamples[idx]!, 0.1)));
    const r90 = Math.max(r10, Math.round(quantile(rankSamples[idx]!, 0.9)));
    bootstrap[p.slug] = { p10, p90, r10, r90 };
  });

  const payload = engine.compileLaunchRadar(snapshot, bootstrap);
  delete payload._fit;
  return { board: payload.rows, payload, bootstrap };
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
  if (board.length < 100 || board.length > 4000) return `board row count ${board.length} outside 100..4000`;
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
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm_steps`;
    for (const st of r.farm_steps) {
      const len = st.trim().length;
      if (len < 20 || len > 600) return `${r.slug} farm step trimmed length ${len} outside 20..600`;
    }
  }
  if (board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return 'identical implied_value_usd across rows';
  for (const w of snapshot.watchlist) {
    if (!seen.has(w)) return `missing watchlist slug ${w}`;
  }
  return null;
}

export function serializeSnapshotBundle(snapshot: Snapshot, bootstrap: Record<string, BootstrapBand>): string {
  return `window.SNAPSHOT_BUNDLE = ${JSON.stringify({ snapshot, bootstrap })};\n`;
}
