/** The game shown while training: the latest network plays, and each new game picks up a newer one. */
import type { Board } from '../board';
import type { Random } from '../game';
import { advance, createRun, isFinished, type Run } from './run';

export interface Watch {
  readonly run: Run;
  /** The network playing this game, and the generation it came from. */
  readonly weights: readonly number[];
  readonly generation: number;
}

export interface Champion {
  readonly weights: readonly number[];
  readonly generation: number;
}

export function createWatch(board: Board, champion: Champion, random: Random): Watch {
  return { ...champion, run: createRun(board, random) };
}

/** One step of the game, or the start of the next one once this one is over. */
export function watchStep(watch: Watch, champion: Champion, random: Random): Watch {
  if (isFinished(watch.run)) return createWatch(watch.run.game.board, champion, random);
  return { ...watch, run: advance(watch.run, watch.weights, random) };
}
