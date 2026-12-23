/** Runs the training away from the page, one generation at a time. */
import { createTrainer, trainGeneration, type Options } from './ai/evolve';
import { createBoard } from './board';

export interface Request {
  readonly type: 'start' | 'pause';
}

export interface Report {
  readonly generation: number;
  readonly champion: readonly number[];
  readonly best: number;
  readonly average: number;
}

const options: Options = { board: createBoard(20, 20), population: 100, parents: 12, games: 3 };
let trainer = createTrainer();
let timer: ReturnType<typeof setTimeout> | undefined;

function train(): void {
  const { trainer: next, ...result } = trainGeneration(trainer, options, () => Math.random());
  trainer = next;
  postMessage({ generation: trainer.generation, ...result } satisfies Report);
  // Yielding between generations lets a pause arrive.
  timer = setTimeout(train);
}

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  clearTimeout(timer);
  if (data.type === 'start') timer = setTimeout(train);
});
