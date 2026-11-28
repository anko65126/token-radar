// Token Launch Radar — the entry's program (Node 22, standard library only).
//
// Reads the sealed snapshot (at /input/snapshot.json in the grader's container, or wherever
// --input points), splits the protocol universe into live tokens, products of tokens and
// launch candidates, scores the candidates with the peer-multiple model in lib/model.ts, and
// writes the hand-in to the output directory:
//
//   board.json    the ranked board: every candidate, its implied value and its farm plan
//   data.js       the dashboard's dataset, generated from the same rows as board.json
//   dashboard/    this repository's static page, copied across
//   screenshots/  this repository's renders of the page, copied across
//   dossier.json  the judge's summary, written by vendor/makefun-board.ts from the above
//
// The program is deterministic: the same snapshot always produces the same bytes, because
// nothing in it reads a clock, a random source or the network.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildBoard, dashboardData, dataScript } from './lib/board.ts';
import { classify, peerMultiples } from './lib/model.ts';
import { parseSnapshot } from './lib/snapshot.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = dirname(fileURLToPath(import.meta.url));

/** The gate's caps, restated so the program can hold its own output to them. */
const TEXT_MAX_BYTES = 65_536;
const BOARD_MAX_BYTES = 8_388_608;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** A `--name value` or `--name=value` argument, else the fallback. */
function argValue(name: string, fallback: string): string {
  const args = process.argv.slice(2);
  const at = args.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < args.length) return args[at + 1]!;
  const glued = args.find((a) => a.startsWith(`--${name}=`));
  return glued === undefined ? fallback : glued.slice(name.length + 3);
}

function fail(message: string): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(1);
}

const inputArg = argValue('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  fail(`no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input`);
}
const outDir = argValue('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const universe = classify(snapshot);
const multiples = peerMultiples(universe.live);
const board = buildBoard(snapshot, universe, multiples);

const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`);

const boardJson = `${JSON.stringify({ rows: board })}\n`;
if (Buffer.byteLength(boardJson, 'utf8') > BOARD_MAX_BYTES) {
  fail(`board.json would be ${Buffer.byteLength(boardJson, 'utf8')} bytes, past the gate's ${BOARD_MAX_BYTES}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), boardJson);
writeFileSync(join(outDir, 'data.js'), dataScript(dashboardData(snapshot, universe, multiples, board)));

/** Copy a directory tree of regular files, skipping dot-names the gate does not read. */
function copyTree(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) {
      copied.push(...copyTree(src, dst));
    } else if (statSync(src).isFile()) {
      mkdirSync(to, { recursive: true });
      copyFileSync(src, dst);
      copied.push(name);
    }
  }
  return copied;
}

const pageFiles = copyTree(join(here, 'dashboard'), join(outDir, 'dashboard'));
if (!pageFiles.includes('index.html')) fail('dashboard/ holds no index.html to hand in');

const shots = copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3 || shots.length > SCREENSHOT_CAPS.max) {
  fail(`screenshots/ holds ${shots.length} images: hand in 3 or 4 — the board, a detail view and a filtered view`);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
}

// Written last, from the finished output, so the dossier is byte for byte what the scorer
// rebuilds from the same directory.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: DASHBOARD_CAPS }),
);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols — ${universe.live.length} live, ${universe.aside.length} set aside, ${board.length} ranked (watchlist ${board.filter((r) => r.watchlist).length}/${snapshot.watchlist.length})\n` +
    `token radar: wrote board.json, data.js, dashboard/ (${pageFiles.length} files), screenshots/ (${shots.length} images) and dossier.json to ${outDir}\n`,
);
