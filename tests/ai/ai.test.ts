import { describe, expect, it } from 'vitest';
import { createBoard } from '../../src/board';
import { createTrainer, trainGeneration } from '../../src/ai/evolve';
import { activate, weightCount } from '../../src/ai/network';
import { seededRandom } from '../../src/ai/random';
import { advance, createRun, isFinished } from '../../src/ai/run';
import { chooseTurn, observe, roomFrom, SHAPE } from '../../src/ai/senses';
import { createGame } from '../../src/game';

const board = createBoard(8, 8);
const first = () => 0;

describe('network', () => {
  it('adds weighted inputs and biases through both layers', () => {
    const shape = { inputs: 1, hidden: 1, outputs: 1 };
    expect(activate(shape, [1, 0, 2, 1], [0.5])).toEqual([2 * Math.tanh(0.5) + 1]);
    expect(() => activate(shape, [1], [0.5])).toThrow(RangeError);
  });
});

describe('senses', () => {
  it('counts the cells that can be reached', () => {
    const wall = [0, 1, 2].map((y) => ({ x: 1, y }));
    expect(roomFrom(createBoard(4, 3), wall, { x: 0, y: 0 })).toBe(3 / 12);
    expect(roomFrom(createBoard(4, 3), wall, { x: 1, y: 0 })).toBe(0);
  });

  it('describes the game from where the snake is heading', () => {
    const game = createGame(board, first);
    expect(observe(game)).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 1, 0]);
    expect(['up', 'right', 'down']).toContain(
      chooseTurn(new Array<number>(weightCount(SHAPE)).fill(0.1), game),
    );
  });
});

describe('run', () => {
  it('ends a snake that goes hungry too long, and then stays put', () => {
    const run = { ...createRun(board, first), hunger: 64 };
    expect(isFinished(run)).toBe(true);
    expect(advance(run, [], first)).toBe(run);
  });
});

describe('training', () => {
  const options = { board, population: 20, parents: 4, games: 2 };

  it('can be repeated from a seed', () => {
    const train = () => trainGeneration(createTrainer(), options, seededRandom(1));
    expect(train()).toEqual(train());
    expect(train().trainer.generation).toBe(1);
  });

  it('gets better at eating', () => {
    const random = seededRandom(2);
    let trainer = createTrainer();
    const averages: number[] = [];
    for (let i = 0; i < 8; i++) {
      const generation = trainGeneration(trainer, options, random);
      trainer = generation.trainer;
      averages.push(generation.average);
    }
    expect(averages.at(-1)).toBeGreaterThan(averages[0] ?? Infinity);
  });
});
