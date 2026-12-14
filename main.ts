// Launch Ledger — token-radar-01 entrypoint (Node 22 stdlib only, deterministic, zero network).
// Reads /input/snapshot.json, reconciles all 758 protocols, calibrates Huber IRLS valuation +
// Cure-Mixture Bayes survival launch odds, writes /output/board.json and /output/data.js,
// copies dashboard/ and screenshots/, and builds /output/dossier.json via vendor/makefun-board.ts.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRadar, parseSnapshot, serializeSnapshotBundle, validateBoardGate } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };

function cliArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${flag}`);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${flag}=`));
  return eq ? eq.slice(flag.length + 3) : fallback;
}

function copyFlatDir(srcDir: string, dstDir: string): string[] {
  if (!existsSync(srcDir)) return [];
  mkdirSync(dstDir, { recursive: true });
  const names = readdirSync(srcDir)
    .filter((n) => !n.startsWith('.'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const out: string[] = [];
  for (const name of names) {
    const full = join(srcDir, name);
    if (!statSync(full).isFile()) continue;
    copyFileSync(full, join(dstDir, name));
    out.push(name);
  }
  return out;
}

function assertOfflineDashboard(dashDir: string): number {
  if (!existsSync(dashDir)) return 0;
  let totalBytes = 0;
  for (const name of readdirSync(dashDir)) {
    if (name.startsWith('.')) continue;
    const p = join(dashDir, name);
    const st = statSync(p);
    if (!st.isFile()) continue;
    totalBytes += st.size;
    const txt = readFileSync(p, 'utf8');
    if (/https?:\/\//i.test(txt)) {
      throw new Error(`dashboard/${name} contains an http(s):// URL, violating strict offline rule`);
    }
  }
  if (totalBytes > 62_500) {
    throw new Error(`dashboard/ source bytes (${totalBytes}) too close to 65,536 dossier text cap`);
  }
  return totalBytes;
}

const inputSpec = cliArg('input', '/input');
const inputPath = inputSpec.endsWith('.json') ? inputSpec : join(inputSpec, 'snapshot.json');
if (!existsSync(inputPath)) {
  process.stderr.write(`launch-ledger: snapshot not found at ${inputPath}\n`);
  process.exit(2);
}

const outDir = cliArg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const skipDossier = process.argv.includes('--skip-dossier');

const snapshot = parseSnapshot(readFileSync(inputPath, 'utf8'));
const { board, payload, bootstrap } = buildRadar(snapshot);

const gateErr = validateBoardGate(board, snapshot);
if (gateErr !== null) {
  process.stderr.write(`launch-ledger: gate check failed: ${gateErr}\n`);
  process.exit(1);
}

const sumCheck =
  payload.accounting.watchlist_floor +
  payload.accounting.early_below_floor +
  payload.accounting.parent_linked_above_floor +
  payload.accounting.live_token_priced +
  payload.accounting.live_token_unpriced +
  payload.accounting.never_ranked_total;
if (sumCheck !== snapshot.protocols.length) {
  process.stderr.write(`launch-ledger: accounting mismatch ${sumCheck} vs ${snapshot.protocols.length}\n`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, 'board.json'),
  `${JSON.stringify({
    as_of: payload.as_of,
    model_version: payload.model.version,
    accounting: payload.accounting,
    validation: {
      loo_core_median_miss: payload.validation.loo_core_median_miss,
      wf_core_median_miss: payload.validation.wf_core_median_miss,
      odds_loo_brier: payload.validation.odds_loo_brier,
      odds_loo_auc: payload.validation.odds_loo_auc,
    },
    rows: board,
  })}\n`,
);
writeFileSync(join(outDir, 'data.js'), serializeSnapshotBundle(snapshot, bootstrap));

const dashFiles = copyFlatDir(join(ROOT, 'dashboard'), join(outDir, 'dashboard'));
const dashSourceBytes = assertOfflineDashboard(join(outDir, 'dashboard'));
const shotFiles = copyFlatDir(join(ROOT, 'screenshots'), join(outDir, 'screenshots'));

if (!skipDossier) {
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    process.stderr.write(`launch-ledger: expected 3..4 screenshots in screenshots/, found ${shotFiles.length}\n`);
    process.exit(1);
  }
  const dossierBytes = buildDossier(outDir, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: DASHBOARD_CAPS,
  });
  const parsedDossier = JSON.parse(Buffer.from(dossierBytes).toString('utf8')) as { text: string };
  if (parsedDossier.text.includes('[Cut at ') || parsedDossier.text.includes('lines not shown.]')) {
    process.stderr.write('launch-ledger: dossier.json truncated dashboard source past 65,536 bytes\n');
    process.exit(1);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
  process.stdout.write(
    `launch-ledger: ${payload.accounting.total_protocols} protocols reconciled, ${board.length} ranked (${payload.accounting.watchlist_floor} watchlist + ${payload.accounting.early_below_floor} early), LOO core x${payload.validation.loo_core_median_miss} / WF core x${payload.validation.wf_core_median_miss}, odds Brier ${payload.validation.odds_loo_brier} / AUC ${payload.validation.odds_loo_auc}, dash=${dashFiles.length} files (${dashSourceBytes}B), shots=${shotFiles.length}, dossier=${dossierBytes.length}B\n`,
  );
} else {
  const prime = board.filter((r) => r.economics.verdict === 'PRIME_ALPHA').length;
  const carry = board.filter((r) => r.economics.verdict === 'CARRY_VIABLE').length;
  process.stdout.write(
    `launch-ledger (pre-screenshot): ${payload.accounting.total_protocols} reconciled, ${board.length} ranked, dash=${dashSourceBytes}B, verdicts=[PRIME:${prime}, CARRY:${carry}, THIN:${board.length - prime - carry}], LOO core x${payload.validation.loo_core_median_miss} (full x${payload.validation.loo_full_median_miss}), WF core x${payload.validation.wf_core_median_miss} (full x${payload.validation.wf_full_median_miss}), odds Brier ${payload.validation.odds_loo_brier} / AUC ${payload.validation.odds_loo_auc}\n`,
  );
}
