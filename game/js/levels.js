// levels.js — the three floors of Lantern Maze.
// Each floor is bigger, darker and better guarded than the last.

export const LEVELS = [
  {
    name: "Floor 1 · Cellar",
    cols: 15,
    rows: 11,
    doors: 1,
    oils: 2,
    traps: 2,
    lanternRadius: 3,
    oilDrainPerStep: 0.4,
    blurb: "Learn the dark. One locked door, one key.",
  },
  {
    name: "Floor 2 · Gallery",
    cols: 21,
    rows: 15,
    doors: 2,
    oils: 3,
    traps: 4,
    lanternRadius: 3,
    oilDrainPerStep: 0.5,
    blurb: "Two locked doors. The oil burns faster here.",
  },
  {
    name: "Floor 3 · Deep Vault",
    cols: 27,
    rows: 19,
    doors: 3,
    oils: 3,
    traps: 6,
    lanternRadius: 2,
    oilDrainPerStep: 0.6,
    blurb: "Three locks, six spike floors, a short lantern.",
  },
];

export function getLevel(index) {
  return LEVELS[Math.min(index, LEVELS.length - 1)];
}

export function levelCount() {
  return LEVELS.length;
}
