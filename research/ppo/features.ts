import type { Board } from './board';
import type { Direction, Game } from './game';

const CLOCKWISE: readonly Direction[] = ['up', 'right', 'down', 'left'];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** dead, room, closer, eats, tail, touch, straight, length, then optional extras. */
export const EXTRA = Number((JSON.parse(process.env['C'] ?? '{}') as { feat?: number }).feat ?? 0);
export const N = 8 + (EXTRA === 1 ? 3 : EXTRA === 2 ? 4 : 0);
export interface Moves { readonly x: Float64Array; readonly turns: Direction[] }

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

const open = new Int32Array(64);
const todo = new Int32Array(64);
const part = new Int32Array(64);

/** The empty space a move leaves behind: how many pockets, dead ends and edges against the body. */
function shape(v: Float64Array, o: number, dead: boolean, nx: number, ny: number, w: number, h: number): void {
  if (dead) {
    v[o] = v[o + 1] = v[o + 2] = v[o + 3] = 0;
    return;
  }
  for (let y = 0; y < h; y++) open[y] = free[y]!;
  open[ny] = open[ny]! & ~(1 << nx);
  const full = 2 ** w - 1;
  let deadEnds = 0;
  let edges = 0;
  for (let y = 0; y < h; y++) {
    const c = open[y]!;
    const up = y > 0 ? open[y - 1]! : 0;
    const down = y < h - 1 ? open[y + 1]! : 0;
    const left = (c << 1) & full;
    const right = c >>> 1;
    // Cells with at least two open neighbours.
    const two = (up & down) | (left & right) | ((up | down) & (left | right));
    deadEnds += popcount(c & ~two);
    edges += popcount(c & ~up) + popcount(c & ~down) + popcount(c & ~left) + popcount(c & ~right);
    todo[y] = c;
  }
  let pockets = 0;
  for (let y = 0; y < h && pockets < 6; y++) {
    while (todo[y] && pockets < 6) {
      const row = todo[y]!;
      // Flood from the lowest cell not yet counted.
      flood(part, 31 - Math.clz32(row & -row), y, h);
      for (let i = y; i < h; i++) todo[i] = todo[i]! & ~part[i]!;
      pockets++;
    }
  }
  v[o] = pockets / 3;
  v[o + 1] = Math.min(deadEnds, 10) / 4;
  v[o + 2] = edges / (4 * (w + h));
  v[o + 3] = pockets === 1 ? 1 : 0;
}

/** What the network is told about each of the three moves. */
export function observe(game: Game): Moves {
  const out: Moves = { x: new Float64Array(3 * N), turns: [] };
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

    const o = (turn + 1) * N;
    out.turns.push(CLOCKWISE[m]!);
    const v = out.x;
    v[o] = +dead;
    v[o + 1] = Math.min(1, count / length);
    v[o + 2] = dead ? 0 : Math.abs(fx - nx) + Math.abs(fy - ny) < distanceNow ? 1 : -1;
    v[o + 3] = +(!dead && n === foodIndex);
    v[o + 4] = +tailReached;
    v[o + 5] = neighbours / 3;
    v[o + 6] = +(turn === 0);
    v[o + 7] = length / (w * h);
    if (EXTRA === 2) shape(out.x, o + 8, dead, nx, ny, w, h);
    if (EXTRA === 1) {
      v[o + 8] = count / (w * h - length + 1);
      v[o + 9] = dead ? 1 : (Math.abs(fx - nx) + Math.abs(fy - ny)) / (w + h);
      v[o + 10] = +(!dead && count < length);
    }
  }
  return out;
}
