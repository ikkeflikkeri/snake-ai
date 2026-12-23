/** What the network is told about each of the three moves. It only describes; the network decides. */
import type { Direction, Game } from './game';

export const DIRS: readonly Direction[] = ['up', 'right', 'down', 'left'];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
export const N = 18;

export interface Moves {
  readonly x: Float64Array; // 3 rows of N
  readonly turns: Direction[];
}

let W = 0, H = 0;
let body = new Uint8Array(0), dist = new Int32Array(0), queue = new Int32Array(0);
let adj = new Int32Array(0);

function resize(w: number, h: number): void {
  W = w; H = h;
  body = new Uint8Array(w * h); dist = new Int32Array(w * h); queue = new Int32Array(w * h);
  adj = new Int32Array(w * h * 4).fill(-1);
  for (let c = 0; c < w * h; c++) {
    for (let d = 0; d < 4; d++) {
      const x = (c % w) + DX[d]!, y = Math.floor(c / w) + DY[d]!;
      if (x >= 0 && y >= 0 && x < w && y < h) adj[c * 4 + d] = y * w + x;
    }
  }
}

export function observe(game: Game): Moves {
  if (game.board.columns !== W || game.board.rows !== H) resize(game.board.columns, game.board.rows);
  const out: Moves = { x: new Float64Array(3 * N), turns: [] };
  const x = out.x;
  const snake = game.snake;
  const len = snake.length;
  const head = snake[0]!;
  const food = game.food ?? head;
  const foodCell = food.y * W + food.x;
  const heading = DIRS.indexOf(game.direction);
  const size = W * H;
  const before = Math.abs(food.x - head.x) + Math.abs(food.y - head.y);
  for (let m = 0; m < 3; m++) {
    const d = (heading + m + 3) % 4;
    out.turns.push(DIRS[d]!);
    const o = m * N;
    const nx = head.x + DX[d]!, ny = head.y + DY[d]!;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) { x[o] = 1; continue; }
    const next = ny * W + nx;
    const eats = next === foodCell && game.food !== null;
    body.fill(0);
    const keep = eats ? len : len - 1;
    for (let i = 0; i < keep; i++) { const c = snake[i]!; body[c.y * W + c.x] = 1; }
    if (body[next]) { x[o] = 1; continue; }
    // The tail of the snake after the move.
    const tailCell = snake[keep - 1]!;
    const tail = tailCell.y * W + tailCell.x;
    const newLen = keep + 1;
    body[next] = 1;
    dist.fill(-1);
    dist[next] = 0; queue[0] = next;
    let tailDist = -1, foodDist = -1, count = 1;
    for (let q = 0; q < count; q++) {
      const c = queue[q]!;
      const dc = dist[c]! + 1;
      for (let k = 0; k < 4; k++) {
        const n = adj[c * 4 + k]!;
        if (n < 0) continue;
        if (n === tail && tailDist < 0 && (c !== next || newLen > 2)) tailDist = dc;
        if (body[n] || dist[n]! >= 0) continue;
        dist[n] = dc; queue[count++] = n;
        if (n === foodCell) foodDist = dc;
      }
    }
    if (eats) foodDist = 0;
    let free = 0;
    for (let k = 0; k < 4; k++) { const n = adj[next * 4 + k]!; if (n >= 0 && !body[n]) free++; }
    const reach = count - 1;
    const empty = Math.max(1, size - newLen);
    const after = Math.abs(food.x - nx) + Math.abs(food.y - ny);
    x[o + 1] = +eats;
    x[o + 2] = reach / empty;
    x[o + 3] = Math.min(1, reach / newLen);
    x[o + 4] = +(tailDist >= 0);
    x[o + 5] = +(foodDist >= 0);
    x[o + 6] = foodDist < 0 ? 1 : foodDist / (foodDist + 10);
    x[o + 7] = after < before ? 1 : -1;
    x[o + 8] = after / (W + H);
    x[o + 9] = free / 3;
    x[o + 10] = newLen / size;
    x[o + 11] = tailDist < 0 ? 0 : tailDist / (tailDist + 30);
    x[o + 12] = +(free === 0);
    x[o + 13] = Math.sqrt(newLen / size);
    // Shape of the empty space left behind: separate pockets, dead ends, and edges against the body.
    let regions = 0, deadEnds = 0, edges = 0;
    dist.fill(-1);
    for (let s = 0; s < size; s++) {
      if (body[s]) continue;
      let around = 0;
      for (let k = 0; k < 4; k++) { const n = adj[s * 4 + k]!; if (n >= 0 && !body[n]) around++; }
      edges += 4 - around;
      if (around <= 1) deadEnds++;
      if (dist[s]! >= 0) continue;
      regions++;
      dist[s] = 0; queue[0] = s;
      for (let q = 0, c2 = 1; q < c2; q++) {
        const c = queue[q]!;
        for (let k = 0; k < 4; k++) {
          const n = adj[c * 4 + k]!;
          if (n >= 0 && !body[n] && dist[n]! < 0) { dist[n] = 0; queue[c2++] = n; }
        }
      }
    }
    x[o + 14] = Math.min(regions, 6) / 3;
    x[o + 15] = Math.min(deadEnds, 10) / 4;
    x[o + 16] = edges / (4 * (W + H));
    x[o + 17] = regions === 1 ? 1 : 0;
  }
  return out;
}
