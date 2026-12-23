/** Runs the training away from the page, one generation at a time. */
import { createTrainer, strongest, trainGeneration, type Options } from './ai/evolve';
import { createBoard } from './board';

export interface Request {
  readonly type: 'start' | 'pause';
}

export interface Report {
  readonly generation: number;
  /** The strongest network found so far on the full board, and its average score there. */
  readonly champion: readonly number[];
  readonly score: number;
  /** Scores on the training board. */
  readonly best: number;
  readonly average: number;
}

// Small games are quick, and what the network learns there carries over to the full board.
const options: Options = { board: createBoard(10, 10), population: 100, parents: 12, games: 3 };
const fullBoard = createBoard(20, 20);
const FULL_BOARD_GAMES = 4;
let shown: readonly number[] | undefined;
let trainer = createTrainer();
let timer: ReturnType<typeof setTimeout> | undefined;

function train(): void {
  const random = () => Math.random();
  const { trainer: next, champion, best, average } = trainGeneration(trainer, options, random);
  trainer = next;
  // The network shown so far defends its place against this generation's best and average.
  const contenders = [champion, trainer.mean, ...(shown ? [shown] : [])];
  const { weights, score } = strongest(contenders, fullBoard, FULL_BOARD_GAMES, random);
  shown = weights;
  const report = { generation: trainer.generation, champion: weights, score, best, average };
  postMessage(report satisfies Report);
  // Yielding between generations lets a pause arrive.
  timer = setTimeout(train);
}

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  clearTimeout(timer);
  if (data.type === 'start') timer = setTimeout(train);
});
