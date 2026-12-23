/** Allocation-free copy of the rules and senses, used for training and by the finished policy. */
import type { Direction, Game } from '../game';

export const COLS = 20;
export const ROWS = 20;
const W = COLS + 2;
const CELLS = W * (ROWS + 2);
const SIZE = COLS * ROWS;
const DIRS: readonly Direction[] = ['up', 'right', 'down', 'left'];
const DELTA = new Int32Array([-W, 1, W, -1]);

export const INPUTS = 10;
export const HIDDEN = 12;
export const OUTPUTS = 3;
export const WEIGHTS = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * OUTPUTS;

const blocked = new Uint8Array(CELLS);
const seen = new Int32Array(CELLS);
let stamp = 0;
const found = new Int32Array(3);
const queue = new Int32Array(CELLS);
const RING = 511;
const ring = new Int32Array(RING + 1);
let headAt = 0;
let length = 0;
let dir = 1;
let food = 0;
const input = new Float64Array(INPUTS);
const hid = new Float64Array(HIDDEN);

function clear(): void {
  for (let i = 0; i < CELLS; i++) {
    const x = i % W;
    const y = (i / W) | 0;
    blocked[i] = x === 0 || y === 0 || x === W - 1 || y === ROWS + 1 ? 1 : 0;
  }
}

const index = (x: number, y: number) => (y + 1) * W + x + 1;

/** Cells reachable from start, counted no further than `limit`. */
function room(start: number, limit: number): number {
  if (blocked[start]) return 0;
  stamp++;
  seen[start] = stamp;
  queue[0] = start;
  let n = 1;
  for (let i = 0; i < n && n < limit; i++) {
    const c = queue[i]!;
    let d = c + 1;
    if (seen[d] !== stamp && !blocked[d]) { seen[d] = stamp; queue[n++] = d; }
    d = c - 1;
    if (seen[d] !== stamp && !blocked[d]) { seen[d] = stamp; queue[n++] = d; }
    d = c + W;
    if (seen[d] !== stamp && !blocked[d]) { seen[d] = stamp; queue[n++] = d; }
    d = c - W;
    if (seen[d] !== stamp && !blocked[d]) { seen[d] = stamp; queue[n++] = d; }
  }
  return n < limit ? n : limit;
}

function sense(): void {
  const head = ring[headAt]!;
  const tail = ring[(headAt - length + 1) & RING]!;
  blocked[tail] = 0;
  const first = stamp + 1;
  for (let m = 0; m < 3; m++) {
    const start = head + DELTA[(dir + m + 3) & 3]!;
    let r: number;
    // A cell an earlier fill passed through is in the same region, so has the same room.
    const s = seen[start]!;
    if (!blocked[start] && s >= first) r = found[s - first]!;
    else {
      r = room(start, length);
      if (r > 0) found[stamp - first] = r;
    }
    input[m * 2] = r === 0 ? 1 : 0;
    input[m * 2 + 1] = r / length;
  }
  blocked[tail] = 1;
  const dx = (food % W) - (head % W);
  const dy = ((food / W) | 0) - ((head / W) | 0);
  const forward = dir === 0 ? -dy : dir === 1 ? dx : dir === 2 ? dy : -dx;
  const sideways = dir === 0 ? dx : dir === 1 ? dy : dir === 2 ? -dx : -dy;
  input[6] = forward > 0 ? 1 : 0;
  input[7] = forward < 0 ? 1 : 0;
  input[8] = sideways < 0 ? 1 : 0;
  input[9] = sideways > 0 ? 1 : 0;
}

/** 0 left, 1 straight, 2 right. */
function choose(w: Float64Array): number {
  let k = 0;
  for (let h = 0; h < HIDDEN; h++) {
    let s = 0;
    for (let i = 0; i < INPUTS; i++) s += input[i]! * w[k++]!;
    hid[h] = Math.tanh(s + w[k++]!);
  }
  let best = 0;
  let top = -Infinity;
  for (let o = 0; o < OUTPUTS; o++) {
    let s = 0;
    for (let h = 0; h < HIDDEN; h++) s += hid[h]! * w[k++]!;
    s += w[k++]!;
    if (s > top) { top = s; best = o; }
  }
  return best;
}

export const result = { score: 0, steps: 0 };

export function play(w: Float64Array, random: () => number, starve: number): void {
  clear();
  const x = COLS >> 1;
  const y = ROWS >> 1;
  headAt = 2;
  length = 3;
  dir = 1;
  for (let i = 0; i < 3; i++) {
    ring[2 - i] = index(x - i, y);
    blocked[index(x - i, y)] = 1;
  }
  const place = () => {
    do food = index((random() * COLS) | 0, (random() * ROWS) | 0);
    while (blocked[food]);
  };
  place();
  let score = 0;
  let steps = 0;
  let hunger = 0;
  while (hunger < starve) {
    sense();
    dir = (dir + choose(w) + 3) & 3;
    const next = ring[headAt]! + DELTA[dir]!;
    const eats = next === food;
    if (!eats) blocked[ring[(headAt - length + 1) & RING]!] = 0;
    if (blocked[next]) break;
    steps++;
    hunger++;
    headAt = (headAt + 1) & RING;
    ring[headAt] = next;
    blocked[next] = 1;
    if (eats) {
      length++;
      score++;
      hunger = 0;
      if (length === SIZE) break;
      place();
    }
  }
  result.score = score;
  result.steps = steps;
}

export function turnFor(w: Float64Array, game: Game): Direction {
  clear();
  length = game.snake.length;
  headAt = length - 1;
  for (let i = 0; i < length; i++) {
    const c = game.snake[i]!;
    ring[headAt - i] = index(c.x, c.y);
    blocked[index(c.x, c.y)] = 1;
  }
  dir = DIRS.indexOf(game.direction);
  const f = game.food ?? game.snake[0]!;
  food = index(f.x, f.y);
  sense();
  return DIRS[(dir + choose(w) + 3) & 3]!;
}
