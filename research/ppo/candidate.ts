/** Gradient learners over per-move features: PPO, or online Q(lambda). */
import type { Board } from './board';
import type { Direction, Game } from './game';
import { advance, createLive, type Live } from './sim';
import { N, observe, type Moves } from './features';
import { Net } from './net';
import { seededRandom } from './random';

interface Budget { board: Board; seed: number; seconds: number; elapsed(): number; expired(): boolean }

const C: Record<string, number> = {
  q: 0, hidden: 16, critic: 16, gamma: 0.997, lambda: 0.95, lr: 0.002, lrEnd: 1, death: -10,
  envs: 16, horizon: 128, epochs: 1, mini: 256, clip: 0.2, ent: 0.01,
  eps: 0.02, ema: 0, keep: 0.15, checks: 12, from: 0.3, playoff: 0, stop: 0.95,
  ...(JSON.parse(process.env['C'] ?? '{}') as Record<string, number>),
};

export function train({ board, seed, elapsed, seconds }: Budget): (game: Game) => Direction {
  const random = seededRandom(seed);
  const actor = new Net(N, C.hidden!, random, C.q ? 1 : 0.1);
  const q = [0, 0, 0];
  const values = (net: Net, x: Float64Array, off = 0) => {
    for (let a = 0; a < 3; a++) q[a] = net.value(x, off + a * N);
    return q;
  };
  const argmax = () => { let b = q[1]! > q[0]! ? 1 : 0; if (q[2]! > q[b]!) b = 2; return b; };
  const policyOf = (net: Net) => (game: Game) => {
    const o = observe(game);
    values(net, o.x);
    return o.turns[argmax()]!;
  };

  // Optional: a running average of the weights, and the best-scoring snapshot.
  const avg = new Net(N, C.hidden!, random);
  avg.w.set(actor.w);
  const best = new Net(N, C.hidden!, random);
  let bestScore = -1;
  let checked = 0;
  const top: { total: number; net: Net }[] = [];
  /** Food eaten in one practice game, or -1 when the budget ran out first. */
  const play = (net: Net, number: number): number => {
    const policy = policyOf(net);
    const r = seededRandom(7_000_000 + number);
    const game = createLive(board, r);
    for (let hunger = 0; game.status === 'playing' && hunger < 800; ) {
      if (elapsed() > seconds * 0.995) return -1;
      const score = game.score;
      advance(game, r, policy(game));
      hunger = game.score > score ? 0 : hunger + 1;
    }
    return game.score;
  };
  const check = (frac: number) => {
    if (C.ema) for (let i = 0; i < avg.w.length; i++) avg.w[i]! += C.ema * (actor.w[i]! - avg.w[i]!);
    if (!C.keep || frac < checked) return;
    checked += C.keep;
    if (frac < C.from!) return;
    // The same games every time, never the ones used for judging.
    const net = C.ema ? avg : actor;
    let total = 0;
    for (let i = 0; i < C.checks!; i++) {
      const food = play(net, i);
      if (food < 0) return;
      total += food;
    }
    if (total > bestScore) { bestScore = total; best.w.set(net.w); }
    if (C.playoff) {
      const copy = new Net(N, C.hidden!, random);
      copy.w.set(net.w);
      top.push({ total, net: copy });
      top.sort((x, y) => y.total - x.total);
      top.length = Math.min(top.length, C.playoff);
    }
  };
  /** The strongest snapshots play the same new games until the budget is spent. */
  const playoff = () => {
    const sums = top.map(() => 0);
    let rounds = 0;
    for (let g = 100; ; g++) {
      const foods: number[] = [];
      for (const t of top) {
        const food = play(t.net, g);
        if (food < 0) break;
        foods.push(food);
      }
      if (foods.length < top.length) break;
      foods.forEach((f, i) => { sums[i]! += f; });
      rounds++;
    }
    let win = 0;
    for (let i = 1; i < top.length; i++) {
      // Without any playoff game, the screening order stands.
      if (rounds && sums[i]! + top[i]!.total > sums[win]! + top[win]!.total) win = i;
    }
    return top[win]!.net;
  };
  const result = () => policyOf(C.playoff && top.length ? playoff() : C.keep && bestScore >= 0 ? best : C.ema ? avg : actor);

  interface Env { game: Live; hunger: number; obs: Moves }
  const fresh = (): Env => { const game = createLive(board, random); return { game, hunger: 0, obs: observe(game) }; };
  /** Makes move a. Returns the reward, whether the game ended by dying, and the features after. */
  const act = (env: Env, a: number) => {
    const game = env.game;
    const score = game.score;
    advance(game, random, env.obs.turns[a]!);
    const ate = game.score > score;
    env.hunger = ate ? 0 : env.hunger + 1;
    const dead = game.status === 'over';
    const over = game.status !== 'playing' || env.hunger >= 800;
    const obs = dead || game.status === 'won' ? null : observe(game);
    return { reward: ate ? 1 : dead ? C.death! : 0, over, obs };
  };

  if (C.q) {
    const size = actor.w.length;
    const trace = new Float64Array(size), g = new Float64Array(size);
    let env = fresh();
    let lr = C.lr!, eps = C.eps!;
    for (let t = 0; ; t++) {
      if ((t & 255) === 0) {
        const frac = elapsed() / seconds;
        if (frac >= 0.99) break;
        lr = C.lr! * (1 - (1 - C.lrEnd!) * frac);
        eps = C.eps! * Math.max(0, 1 - 1.25 * frac);
        check(frac);
      }
      values(actor, env.obs.x);
      const a = random() < eps ? Math.floor(random() * 3) : argmax();
      const current = actor.value(env.obs.x, a * N);
      for (let i = 0; i < size; i++) trace[i]! *= C.gamma! * C.lambda!;
      actor.grad(env.obs.x, a * N, 1, trace);
      const r = act(env, a);
      let target = r.reward;
      if (r.obs) { values(actor, r.obs.x); target += C.gamma! * Math.max(q[0]!, q[1]!, q[2]!); }
      const delta = target - current;
      for (let i = 0; i < size; i++) g[i] = -delta * trace[i]!;
      actor.step(lr, g);
      if (r.over) { env = fresh(); trace.fill(0); } else env.obs = r.obs!;
    }
    return result();
  }

  const critic = new Net(3 * N, C.critic!, random, 0.1);
  const E = C.envs!, T = C.horizon!, M = E * T, W = 3 * N;
  const envs = Array.from({ length: E }, fresh);
  const so = new Float64Array(M * W), sa = new Uint8Array(M), lp = new Float64Array(M), val = new Float64Array(M);
  const rew = new Float64Array(M), end = new Uint8Array(M), adv = new Float64Array(M), ret = new Float64Array(M);
  const last = new Float64Array(E);
  const idx = Int32Array.from({ length: M }, (_, i) => i);
  const p = [0, 0, 0];
  const softmax = () => {
    const mx = Math.max(q[0]!, q[1]!, q[2]!);
    let s = 0;
    for (let a = 0; a < 3; a++) { p[a] = Math.exp(q[a]! - mx); s += p[a]!; }
    for (let a = 0; a < 3; a++) p[a]! /= s;
  };
  let frac = 0;
  while ((frac = elapsed() / seconds) < C.stop!) {
    for (let t = 0; t < T; t++) for (let e = 0; e < E; e++) {
      const env = envs[e]!, i = t * E + e;
      so.set(env.obs.x, i * W);
      values(actor, env.obs.x);
      softmax();
      let u = random(), a = 0;
      while (a < 2 && (u -= p[a]!) >= 0) a++;
      sa[i] = a; lp[i] = Math.log(p[a]! + 1e-12); val[i] = critic.value(env.obs.x, 0);
      const r = act(env, a);
      rew[i] = r.reward; end[i] = r.over ? 1 : 0;
      if (r.over) {
        if (r.obs) rew[i]! += C.gamma! * critic.value(r.obs.x, 0); // cut short, not dead
        envs[e] = fresh();
      } else env.obs = r.obs!;
    }
    for (let e = 0; e < E; e++) last[e] = critic.value(envs[e]!.obs.x, 0);
    for (let e = 0; e < E; e++) {
      let gae = 0, next = last[e]!;
      for (let t = T - 1; t >= 0; t--) {
        const i = t * E + e, nt = 1 - end[i]!;
        gae = rew[i]! + C.gamma! * next * nt - val[i]! + C.gamma! * C.lambda! * nt * gae;
        adv[i] = gae; ret[i] = gae + val[i]!; next = val[i]!;
      }
    }
    const k = 1 - (1 - C.lrEnd!) * frac;
    for (let ep = 0; ep < C.epochs!; ep++) {
      if (elapsed() / seconds >= C.stop!) break;
      for (let i = M - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const x = idx[i]!; idx[i] = idx[j]!; idx[j] = x; }
      for (let s = 0; s + C.mini! <= M; s += C.mini!) {
        let mean = 0, sq = 0;
        for (let n = s; n < s + C.mini!; n++) { const a = adv[idx[n]!]!; mean += a; sq += a * a; }
        mean /= C.mini!;
        const sd = Math.sqrt(Math.max(0, sq / C.mini! - mean * mean)) + 1e-6;
        actor.g.fill(0); critic.g.fill(0);
        for (let n = s; n < s + C.mini!; n++) {
          const i = idx[n]!, a = sa[i]!;
          values(actor, so, i * W);
          softmax();
          const ad = (adv[i]! - mean) / sd;
          const ratio = Math.exp(Math.log(p[a]! + 1e-12) - lp[i]!);
          const clipped = (ad > 0 && ratio > 1 + C.clip!) || (ad < 0 && ratio < 1 - C.clip!);
          let H = 0;
          for (let j = 0; j < 3; j++) if (p[j]! > 0) H -= p[j]! * Math.log(p[j]!);
          for (let j = 0; j < 3; j++) {
            let d = clipped ? 0 : -ad * ratio * ((j === a ? 1 : 0) - p[j]!);
            if (p[j]! > 0) d += C.ent! * (1 - frac) * p[j]! * (Math.log(p[j]!) + H);
            if (d > 1e-4 || d < -1e-4) { actor.value(so, i * W + j * N); actor.grad(so, i * W + j * N, d); }
          }
          const v = critic.value(so, i * W);
          critic.grad(so, i * W, v - ret[i]!);
        }
        actor.step(C.lr! * k, actor.g, 1 / C.mini!);
        critic.step(C.lr! * k, critic.g, 1 / C.mini!);
      }
    }
    check(elapsed() / seconds);
  }
  return result();
}
