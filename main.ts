// Lantern & Granite — entry program (Node 22, standard library only).
//
// The game is the game/ folder beside this file: plain static files a
// desktop browser plays offline (index.html plus ES modules, canvas art,
// procedural WebAudio, no library and no network request). This program
// hands the entry in: it copies game/ to the output directory, materialises
// the screenshots, and writes dossier.json with buildDossier from the
// vendored make.fun library.
//
// Screenshots live in the repository as text: each screenshots/<name>.jpg
// has a single-line base64 twin, screenshots/<name>.jpg.b64, and the .b64
// is what gets decoded into the output so the repository stays text-only
// while the handed-in screenshots are the exact JPEG bytes.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally with `node serve.ts`, then open the printed address.

import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean slate so two runs produce byte-identical output even
// when the output directory already holds an older build.
mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// Decode the base64 screenshot twins in name order; the first by name is
// the cover. A .jpg without a twin is copied as-is, so the folder also
// works if someone drops plain JPEGs in.
const shotsIn = join(here, 'screenshots');
const shotsOut = join(out, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
const shotNames = existsSync(shotsIn)
  ? readdirSync(shotsIn).filter((name) => !name.startsWith('.')).sort()
  : [];
const materialised = new Set<string>();
for (const name of shotNames) {
  if (name.endsWith('.jpg.b64') || name.endsWith('.png.b64')) {
    const imageName = name.slice(0, -'.b64'.length);
    const encoded = readFileSync(join(shotsIn, name), 'utf8').replace(/\s+/g, '');
    writeFileSync(join(shotsOut, imageName), Buffer.from(encoded, 'base64'));
    materialised.add(imageName);
  }
}
for (const name of shotNames) {
  if (/\.(jpg|jpeg|png)$/i.test(name) && !materialised.has(name)) {
    cpSync(join(shotsIn, name), join(shotsOut, name));
    materialised.add(name);
  }
}

// The scorer's caps, mirrored so a local run refuses exactly what the
// grader would refuse: at most 4 screenshots of 256 KiB, a game tree of at
// most 993 entries and 48 MiB, and the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = [...materialised].sort();
  console.log(
    `Lantern & Granite handed in: game/, ${shots.length} screenshots `
    + `(${shots.join(', ')}), dossier.json (${dossier.length} bytes) -> ${out}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from you, so a local run is where a
  // refusal is read: name the rule, and point at the usual suspects.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(
    'Check: 3-4 screenshots of at most 256 KiB in screenshots/, '
    + 'game/index.html present, and no symlinks under game/.',
  );
  process.exitCode = 1;
}
