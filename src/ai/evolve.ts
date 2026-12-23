/**
 * Training by the cross-entropy method: try many networks drawn around an average one,
 * then move the average towards those that played best.
 */
import type { Board } from '../board';
import type { Random } from '../game';
import { at, weightCount } from './network';
import { gaussian, seededRandom } from './random';
import { advance, createRun, isFinished } from './run';
import { SHAPE } from './senses';

export interface Options {
  readonly board: Board;
  readonly population: number;
  /** How many of the best networks shape the next generation. */
  readonly parents: number;
  /** Games each network plays. */
  readonly games: number;
}

export interface Trainer {
  readonly generation: number;
  readonly mean: readonly number[];
  readonly spread: readonly number[];
}

export interface Generation {
  readonly trainer: Trainer;
  /** The best network of this generation and the average score of its games. */
  readonly champion: readonly number[];
  readonly best: number;
  /** The average score over the whole population. */
  readonly average: number;
}

/** Keeps the search from narrowing to nothing while it can still improve. */
const MIN_SPREAD = 0.05;

export function createTrainer(): Trainer {
  const size = weightCount(SHAPE);
  return {
    generation: 0,
    mean: new Array<number>(size).fill(0),
    spread: new Array<number>(size).fill(1),
  };
}

export function createWeights(trainer: Trainer, random: Random): number[] {
  return trainer.mean.map((mean, i) => mean + at(trainer.spread, i) * gaussian(random));
}

function evaluate(weights: readonly number[], board: Board, seeds: readonly number[]) {
  let score = 0;
  let fitness = 0;
  for (const seed of seeds) {
    const random = seededRandom(seed);
    let run = createRun(board, random);
    while (!isFinished(run)) run = advance(run, weights, random);
    score += run.game.score;
    // Food counts most. Surviving only breaks ties, which matters before any network eats.
    fitness += run.game.score + Math.min(run.steps, 1000) / 10000;
  }
  return { weights, score: score / seeds.length, fitness: fitness / seeds.length };
}

export function trainGeneration(trainer: Trainer, options: Options, random: Random): Generation {
  // Every network in a generation gets the same food, so that the comparison is fair.
  const seeds = Array.from({ length: options.games }, () => Math.floor(random() * 2 ** 32));
  const results = Array.from({ length: options.population }, () =>
    evaluate(createWeights(trainer, random), options.board, seeds),
  ).sort((a, b) => b.fitness - a.fitness);
  const parents = results.slice(0, options.parents);
  const [champion] = parents;
  if (!champion) throw new RangeError('Training needs at least one network and one parent');

  const mean = trainer.mean.map(
    (_, i) => parents.reduce((sum, p) => sum + at(p.weights, i), 0) / parents.length,
  );
  const spread = mean.map((value, i) => {
    const variance = parents.reduce((sum, p) => sum + (at(p.weights, i) - value) ** 2, 0);
    return Math.sqrt(variance / parents.length) + MIN_SPREAD;
  });

  return {
    trainer: { generation: trainer.generation + 1, mean, spread },
    champion: champion.weights,
    best: champion.score,
    average: results.reduce((sum, r) => sum + r.score, 0) / results.length,
  };
}

/**
 * The network that eats most over the same games on the given board. Training happens on a small
 * board, so this checks which of the candidates does best on the real one.
 */
export function strongest(
  candidates: readonly (readonly number[])[],
  board: Board,
  games: number,
  random: Random,
): { weights: readonly number[]; score: number } {
  const seeds = Array.from({ length: games }, () => Math.floor(random() * 2 ** 32));
  const [winner] = candidates
    .map((weights) => evaluate(weights, board, seeds))
    .sort((a, b) => b.fitness - a.fitness);
  if (!winner) throw new RangeError('There is no network to choose from');
  return winner;
}
