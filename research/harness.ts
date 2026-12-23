// Fixed judge. Do not edit. A candidate dir holds board.ts, game.ts (copies, unchanged rules) and candidate.ts.
import { createBoard } from '@cand/board';
import { createGame, step } from '@cand/game';
import { train } from '@cand/candidate';
import { seededRandom } from './rng';

const seed = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 120);
const offset = Number(process.argv[4] ?? 1_000_000); // evaluation game seeds
const games = Number(process.argv[5] ?? 100);
const board = createBoard(20, 20);
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1e6; };
const start = cpu();
const policy = train({ board, seed, seconds, elapsed: () => cpu() - start, expired: () => cpu() - start >= seconds });
const used = cpu() - start;
const scores: number[] = [];
let steps = 0, evalStart = cpu();
for (let i = 0; i < games; i++) {
  const random = seededRandom(offset + i);
  let game = createGame(board, random);
  let hunger = 0;
  while (game.status === 'playing' && hunger < 800) {
    const next = step(game, random, policy(game));
    hunger = next.score > game.score ? 0 : hunger + 1;
    game = next;
    steps++;
  }
  scores.push(game.score);
}
const mean = scores.reduce((a, b) => a + b, 0) / games;
scores.sort((a, b) => a - b);
console.log(JSON.stringify({ seed, mean, median: scores[games >> 1], min: scores[0], max: scores[games - 1], trainCpu: +used.toFixed(1), msPerEvalStep: +(((cpu() - evalStart) * 1000) / steps).toFixed(4) }));
