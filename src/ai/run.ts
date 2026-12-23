import type { Board } from '../board';
import { createGame, step, type Game, type Random } from '../game';
import { chooseTurn } from './senses';

/** A game played by the network, which ends early when the snake only goes round in circles. */
export interface Run {
  readonly game: Game;
  /** Steps since the last food. */
  readonly hunger: number;
  readonly steps: number;
}

export function createRun(board: Board, random: Random): Run {
  return { game: createGame(board, random), hunger: 0, steps: 0 };
}

export function isFinished({ game, hunger }: Run): boolean {
  // Two boards' worth of steps without food: patient enough for a long snake to take the long way.
  return game.status !== 'playing' || hunger >= 2 * game.board.columns * game.board.rows;
}

export function advance(run: Run, weights: readonly number[], random: Random): Run {
  if (isFinished(run)) return run;
  const game = step(run.game, random, chooseTurn(weights, run.game));
  return { game, hunger: game.score > run.game.score ? 0 : run.hunger + 1, steps: run.steps + 1 };
}
