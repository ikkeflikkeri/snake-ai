/** What the network sees: each candidate move on its own, scored by one shared network. */
import type { Board } from '../board';
import type { Direction, Game } from '../game';
import { activate, type Shape } from './network';

const CLOCKWISE: readonly Direction[] = ['up', 'right', 'down', 'left'];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

export const FEATURES = ['dead','room','closer','eats','tail','touch','straight'] as const;
export const SHAPE: Shape = { inputs: FEATURES.length, hidden: 8, outputs: 1 };

let cells = 0;
let blocked = new Int32Array(0); // stamp: part of the snake now
let blockStamp = 0;
const regionCount = [0, 0, 0];
const regionTail = [0, 0, 0];
function prepare(board: Board): void {
  const size = board.columns * board.rows;
  if (size === cells) return;
  cells = size;
  blocked = new Int32Array(size);
}

const inputs = new Float64Array(16);
const free = new Int32Array(64);
const regionBits = [new Int32Array(64), new Int32Array(64), new Int32Array(64)];

function popcount(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Spreads bits sideways through the free cells of one row. */
function spread(row: number, open: number): number {
  let up = row | (open & ((open + row) ^ open));
  let through = open;
  up |= through & (up >>> 1);
  through &= through >>> 1;
  up |= through & (up >>> 2);
  through &= through >>> 2;
  up |= through & (up >>> 4);
  through &= through >>> 4;
  up |= through & (up >>> 8);
  through &= through >>> 8;
  return up | (through & (up >>> 16));
}

/** Every free cell that can be reached from a free cell, for boards up to 30 columns wide. */
function flood(reach: Int32Array, x: number, y: number, rows: number): void {
  reach.fill(0, 0, rows);
  reach[y] = spread(1 << x, free[y]!);
  let changed = true;
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < rows; i++) {
        const row = pass === 0 ? i : rows - 1 - i;
        const from = (reach[row]! | (row > 0 ? reach[row - 1]! : 0) | (row < rows - 1 ? reach[row + 1]! : 0)) & free[row]!;
        if (from === reach[row]) continue;
        reach[row] = spread(from, free[row]!);
        changed = true;
      }
    }
  }
}

/** The direction the network wants to go in next. */
export function chooseTurn(weights: readonly number[], game: Game): Direction {
  const { board, snake, food } = game;
  const w = board.columns;
  const h = board.rows;
  prepare(board);
  const head = snake[0]!;
  const length = snake.length;
  // The tail will have moved by the time the head arrives.
  blockStamp++;
  const full = 2 ** w - 1;
  for (let y = 0; y < h; y++) free[y] = full;
  for (let i = 0; i < length - 1; i++) {
    const c = snake[i]!;
    blocked[c.y * w + c.x] = blockStamp;
    free[c.y] = free[c.y]! & ~(1 << c.x);
  }
  const tail = snake[length - 1]!;
  const fx = food ? food.x : head.x;
  const fy = food ? food.y : head.y;
  const foodIndex = fy * w + fx;
  const d = CLOCKWISE.indexOf(game.direction);
  const distanceNow = Math.abs(fx - head.x) + Math.abs(fy - head.y);

  let regions = 0;

  let bestMove = d;
  let bestValue = -Infinity;
  for (let turn = -1; turn <= 1; turn++) {
    const m = (d + turn + 4) % 4;
    const nx = head.x + DX[m]!;
    const ny = head.y + DY[m]!;
    const n = ny * w + nx;
    const dead = nx < 0 || ny < 0 || nx >= w || ny >= h || blocked[n] === blockStamp;

    // One flood from the next cell tells the room, the way to the food and the way to the tail.
    let count = 0;
    let tailReached = false;
    let neighbours = 0;
    if (!dead) {
      let r = 0;
      while (r < regions && !((regionBits[r]![ny]! >>> nx) & 1)) r++;
      if (r === regions) {
        flood(regionBits[r]!, nx, ny, h);
        let total = 0;
        for (let y = 0; y < h; y++) total += popcount(regionBits[r]![y]!);
        regionCount[r] = total;
        regionTail[r] = (regionBits[r]![tail.y]! >>> tail.x) & 1 ? 1 : 0;
        regions++;
      }
      count = regionCount[r]!;
      tailReached = regionTail[r] === 1;
    }
    if (!dead) {
      for (let k = 0; k < 4; k++) {
        const x = nx + DX[k]!;
        const y = ny + DY[k]!;
        if (x < 0 || y < 0 || x >= w || y >= h || blocked[y * w + x] === blockStamp) neighbours++;
      }
    }

    for (let f = 0; f < FEATURES.length; f++) {
      let v = 0;
      switch (FEATURES[f] as string) {
        case 'dead': v = +dead; break;
        case 'room': v = Math.min(1, count / length); break;
        case 'tail': v = +tailReached; break;
        case 'closer': v = dead ? 0 : Math.abs(fx - nx) + Math.abs(fy - ny) < distanceNow ? 1 : -1; break;
        case 'eats': v = +(!dead && n === foodIndex); break;
        case 'touch': v = neighbours / 3; break;
        case 'straight': v = +(turn === 0); break;
      }
      inputs[f] = v;
    }
    const value = activate(SHAPE, weights, inputs);
    if (value > bestValue) {
      bestValue = value;
      bestMove = m;
    }
  }
  return CLOCKWISE[bestMove]!;
}
