import type { Board } from './board';
import type { Direction, Game } from './game';
import { seededRandom, gaussian } from './ai/random';
import { play, result, turnFor, WEIGHTS } from './ai/fast';

interface Budget { board: Board; seed: number; seconds: number; elapsed(): number; expired(): boolean }

const C = { pop: 200, parents: 20, games: 3, floor: 0.05, floorEnd: 0.05, starve: 400, weighted: 0, steps: 1, final: 0.1, algo: 0, sigma: 0.5, lr: 0.05, elite: 20, mut: 0.1 };

export function train({ seed, seconds, elapsed }: Budget): (game: Game) => Direction {
  const random = seededRandom(seed);
  const n = WEIGHTS;
  const mean = new Float64Array(n);
  const spread = new Float64Array(n).fill(1);
  const pop = Array.from({ length: C.pop }, () => ({ w: new Float64Array(n), fit: 0, score: 0 }));
  const pool: Float64Array[] = [];
  let champion = new Float64Array(n);
  let gen = 0, nextLog = 0;
  // separable CMA-ES
  const lam = C.pop, mu = C.parents;
  const cw = Array.from({ length: mu }, (_, k) => Math.log(mu + 0.5) - Math.log(k + 1));
  const cwSum = cw.reduce((a, b) => a + b, 0);
  for (let k = 0; k < mu; k++) cw[k]! /= cwSum;
  const mueff = 1 / cw.reduce((a, b) => a + b * b, 0);
  const cs = (mueff + 2) / (n + mueff + 5);
  const ds = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (n + 1)) - 1) + cs;
  const cc = (4 + mueff / n) / (n + 4 + (2 * mueff) / n);
  const boost = (n + 2) / 3;
  const c1 = Math.min(1, (boost * 2) / ((n + 1.3) ** 2 + mueff));
  const cmu = Math.min(1 - c1, (boost * 2 * (mueff - 2 + 1 / mueff)) / ((n + 2) ** 2 + mueff));
  const chi = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n));
  const diag = new Float64Array(n).fill(1), ps = new Float64Array(n), pc = new Float64Array(n);
  let sigma = C.sigma;
  // OpenAI-style ES (Adam on a rank-shaped gradient), and a genetic algorithm
  let parentsGA: Float64Array[] = [];
  const am = new Float64Array(n), av = new Float64Array(n), grad = new Float64Array(n);
  const trainFor = seconds * (C.final ? 1 - C.final : 0.99);
  while (elapsed() < trainFor) {
    const seeds = Array.from({ length: C.games }, () => Math.floor(random() * 2 ** 32));
    for (let j = 0; j < pop.length; j++) {
      const p = pop[j]!;
      if (C.algo === 1) for (let i = 0; i < n; i++) p.w[i] = mean[i]! + sigma * Math.sqrt(diag[i]!) * gaussian(random);
      else if (C.algo === 2) {
        // mirrored pairs
        if (j % 2 === 0) for (let i = 0; i < n; i++) p.w[i] = mean[i]! + C.sigma * gaussian(random);
        else for (let i = 0; i < n; i++) p.w[i] = 2 * mean[i]! - pop[j - 1]!.w[i]!;
      } else if (C.algo === 3) {
        if (gen === 0) for (let i = 0; i < n; i++) p.w[i] = gaussian(random);
        else if (j >= C.elite) {
          // pop is sorted from the previous generation: breed from copies of the parents
          const a = parentsGA[(random() * C.parents) | 0]!, b = parentsGA[(random() * C.parents) | 0]!;
          for (let i = 0; i < n; i++) p.w[i] = (random() < 0.5 ? a : b)[i]! + C.mut * gaussian(random);
        }
      } else for (let i = 0; i < n; i++) p.w[i] = mean[i]! + spread[i]! * gaussian(random);
      let fit = 0, score = 0;
      for (const s of seeds) {
        play(p.w, seededRandom(s), C.starve);
        score += result.score;
        fit += result.score + (C.steps * Math.min(result.steps, 1000)) / 10000;
      }
      p.fit = fit / C.games;
      p.score = score / C.games;
    }
    const sorted = C.algo === 2 ? [...pop].sort((a, b) => b.fit - a.fit) : pop.sort((a, b) => b.fit - a.fit);
    if (C.algo === 1) {
      const old = mean.slice();
      let norm = 0;
      for (let i = 0; i < n; i++) {
        let m = 0;
        for (let k = 0; k < mu; k++) m += cw[k]! * pop[k]!.w[i]!;
        mean[i] = m;
        const y = (m - old[i]!) / sigma;
        ps[i] = (1 - cs) * ps[i]! + Math.sqrt(cs * (2 - cs) * mueff) * (y / Math.sqrt(diag[i]!));
        norm += ps[i]! * ps[i]!;
      }
      norm = Math.sqrt(norm);
      const hs = norm / Math.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < (1.4 + 2 / (n + 1)) * chi ? 1 : 0;
      for (let i = 0; i < n; i++) {
        pc[i] = (1 - cc) * pc[i]! + hs * Math.sqrt(cc * (2 - cc) * mueff) * ((mean[i]! - old[i]!) / sigma);
        let rank = 0;
        for (let k = 0; k < mu; k++) rank += cw[k]! * ((pop[k]!.w[i]! - old[i]!) / sigma) ** 2;
        diag[i] = (1 - c1 - cmu) * diag[i]! + c1 * (pc[i]! ** 2 + (1 - hs) * cc * (2 - cc) * diag[i]!) + cmu * rank;
      }
      sigma *= Math.exp(Math.min(1, (cs / ds) * (norm / chi - 1)));
    } else if (C.algo === 2) {
      grad.fill(0);
      for (let k = 0; k < sorted.length; k++) {
        const u = 0.5 - k / (sorted.length - 1);
        const w = sorted[k]!.w;
        for (let i = 0; i < n; i++) grad[i]! += u * (w[i]! - mean[i]!);
      }
      for (let i = 0; i < n; i++) {
        const g = grad[i]! / (sorted.length * C.sigma * C.sigma);
        am[i] = 0.9 * am[i]! + 0.1 * g;
        av[i] = 0.999 * av[i]! + 0.001 * g * g;
        mean[i]! += (C.lr * (am[i]! / (1 - 0.9 ** (gen + 1)))) / (Math.sqrt(av[i]! / (1 - 0.999 ** (gen + 1))) + 1e-8);
      }
    } else if (C.algo === 3) {
      parentsGA = pop.slice(0, C.parents).map((p) => p.w.slice());
    } else {
    const floor = C.floor + (C.floorEnd - C.floor) * (elapsed() / trainFor);
    const ws = Array.from({ length: C.parents }, (_, k) => (C.weighted ? Math.log(C.parents + 0.5) - Math.log(k + 1) : 1));
    const total = ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (let k = 0; k < C.parents; k++) m += ws[k]! * pop[k]!.w[i]!;
      m /= total;
      let v = 0;
      for (let k = 0; k < C.parents; k++) v += ws[k]! * (pop[k]!.w[i]! - m) ** 2;
      mean[i] = m;
      spread[i] = Math.sqrt(v / total) + floor;
    }
    }
    champion = sorted[0]!.w.slice();
    gen++;
    if (C.final) {
      pool.push(mean.slice(), champion);
      if (pool.length > 40) pool.splice(0, 2);
    }
    if (elapsed() > nextLog) {
      nextLog += seconds / 8;
      console.error(`gen ${gen} t ${elapsed().toFixed(0)} best ${sorted[0]!.score.toFixed(1)} mid ${sorted[C.pop >> 1]!.score.toFixed(1)}`);
    }
  }
  if (C.final) {
    // Pick the finalist that does best over many fresh games, halving the field.
    let field = pool.map((w) => ({ w, sum: 0, games: 0 }));
    let games = 8;
    while (field.length > 1) {
      const seeds = Array.from({ length: games }, () => Math.floor(random() * 2 ** 32));
      for (const f of field) {
        for (const s of seeds) { play(f.w, seededRandom(s), 800); f.sum += result.score; }
        f.games += games;
      }
      field.sort((a, b) => b.sum / b.games - a.sum / a.games);
      field = field.slice(0, field.length >> 1);
      games *= 2;
      if (elapsed() > seconds * 0.995) break;
    }
    champion = field[0]!.w;
    console.error(`final ${(field[0]!.sum / field[0]!.games).toFixed(1)} used ${elapsed().toFixed(1)}`);
  }
  return (game) => turnFor(champion, game);
}
