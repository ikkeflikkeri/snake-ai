import { contains, type Board, type Cell } from './board';

export type Direction = 'up' | 'down' | 'left' | 'right';
export type Status = 'playing' | 'over' | 'won';

/** A source of numbers in [0, 1), so that code can replay a game from a seed. */
export type Random = () => number;

export interface Game {
  readonly board: Board;
  /** Head first. */
  readonly snake: readonly Cell[];
  readonly direction: Direction;
  /** Null once the snake fills the board. */
  readonly food: Cell | null;
  readonly score: number;
  readonly status: Status;
}

const START_LENGTH = 3;

const OFFSETS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export function isReverse(from: Direction, to: Direction): boolean {
  return OPPOSITES[from] === to;
}

/** The cell next to this one in a direction, which may be off the board. */
export function neighbour({ x, y }: Cell, direction: Direction): Cell {
  const offset = OFFSETS[direction];
  return { x: x + offset.x, y: y + offset.y };
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function placeFood(board: Board, snake: readonly Cell[], random: Random): Cell | null {
  const taken = new Set(snake.map(({ x, y }) => y * board.columns + x));
  const free: Cell[] = [];
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.columns; x++) {
      if (!taken.has(y * board.columns + x)) free.push({ x, y });
    }
  }
  return free[Math.floor(random() * free.length)] ?? null;
}

/** Starts a snake in the middle of the board, heading right. */
export function createGame(board: Board, random: Random): Game {
  if (board.columns < START_LENGTH * 2) {
    throw new RangeError(`The board must be at least ${START_LENGTH * 2} columns wide`);
  }
  const x = Math.floor(board.columns / 2);
  const y = Math.floor(board.rows / 2);
  const snake = Array.from({ length: START_LENGTH }, (_, i) => ({ x: x - i, y }));
  return {
    board,
    snake,
    direction: 'right',
    food: placeFood(board, snake, random),
    score: 0,
    status: 'playing',
  };
}

/** Moves the snake one cell. A turn straight back into the neck is ignored. */
export function step(game: Game, random: Random, turn: Direction = game.direction): Game {
  const [head] = game.snake;
  if (game.status !== 'playing' || !head) return game;

  const direction = isReverse(game.direction, turn) ? game.direction : turn;
  const next = neighbour(head, direction);
  const eats = game.food !== null && sameCell(next, game.food);
  // The tail moves out of the way, unless the snake grows this step.
  const body = eats ? game.snake : game.snake.slice(0, -1);

  if (!contains(game.board, next) || body.some((cell) => sameCell(cell, next))) {
    return { ...game, direction, status: 'over' };
  }

  const snake = [next, ...body];
  if (!eats) return { ...game, snake, direction };

  const food = placeFood(game.board, snake, random);
  return {
    ...game,
    snake,
    direction,
    food,
    score: game.score + 1,
    status: food ? 'playing' : 'won',
  };
}
