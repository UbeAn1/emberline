// EMBERLINE — make.fun entry.
//
// The game is this folder's game/ directory: plain static files (index.html + ES modules, no
// libraries, no network) that run offline in a desktop browser. This program hands the entry in:
// it copies game/ and screenshots/ beside this file into the output directory and writes
// dossier.json, the judge's summary, with the vendored make.fun library.
//
//   node serve.ts                                  play locally on http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Node 22, standard library only. Two runs into empty output directories must produce the same
// dossier bytes: nothing here reads the clock, a random source, or a file outside this entry.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_IMAGES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps. text_max_bytes keeps the dossier small; the rest refuse an entry the
// scorer would refuse, so a bad screenshot or an oversized game/ fails here, with a clear
// reason, instead of after submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listFiles(dir: string): string[] {
  const names: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) names.push(...listFiles(path));
    else names.push(path);
  }
  return names;
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Check the source tree before copying, so a missing game or screenshot is named plainly.
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) fail(`game/index.html is missing under ${gameDir}`);
if (!existsSync(shotsDir)) fail(`screenshots/ is missing under ${shotsDir}`);
const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
if (shotNames.length < 3 || shotNames.length > DOSSIER_MAX_IMAGES) {
  fail(`screenshots/ must hold 3 or 4 images (found ${shotNames.length})`);
}
for (const name of shotNames) {
  const size = statSync(join(shotsDir, name)).size;
  if (size > 262144) fail(`screenshots/${name} is ${size} bytes (max 262144)`);
}

// A stale output tree would leak old files into the dossier and break reproducibility.
mkdirSync(out, { recursive: true });
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

let dossier: Uint8Array;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  if (err instanceof DossierError) fail(`buildDossier refused this entry: ${err.message}`);
  throw err;
}
writeFileSync(join(out, 'dossier.json'), dossier);

const gameFiles = listFiles(join(out, 'game'));
const gameBytes = gameFiles.reduce((sum, path) => sum + statSync(path).size, 0);
const dag = createHash('sha256').update(dossier).digest('hex');
console.log(`EMBERLINE written to ${out}`);
console.log(`  game/        ${gameFiles.length} files, ${gameBytes} bytes`);
console.log(`  screenshots/ ${shotNames.length} images (cover: ${shotNames.slice().sort()[0]})`);
console.log(`  dossier.json ${dossier.length} bytes, sha256 ${dag}`);
