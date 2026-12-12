// main.ts — Lantern Maze entrypoint.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only; deterministic: same bytes every run.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function wipe(dir: string): void {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

function copyTree(name: string): void {
  const src = join(repoRoot, name);
  const dst = join(outDir, name);
  if (!existsSync(src)) throw new Error("missing in repo: " + name);
  cpSync(src, dst, { recursive: true });
}

function countEntries(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += 1;
    if (entry.isDirectory()) n += countEntries(join(dir, entry.name));
  }
  return n;
}

function main(): void {
  wipe(outDir);
  copyTree("game");
  copyTree("screenshots");
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, "dossier.json"), dossier);
  const gameStat = statSync(join(outDir, "game"));
  void gameStat;
  const shots = readdirSync(join(outDir, "screenshots")).filter((f) => !f.startsWith("."));
  console.log(
    "lantern-maze: wrote " +
      countEntries(outDir) +
      " entries to " +
      outDir +
      " (" +
      shots.length +
      " screenshots, dossier " +
      dossier.length +
      " bytes)",
  );
}

main();
