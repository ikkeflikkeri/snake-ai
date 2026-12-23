import { contains, type Board, type Cell } from '../board';
import { neighbour, type Direction, type Game } from '../game';
import { activate, type Shape } from './network';

/** The moves a snake can make, seen from its own point of view. */
const MOVES = ['left', 'straight', 'right'] as const;

const CLOCKWISE: readonly Direction[] = ['up', 'right', 'down', 'left'];

/**
 * Inputs: for each move, whether it is deadly and how much room it leaves;
 * then whether the food lies ahead, behind, left or right. One output per move.
 */
export const SHAPE: Shape = { inputs: MOVES.length * 2 + 4, hidden: 12, outputs: MOVES.length };

function turned(direction: Direction, quarters: number): Direction {
  return CLOCKWISE[(CLOCKWISE.indexOf(direction) + quarters + 4) % 4] ?? direction;
}

/** The share of the board that can be reached from a cell without crossing the snake. */
export function roomFrom(board: Board, blocked: readonly Cell[], start: Cell): number {
  const size = board.columns * board.rows;
  const seen = new Uint8Array(size);
  for (const { x, y } of blocked) seen[y * board.columns + x] = 1;
  const queue: Cell[] = [];
  const visit = (cell: Cell): void => {
    const index = cell.y * board.columns + cell.x;
    if (!contains(board, cell) || seen[index]) return;
    seen[index] = 1;
    queue.push(cell);
  };
  visit(start);
  // The queue grows while it is walked.
  for (const { x, y } of queue) {
    visit({ x: x + 1, y });
    visit({ x: x - 1, y });
    visit({ x, y: y + 1 });
    visit({ x, y: y - 1 });
  }
  return queue.length / size;
}

/** What the network is told about a game. */
export function observe(game: Game): number[] {
  const [head] = game.snake;
  if (!head) return new Array<number>(SHAPE.inputs).fill(0);

  // The tail will have moved by the time the head arrives.
  const body = game.snake.slice(0, -1);
  const moves = MOVES.flatMap((_, i) => {
    const next = neighbour(head, turned(game.direction, i - 1));
    const room = roomFrom(game.board, body, next);
    // No room at all means a wall or the body. Otherwise, compare with the snake's own length.
    return [
      room === 0 ? 1 : 0,
      Math.min(1, (room * game.board.columns * game.board.rows) / game.snake.length),
    ];
  });

  const food = game.food ?? head;
  const ahead = neighbour({ x: 0, y: 0 }, game.direction);
  const right = neighbour({ x: 0, y: 0 }, turned(game.direction, 1));
  const forward = (food.x - head.x) * ahead.x + (food.y - head.y) * ahead.y;
  const sideways = (food.x - head.x) * right.x + (food.y - head.y) * right.y;
  return [...moves, +(forward > 0), +(forward < 0), +(sideways < 0), +(sideways > 0)];
}

/** The direction the network wants to go in next. */
export function chooseTurn(weights: readonly number[], game: Game): Direction {
  const outputs = activate(SHAPE, weights, observe(game));
  const best = outputs.indexOf(Math.max(...outputs));
  return turned(game.direction, best - 1);
}
