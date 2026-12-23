import { describe, expect, it } from 'vitest';
import { createTrainer, strongest, trainGeneration } from '../../src/ai/evolve';
import { count, flood, has } from '../../src/ai/flood';
import { activate, weightCount } from '../../src/ai/network';
import { seededRandom } from '../../src/ai/random';
import { advance, createRun, isFinished } from '../../src/ai/run';
import { chooseTurn, observe, SHAPE } from '../../src/ai/senses';
import { createWatch, watchStep } from '../../src/ai/watch';
import { createBoard } from '../../src/board';
import { createGame } from '../../src/game';

const board = createBoard(8, 8);
const first = () => 0;
const blank = new Array<number>(weightCount(SHAPE)).fill(0);

describe('network', () => {
  it('adds weighted inputs and biases through both layers', () => {
    const shape = { inputs: 1, hidden: 1 };
    expect(activate(shape, [1, 0, 2, 1], [0.5])).toBe(2 * Math.tanh(0.5) + 1);
    expect(() => activate(shape, [1], [0.5])).toThrow(RangeError);
  });
});

describe('flood', () => {
  it('matches a cell by cell search on random boards', () => {
    const random = seededRandom(5);
    for (let round = 0; round < 200; round++) {
      const cells = Array.from({ length: 6 }, () =>
        Array.from({ length: 30 }, () => random() < 0.65),
      );
      cells[0]?.fill(true, 0, 1);
      const open = Int32Array.from(cells, (row) =>
        row.reduce((bits, free, x) => bits | (+free << x), 0),
      );
      const seen = new Set(['0,0']);
      for (const key of seen) {
        const [x = 0, y = 0] = key.split(',').map(Number);
        for (const [nx, ny] of [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ] as const) {
          if (cells[ny]?.[nx]) seen.add(`${nx},${ny}`);
        }
      }
      const reach = flood(open, 0, 0);
      expect(count(reach)).toBe(seen.size);
      expect(
        [...seen].every((key) => has(reach, ...(key.split(',').map(Number) as [number, number]))),
      ).toBe(true);
    }
  });
});

describe('senses', () => {
  it('describes each move from where the snake is heading', () => {
    const game = { ...createGame(board, first), food: { x: 4, y: 0 } };
    const moves = observe(game);
    expect(moves.map((move) => move.direction)).toEqual(['up', 'right', 'down']);
    expect(moves[0]?.inputs).toEqual([0, 1, 1, 0, 1, 0, 0]);
    expect(moves[1]?.inputs).toEqual([0, 1, -1, 0, 1, 0, 1]);
  });

  it('marks deadly moves and food within reach', () => {
    const game = createGame(board, first);
    const snake = [0, 1, 2].map((i) => ({ x: 7 - i, y: 0 }));
    const moves = observe({ ...game, snake, food: { x: 7, y: 1 } });
    expect(moves.map((move) => move.inputs[0])).toEqual([1, 1, 0]);
    expect(moves[2]?.inputs[3]).toBe(1);
  });

  it('takes the move the network scores highest', () => {
    const game = createGame(board, first);
    expect(chooseTurn(blank, game)).toBe('up');
    expect(observe({ ...game, snake: [] })).toEqual([]);
    expect(() => observe(createGame(createBoard(31, 8), first))).toThrow(RangeError);
  });
});

describe('run', () => {
  it('ends a snake that goes hungry too long, and then stays put', () => {
    const run = { ...createRun(board, first), hunger: 128 };
    expect(isFinished(run)).toBe(true);
    expect(advance(run, blank, first)).toBe(run);
  });
});

describe('watch', () => {
  it('keeps one network for a game and takes the newest for the next', () => {
    const old = { weights: blank, generation: 1 };
    const newer = { weights: blank, generation: 2 };
    const watch = createWatch(board, old, first);
    const stepped = watchStep(watch, newer, first);
    expect(stepped).toMatchObject({ generation: 1, run: { steps: 1 } });
    const over = { ...stepped, run: { ...stepped.run, hunger: 128 } };
    expect(watchStep(over, newer, first)).toMatchObject({ generation: 2, run: { steps: 0 } });
  });
});

describe('training', () => {
  const options = { board, population: 20, parents: 4, games: 2 };

  it('can be repeated from a seed', () => {
    const train = () => trainGeneration(createTrainer(), options, seededRandom(1));
    expect(train()).toEqual(train());
    expect(train().trainer.generation).toBe(1);
  });

  it('picks the network that does best on the board it is given', () => {
    const random = seededRandom(2);
    let trainer = createTrainer();
    let champion = trainer.mean;
    for (let i = 0; i < 4; i++) ({ trainer, champion } = trainGeneration(trainer, options, random));
    expect(strongest([blank, champion], board, 3, random).weights).toBe(champion);
    expect(() => strongest([], board, 1, random)).toThrow(RangeError);
  });

  it('gets better at eating', () => {
    const random = seededRandom(2);
    let trainer = createTrainer();
    const averages: number[] = [];
    for (let i = 0; i < 6; i++) {
      const generation = trainGeneration(trainer, options, random);
      trainer = generation.trainer;
      averages.push(generation.average);
    }
    expect(averages.at(-1)).toBeGreaterThan(averages[0] ?? Infinity);
  });
});
