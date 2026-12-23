/**
 * Cross-entropy training on a 10x10 board, then a playoff on the real board to pick the final network.
 * The network and its inputs are the ones from research/inputs.
 */
import { createBoard, type Board, type Cell } from './board';
import { isReverse, neighbour, type Direction, type Game, type Random } from './game';
import { weightCount } from './ai/network';
import { gaussian, seededRandom } from './ai/random';
import { chooseTurn, SHAPE } from './ai/senses';

interface Budget {
  board: Board;
  seed: number;
  seconds: number;
  elapsed(): number;
  expired(): boolean;
}

const TRAINING_BOARD = createBoard(10, 10);
const POPULATION = 100;
const PARENTS = 12;
const GAMES = 3;
const MIN_SPREAD = 0.05;
/** A training game ends after this many boards' worth of steps without food. */
const PATIENCE = 2;
/** The share of the time kept for the playoff. */
const PLAYOFF = 0.2;
const CHAMPIONS = 7;

/** Same rules as game.step, changing one game in place, which is much faster to train with. */
export function play(weights: readonly number[], board: Board, random: Random, patience: number) {
  const { columns, rows } = board;
  const cells = columns * rows;
  const taken = new Uint8Array(cells);
  const x = Math.floor(columns / 2);
  const y = Math.floor(rows / 2);
  const snake: Cell[] = [0, 1, 2].map((i) => ({ x: x - i, y }));
  for (const c of snake) taken[c.y * columns + c.x] = 1;
  const placeFood = (): Cell | null => {
    let skip = Math.floor(random() * (cells - snake.length));
    for (let i = 0; i < cells; i++) {
      if (!taken[i] && skip-- === 0) return { x: i % columns, y: Math.floor(i / columns) };
    }
    return null;
  };
  const game = {
    board,
    snake,
    direction: 'right' as Direction,
    food: placeFood(),
    score: 0,
    status: 'playing' as const,
  };
  let hunger = 0;
  let steps = 0;
  while (hunger < cells * patience) {
    const turn = chooseTurn(weights, game);
    if (!isReverse(game.direction, turn)) game.direction = turn;
    const next = neighbour(snake[0]!, game.direction);
    const eats = game.food !== null && next.x === game.food.x && next.y === game.food.y;
    if (!eats) {
      const tail = snake.pop()!;
      taken[tail.y * columns + tail.x] = 0;
    }
    const cell = next.y * columns + next.x;
    if (next.x < 0 || next.y < 0 || next.x >= columns || next.y >= rows || taken[cell]) break;
    snake.unshift(next);
    taken[cell] = 1;
    steps++;
    hunger++;
    if (eats) {
      hunger = 0;
      game.score++;
      game.food = placeFood();
      if (!game.food) break;
    }
  }
  return { score: game.score, steps };
}

export function train({ board, seed, seconds, elapsed }: Budget): (game: Game) => Direction {
  const random = seededRandom(seed);
  const newSeed = () => Math.floor(random() * 2 ** 32);
  const size = weightCount(SHAPE);
  let mean = new Array<number>(size).fill(0);
  let spread = new Array<number>(size).fill(1);
  const champions: number[][] = [];

  const trainUntil = seconds * (1 - PLAYOFF);
  while (elapsed() < trainUntil) {
    const seeds = Array.from({ length: GAMES }, newSeed);
    const results: { weights: number[]; fitness: number }[] = [];
    while (results.length < POPULATION && elapsed() < trainUntil) {
      const weights = mean.map((m, i) => m + spread[i]! * gaussian(random));
      let fitness = 0;
      for (const s of seeds) {
        const run = play(weights, TRAINING_BOARD, seededRandom(s), PATIENCE);
        // Food counts most. Surviving only breaks ties, before any network eats.
        fitness += run.score + Math.min(run.steps, 1000) / 10000;
      }
      results.push({ weights, fitness });
    }
    if (results.length < POPULATION) break;
    results.sort((a, b) => b.fitness - a.fitness);
    champions.push(results[0]!.weights);
    const parents = results.slice(0, PARENTS);
    mean = mean.map((_, i) => parents.reduce((sum, p) => sum + p.weights[i]!, 0) / PARENTS);
    spread = mean.map(
      (m, i) =>
        Math.sqrt(parents.reduce((sum, p) => sum + (p.weights[i]! - m) ** 2, 0) / PARENTS) +
        MIN_SPREAD,
    );
  }

  // The latest champions and the average network play the real board; the weaker half drops out.
  let field = [mean, ...champions.slice(-CHAMPIONS)].map((weights) => ({ weights, total: 0 }));
  let best = mean;
  let cost = 0;
  for (let round = 1; elapsed() + 1.2 * cost < seconds; round++) {
    const s = newSeed();
    const started = elapsed();
    let played = 0;
    for (const entry of field) {
      if (elapsed() >= seconds) break;
      entry.total += play(entry.weights, board, seededRandom(s), 1).score;
      played++;
    }
    if (played < field.length) break; // only compare networks that played the same games
    cost = elapsed() - started;
    field.sort((a, b) => b.total - a.total);
    best = field[0]!.weights;
    if (field.length > 2 && round % 3 === 0) field = field.slice(0, Math.ceil(field.length / 2));
  }
  return (game) => chooseTurn(best, game);
}
