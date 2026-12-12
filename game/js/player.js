// player.js — the lantern-bearer: grid movement, smooth stepping,
// click-to-move pathing, and what happens on doors, keys, oil and traps.

import { NORTH, EAST, SOUTH, WEST, hasWall, edgeKey, bfsDistances, pathFromParent } from "./maze.js";

const DIRS = { up: NORTH, right: EAST, down: SOUTH, left: WEST };
const STEP_MS = 150;

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.px = x; // smooth pixel position in cell units
    this.py = y;
    this.fromX = x;
    this.fromY = y;
    this.toX = x;
    this.toY = y;
    this.moving = false;
    this.moveT = 0;
    this.keys = 0;
    this.facing = SOUTH;
    this.autoPath = null; // queued cells for click-to-move
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.fromX = x;
    this.fromY = y;
    this.toX = x;
    this.toY = y;
    this.moving = false;
    this.moveT = 0;
    this.keys = 0;
    this.facing = SOUTH;
    this.autoPath = null;
  }

  // Begin one step if the edge is open. Returns "blocked" | "door" | "opened" | "ok".
  tryStep(state, dir) {
    if (this.moving) return "blocked";
    if (hasWall(state.maze, this.x, this.y, dir)) return "blocked";
    const dx = dir === EAST ? 1 : dir === WEST ? -1 : 0;
    const dy = dir === SOUTH ? 1 : dir === NORTH ? -1 : 0;
    const nx = this.x + dx;
    const ny = this.y + dy;
    const key = edgeKey(this.x, this.y, nx, ny);
    if (state.doors.has(key) && !state.openedDoors.has(key)) {
      if (this.keys > 0) {
        this.keys--;
        state.openedDoors.add(key);
        state.events.push({ type: "door", x: nx, y: ny });
        return "opened"; // the key turned; step again to walk through
      }
      state.events.push({ type: "locked", x: nx, y: ny });
      return "door";
    }
    this.fromX = this.x;
    this.fromY = this.y;
    this.toX = nx;
    this.toY = ny;
    this.x = nx;
    this.y = ny;
    this.facing = dir;
    this.moving = true;
    this.moveT = 0;
    return "ok";
  }

  // Advance the smooth step. Returns true when a step just landed.
  update(dt) {
    if (!this.moving) return false;
    this.moveT += dt;
    const t = Math.min(1, this.moveT / STEP_MS);
    const eased = t * t * (3 - 2 * t);
    this.px = this.fromX + (this.toX - this.fromX) * eased;
    this.py = this.fromY + (this.toY - this.fromY) * eased;
    if (t >= 1) {
      this.moving = false;
      this.px = this.toX;
      this.py = this.toY;
      return true;
    }
    return false;
  }

  // Click a cell: walk the shortest open route there, one step at a time.
  clickTo(state, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= state.maze.cols || ty >= state.maze.rows) return;
    if (tx === this.x && ty === this.y) return;
    const blocked = new Set();
    for (const key of state.doors) {
      if (!state.openedDoors.has(key)) blocked.add(key);
    }
    const found = bfsDistances(state.maze, this.x, this.y, blocked);
    if (found.dist[ty * state.maze.cols + tx] < 0) {
      state.events.push({ type: "nopath", x: tx, y: ty });
      return;
    }
    const path = pathFromParent(found.parent, state.maze.cols, this.x, this.y, tx, ty);
    path.shift(); // drop the cell we stand on
    this.autoPath = path;
  }

  // Follow the queued click path when idle. Returns the direction stepped, or null.
  followPath(state) {
    if (!this.autoPath || this.autoPath.length === 0 || this.moving) return null;
    const next = this.autoPath[0];
    const dx = next[0] - this.x;
    const dy = next[1] - this.y;
    let dir = null;
    if (dx === 1) dir = EAST;
    else if (dx === -1) dir = WEST;
    else if (dy === 1) dir = SOUTH;
    else if (dy === -1) dir = NORTH;
    else {
      this.autoPath = null;
      return null;
    }
    const result = this.tryStep(state, dir);
    if (result === "ok") {
      this.autoPath.shift();
      return dir;
    }
    if (result === "opened") {
      // The door just swung open; the path is still good, step through next.
      return dir;
    }
    this.autoPath = null;
    return null;
  }

  static dirFromKey(key) {
    if (key === "ArrowUp" || key === "w" || key === "W") return NORTH;
    if (key === "ArrowRight" || key === "d" || key === "D") return EAST;
    if (key === "ArrowDown" || key === "s" || key === "S") return SOUTH;
    if (key === "ArrowLeft" || key === "a" || key === "A") return WEST;
    return null;
  }
}

export { DIRS };
