// MONSOON GP — main.ts (entry program for best-racing-game-20261202-2000).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library (vendor/makefun-game.ts, used as shipped in the kit).
//
// Differences from the starter's main.ts (this file is authored, not copied):
//   * it verifies the entry before building the dossier — the game must
//     exist, the four screenshots must exist and be within the caps, the
//     LICENSE must start with an SPDX MIT line, and game/src/main.js must
//     differ from the starter kit's main.js (a starter-identical entry is
//     refused by the site's checks);
//   * it prints a build manifest (file counts, bytes, screenshot sizes)
//     so a human can see what is being handed in;
//   * the refusal report lists EVERY refusal, not just the first, with the
//     file and the cap it breaks.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const KIT = process.env.MAKEFUN_KIT_DIR ?? '';

// ---- Pre-flight checks (entry-specific, before the dossier is built) ------

function fail(msg) {
  console.error('MONSOON GP pre-flight: ' + msg);
  process.exitCode = 1;
}

function checkEntry() {
  let ok = true;
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) { fail('game/index.html is missing'); ok = false; }
  if (!existsSync(join(gameDir, 'src', 'main.js'))) { fail('game/src/main.js is missing'); ok = false; }
  if (!existsSync(join(gameDir, 'fonts', 'DejaVuSans.ttf'))) { fail('bundled font game/fonts/DejaVuSans.ttf is missing'); ok = false; }
  if (!existsSync(join(gameDir, 'fonts', 'DejaVuSans-Bold.ttf'))) { fail('bundled font game/fonts/DejaVuSans-Bold.ttf is missing'); ok = false; }

  // LICENSE must start with an SPDX MIT line (site check: license_osi).
  const licensePath = join(here, 'LICENSE');
  if (!existsSync(licensePath)) { fail('LICENSE is missing'); ok = false; }
  else {
    const first = readFileSync(licensePath, 'utf8').split('\n')[0].trim();
    if (first !== 'SPDX-License-Identifier: MIT') {
      fail('LICENSE first line must be "SPDX-License-Identifier: MIT", got: ' + JSON.stringify(first));
      ok = false;
    }
  }

  // Screenshots: exactly the four staged shots, each within the caps.
  const expected = ['1-staging.jpg', '2-pit.jpg', '3-standings.jpg', '4-storm.jpg'];
  for (const name of expected) {
    const p = join(shotsDir, name);
    if (!existsSync(p)) { fail('screenshots/' + name + ' is missing'); ok = false; continue; }
    const size = statSync(p).size;
    if (size > 262144) { fail('screenshots/' + name + ' is ' + size + ' bytes, over the 256 KiB cap'); ok = false; }
  }
  if (existsSync(shotsDir)) {
    const extra = readdirSync(shotsDir).filter((f) => !expected.includes(f) && !f.startsWith('.'));
    if (extra.length) { fail('unexpected files in screenshots/: ' + extra.join(', ')); ok = false; }
  }

  // main.js must differ from the starter kit's main.js.
  if (KIT) {
    const starterMain = join(KIT, 'starter', 'game', 'src', 'main.js');
    if (existsSync(starterMain)) {
      const a = readFileSync(join(gameDir, 'src', 'main.js'));
      const b = readFileSync(starterMain);
      if (a.equals(b)) { fail('game/src/main.js is byte-identical to the starter kit'); ok = false; }
    }
  }
  return ok;
}

function manifest(dir) {
  // Count files + bytes under game/ for the build log.
  let files = 0;
  let bytes = 0;
  let lines = 0;
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else {
        files++;
        bytes += statSync(p).size;
        if (/\.(js|html|css|json)$/.test(entry.name)) {
          lines += readFileSync(p, 'utf8').split('\n').length;
        }
      }
    }
  };
  walk(dir);
  return { files, bytes, lines };
}

if (!checkEntry()) {
  console.error('MONSOON GP pre-flight FAILED — fix the items above and re-run.');
  process.exit(1);
}

// ---- Copy game + screenshots into /output ----------------------------------

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// ---- Dossier (the scorer's own caps) ----------------------------------------

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const m = manifest(join(here, 'game'));
console.log('MONSOON GP — handing in: ' + m.files + ' game files, ' + m.bytes + ' bytes, ' + m.lines + ' source lines');
for (const name of ['1-staging.jpg', '2-pit.jpg', '3-standings.jpg', '4-storm.jpg']) {
  const p = join(here, 'screenshots', name);
  console.log('  screenshot ' + name + ': ' + statSync(p).size + ' bytes');
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('MONSOON GP — dossier.json written to ' + join(out, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output
  // from you, so a local run (above) is where you read this before submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: every refusal, not just the first --------------------

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each,
 * where buildDossier itself stops at the first: a cap (`dossier cap:`) with
 * the path over it and what was measured, a count or bytes, or another rule
 * a file breaks (`dossier:`). `root` is the directory the kit hands in,
 * game or app. It reads only directory listings and each screenshot's
 * first 8 bytes.
 */
function refusalReport(root, sub, caps, firstErr) {
  const lines = ['dossier refusals for ' + join(root, sub) + ':'];
  lines.push('  first: ' + String(firstErr && firstErr.message ? firstErr.message : firstErr));
  try {
    const gameRoot = join(root, sub);
    const shotsRoot = join(root, 'screenshots');
    if (existsSync(shotsRoot)) {
      for (const f of readdirSync(shotsRoot)) {
        const p = join(shotsRoot, f);
        const size = statSync(p).size;
        if (size > caps.screenshots.max_bytes) {
          lines.push('  dossier cap: screenshots/' + f + ' is ' + size + ' bytes, over ' + caps.screenshots.max_bytes);
        }
      }
    }
    let count = 0;
    let bytes = 0;
    const walk = (d) => {
      for (const entry of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, entry.name);
        if (entry.isDirectory()) walk(p);
        else {
          count++;
          bytes += statSync(p).size;
          if (p.length > caps.game_path_max_bytes) {
            lines.push('  dossier cap: path over ' + caps.game_path_max_bytes + ' bytes: ' + p);
          }
        }
      }
    };
    if (existsSync(gameRoot)) walk(gameRoot);
    if (count > caps.game_max_files) lines.push('  dossier cap: game/ has ' + count + ' files, over ' + caps.game_max_files);
    if (bytes > caps.game_max_bytes) lines.push('  dossier cap: game/ is ' + bytes + ' bytes, over ' + caps.game_max_bytes);
    const dossierPath = join(root, 'dossier.json');
    if (existsSync(dossierPath) && statSync(dossierPath).size > DOSSIER_MAX_BYTES) {
      lines.push('  dossier cap: dossier.json over ' + DOSSIER_MAX_BYTES + ' bytes');
    }
    if (DOSSIER_MAX_IMAGES && existsSync(shotsRoot)) {
      const n = readdirSync(shotsRoot).filter((f) => !f.startsWith('.')).length;
      if (n > DOSSIER_MAX_IMAGES) lines.push('  dossier cap: ' + n + ' screenshots, over ' + DOSSIER_MAX_IMAGES);
    }
    void GAME_PATH_MAX_BYTES;
  } catch (e) {
    lines.push('  (refusal scan itself failed: ' + String(e) + ')');
  }
  return lines.join('\n');
}
