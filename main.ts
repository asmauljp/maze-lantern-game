// Lantern Maze entry builder: copies the playable game and its screenshots
// into the output directory, then writes dossier.json with the kit library.
// Deterministic: entries are copied in sorted order and nothing here reads
// the clock, the network, or unseeded randomness.

import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(fromDir: string, toDir: string): number {
  let files = 0;
  mkdirSync(toDir, { recursive: true });
  const names = readdirSync(fromDir).sort();
  for (const name of names) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    if (statSync(from).isDirectory()) {
      files += copyTree(from, to);
    } else {
      copyFileSync(from, to);
      files++;
    }
  }
  return files;
}

rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
const shotFiles = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(
  'lantern-maze: copied ' + gameFiles + ' game files and ' + shotFiles +
  ' screenshots; dossier.json is ' + dossier.length + ' bytes',
);
