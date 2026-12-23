import type { Board } from './board';
import type { Direction, Game } from './game';
import { createTrainer, trainGeneration } from './ai/evolve';
import { seededRandom } from './ai/random';
import { chooseTurn } from './ai/senses';

interface Budget { board: Board; seed: number; seconds: number; elapsed(): number; expired(): boolean }

export function train({ board, seed, seconds, elapsed, expired }: Budget): (game: Game) => Direction {
  const random = seededRandom(seed);
  let trainer = createTrainer();
  let champion: readonly number[] = trainer.mean;
  while (!expired() && elapsed() < seconds) {
    const options = { board, population: 100, parents: 12, games: 3, expired };
    const r = trainGeneration(trainer, options, random);
    if (!r) break;
    trainer = r.trainer;
    champion = r.champion;
  }
  return (game) => chooseTurn(champion, game);
}
