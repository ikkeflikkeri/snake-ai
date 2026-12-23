/** Online TD(lambda) on the value of each move, by backpropagation. */
import type { Board } from './board';
import { createGame, step, type Direction, type Game } from './game';
import { N, observe, type Moves } from './features';
import { Net } from './net';
import { seededRandom } from './random';

interface Budget { board: Board; seed: number; seconds: number; elapsed(): number; expired(): boolean }

const C = { hidden: 24, gamma: 0.997, lambda: 0.95, lr: 0.003, lrEnd: 0.02, eps: 0.02, death: -5, stepCost: 0 };

export function train({ board, seed, seconds, elapsed }: Budget): (game: Game) => Direction {
  const random = seededRandom(seed);
  const net = new Net(N, C.hidden, random);
  const size = net.w.length;
  const e = new Float64Array(size), m = new Float64Array(size), v = new Float64Array(size);
  let game = createGame(board, random);
  let hunger = 0;
  let q = [0, 0, 0];
  const values = (o: Moves) => { for (let a = 0; a < 3; a++) q[a] = net.value(o.x, a * N); return q; };
  let obs = observe(game);
  let lr = C.lr, eps = C.eps, b1t = 1, b2t = 1;
  for (let t = 0; ; t++) {
    if ((t & 1023) === 0) {
      const frac = elapsed() / seconds;
      if (frac >= 1) break;
      lr = C.lr * (1 - (1 - C.lrEnd) * frac);
      eps = C.eps * Math.max(0, 1 - 1.25 * frac);
    }
    values(obs);
    let best = q[1]! > q[0]! ? 1 : 0;
    if (q[2]! > q[best]!) best = 2;
    const a = random() < eps ? Math.floor(random() * 3) : best;
    const current = net.value(obs.x, a * N);
    net.trace(obs.x, a * N, e, C.gamma * C.lambda);
    const next = step(game, random, obs.turns[a]);
    const ate = next.score > game.score;
    hunger = ate ? 0 : hunger + 1;
    const dead = next.status === 'over';
    let reward = ate ? 1 : dead ? C.death : C.stepCost;
    let target = reward;
    let nextObs = obs;
    if (next.status === 'playing') {
      nextObs = observe(next);
      values(nextObs);
      target += C.gamma * Math.max(q[0]!, q[1]!, q[2]!);
    }
    const delta = target - current;
    b1t *= 0.9; b2t *= 0.999;
    const rate = lr * Math.sqrt(1 - b2t) / (1 - b1t);
    for (let i = 0; i < size; i++) {
      const g = delta * e[i]!;
      const mi = (m[i] = 0.9 * m[i]! + 0.1 * g);
      const vi = (v[i] = 0.999 * v[i]! + 0.001 * g * g);
      net.w[i]! += rate * mi / (Math.sqrt(vi) + 1e-8);
    }
    if (next.status !== 'playing' || hunger >= 800) {
      game = createGame(board, random);
      hunger = 0;
      e.fill(0);
      obs = observe(game);
    } else {
      game = next;
      obs = nextObs;
    }
  }
  return (g) => {
    const o = observe(g);
    values(o);
    let best = q[1]! > q[0]! ? 1 : 0;
    if (q[2]! > q[best]!) best = 2;
    return o.turns[best]!;
  };
}
