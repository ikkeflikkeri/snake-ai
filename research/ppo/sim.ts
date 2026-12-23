/**
 * A faster copy of `step` for training games only: the same rules, but it changes the game in place.
 * Games that are judged use game.ts.
 */
import type { Board, Cell } from './board';
import { createGame, isReverse, type Direction, type Game, type Random, type Status } from './game';

export interface Live {
  readonly board: Board;
  readonly snake: Cell[];
  direction: Direction;
  food: Cell | null;
  score: number;
  status: Status;
}

export function createLive(board: Board, random: Random): Live {
  const game: Game = createGame(board, random);
  return { ...game, snake: [...game.snake] };
}

/** Every free cell is equally likely: guess until one is free, then count if the board is crowded. */
function placeFood({ board, snake }: Live, random: Random): Cell | null {
  const { columns, rows } = board;
  const size = columns * rows;
  if (snake.length >= size) return null;
  const taken = new Uint8Array(size);
  for (const { x, y } of snake) taken[y * columns + x] = 1;
  for (let tries = 0; tries < 8; tries++) {
    const i = Math.floor(random() * size);
    if (!taken[i]) return { x: i % columns, y: Math.floor(i / columns) };
  }
  let left = Math.floor(random() * (size - snake.length));
  for (let i = 0; ; i++) {
    if (!taken[i] && left-- === 0) return { x: i % columns, y: Math.floor(i / columns) };
  }
}

export function advance(game: Live, random: Random, turn: Direction): void {
  const { board, snake, food } = game;
  const direction = isReverse(game.direction, turn) ? game.direction : turn;
  game.direction = direction;
  const head = snake[0]!;
  const x = head.x + (direction === 'left' ? -1 : direction === 'right' ? 1 : 0);
  const y = head.y + (direction === 'up' ? -1 : direction === 'down' ? 1 : 0);
  const eats = food !== null && food.x === x && food.y === y;
  let hit = x < 0 || y < 0 || x >= board.columns || y >= board.rows;
  // The tail moves out of the way, unless the snake grows this step.
  const length = eats ? snake.length : snake.length - 1;
  for (let i = 0; !hit && i < length; i++) hit = snake[i]!.x === x && snake[i]!.y === y;
  if (hit) {
    game.status = 'over';
    return;
  }
  snake.unshift({ x, y });
  if (!eats) {
    snake.pop();
    return;
  }
  game.score++;
  game.food = placeFood(game, random);
  if (!game.food) game.status = 'won';
}
