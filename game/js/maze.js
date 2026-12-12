// maze.js — seeded maze generation for Lantern Maze.
// A perfect maze is carved with a recursive backtracker, then the exit,
// locked doors, keys, oil flasks and spike traps are placed on it.
// Everything here is deterministic for a given seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

const DX = { [EAST]: 1, [WEST]: -1, [NORTH]: 0, [SOUTH]: 0 };
const DY = { [NORTH]: -1, [SOUTH]: 1, [EAST]: 0, [WEST]: 0 };
const OPPOSITE = { [NORTH]: SOUTH, [SOUTH]: NORTH, [EAST]: WEST, [WEST]: EAST };

export function edgeKey(x1, y1, x2, y2) {
  if (x1 < x2 || (x1 === x2 && y1 < y2)) return x1 + "," + y1 + "|" + x2 + "," + y2;
  return x2 + "," + y2 + "|" + x1 + "," + y1;
}

// Carve a perfect maze: every cell starts walled, the backtracker knocks
// walls down until every cell is reachable by exactly one route.
export function generateMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const x = top[0];
    const y = top[1];
    const options = [];
    for (const dir of [NORTH, EAST, SOUTH, WEST]) {
      const nx = x + DX[dir];
      const ny = y + DY[dir];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (seen[ny * cols + nx]) continue;
      options.push(dir);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    walls[y * cols + x] &= ~dir;
    walls[ny * cols + nx] &= ~OPPOSITE[dir];
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  return { cols, rows, walls };
}

export function hasWall(maze, x, y, dir) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return (maze.walls[y * maze.cols + x] & dir) !== 0;
}

// Breadth-first distances from (sx, sy). Door edges count as blocked
// unless the caller passes them in openEdges.
export function bfsDistances(maze, sx, sy, blockedEdges) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  while (queue.length > 0) {
    const cur = queue.shift();
    const cx = cur[0];
    const cy = cur[1];
    for (const dir of [NORTH, EAST, SOUTH, WEST]) {
      if (hasWall(maze, cx, cy, dir)) continue;
      const nx = cx + DX[dir];
      const ny = cy + DY[dir];
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cx, cy, nx, ny))) continue;
      dist[ny * maze.cols + nx] = dist[cy * maze.cols + cx] + 1;
      parent[ny * maze.cols + nx] = cy * maze.cols + cx;
      queue.push([nx, ny]);
    }
  }
  return { dist, parent };
}

export function pathFromParent(parent, cols, fromX, fromY, toX, toY) {
  const path = [];
  let cur = toY * cols + toX;
  const start = fromY * cols + fromX;
  while (cur !== -1 && cur !== start) {
    path.push([cur % cols, Math.floor(cur / cols)]);
    cur = parent[cur];
  }
  path.push([fromX, fromY]);
  path.reverse();
  return path;
}

function deadEnds(maze, dist, exclude) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y * maze.cols + x] < 0) continue;
      const key = x + "," + y;
      if (exclude.has(key)) continue;
      let openings = 0;
      for (const dir of [NORTH, EAST, SOUTH, WEST]) {
        if (!hasWall(maze, x, y, dir)) openings++;
      }
      if (openings === 1) out.push([x, y]);
    }
  }
  return out;
}

// Place the exit, locked doors, keys, oil and traps for one level.
// Doors sit on the solution path; each key sits in a dead end reachable
// without crossing a door, so the level is always solvable.
export function furnishMaze(maze, cfg, rng) {
  const start = { x: 0, y: 0 };
  const full = bfsDistances(maze, start.x, start.y, null);
  let best = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = full.dist[y * maze.cols + x];
      if (d > best) best = d;
    }
  }
  // Among the cells nearly as far by path as the farthest, take the one
  // farthest as the crow flies: the gate should look far away, not sit
  // next to the entrance while the corridor winds around to reach it.
  let exit = start;
  let bestEuclid = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = full.dist[y * maze.cols + x];
      if (d < best - 5) continue;
      const euclid = Math.hypot(x - start.x, y - start.y);
      if (euclid > bestEuclid) {
        bestEuclid = euclid;
        exit = { x, y };
      }
    }
  }
  const solution = pathFromParent(full.parent, maze.cols, start.x, start.y, exit.x, exit.y);
  const doors = new Set();
  const doorEdges = [];
  // Doors guard the last stretch of the solution path.
  const doorCount = Math.min(cfg.doors, Math.floor(solution.length / 5));
  for (let i = 0; i < doorCount; i++) {
    const at = solution.length - 2 - i * 3;
    if (at < 2) break;
    const a = solution[at];
    const b = solution[at + 1];
    const key = edgeKey(a[0], a[1], b[0], b[1]);
    if (doors.has(key)) continue;
    doors.add(key);
    doorEdges.push(key);
  }
  const blocked = new Set(doors);
  const reach = bfsDistances(maze, start.x, start.y, blocked);
  const exclude = new Set(["0,0", exit.x + "," + exit.y]);
  const ends = deadEnds(maze, reach.dist, exclude);
  // Shuffle dead ends deterministically and deal out items.
  for (let i = ends.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ends[i];
    ends[i] = ends[j];
    ends[j] = tmp;
  }
  const keys = [];
  for (let i = 0; i < doorCount && i < ends.length; i++) {
    keys.push({ x: ends[i][0], y: ends[i][1] });
  }
  const oils = [];
  for (let i = doorCount; i < doorCount + cfg.oils && i < ends.length; i++) {
    oils.push({ x: ends[i][0], y: ends[i][1] });
  }
  const traps = [];
  for (let i = doorCount + cfg.oils; i < doorCount + cfg.oils + cfg.traps && i < ends.length; i++) {
    traps.push({ x: ends[i][0], y: ends[i][1] });
  }
  return { start, exit, solution, doors, keys, oils, traps, solutionLength: solution.length };
}
