import { contains, type Cell } from '../board';
import { isReverse, neighbour, type Direction, type Game } from '../game';
import { count, flood, has, MAX_COLUMNS } from './flood';
import { activate, type Shape } from './network';

const CLOCKWISE: readonly Direction[] = ['up', 'right', 'down', 'left'];

/**
 * What the network is told about one move: whether it is deadly, how much room it leaves
 * compared with the snake's length, whether it gets closer to the food or eats it, whether
 * the tail can still be reached, how hemmed in the new cell is, and whether it goes straight.
 */
export const SHAPE: Shape = { inputs: 7, hidden: 8 };

export interface Move {
  readonly direction: Direction;
  readonly inputs: readonly number[];
}

/** The three moves open to the snake, seen from its own point of view: left, straight, right. */
export function observe(game: Game): Move[] {
  const { board, snake, food } = game;
  if (board.columns > MAX_COLUMNS) {
    throw new RangeError(`The network can see at most ${MAX_COLUMNS} columns`);
  }
  const head = snake[0];
  const tail = snake.at(-1);
  if (!head || !tail) return [];

  // The tail will have moved by the time the head arrives.
  const open = new Int32Array(board.rows).fill(2 ** board.columns - 1);
  for (let i = 0; i < snake.length - 1; i++) {
    const { x, y } = snake[i] ?? head;
    open[y] = (open[y] ?? 0) & ~(1 << x);
  }
  const isOpen = (cell: Cell) => contains(board, cell) && has(open, cell.x, cell.y);
  const distance = (cell: Cell) =>
    food ? Math.abs(food.x - cell.x) + Math.abs(food.y - cell.y) : 0;

  // Moves into the same region share one fill.
  const regions: Int32Array[] = [];
  const heading = CLOCKWISE.indexOf(game.direction);

  return [-1, 0, 1].map((turn) => {
    const direction = CLOCKWISE[(heading + turn + 4) % 4] ?? game.direction;
    const next = neighbour(head, direction);
    const straight = turn === 0 ? 1 : 0;
    if (!isOpen(next)) return { direction, inputs: [1, 0, 0, 0, 0, 0, straight] };

    let region = regions.find((rows) => has(rows, next.x, next.y));
    if (!region) {
      region = flood(open, next.x, next.y);
      regions.push(region);
    }
    const hemmed = CLOCKWISE.filter(
      (side) => !isReverse(direction, side) && !isOpen(neighbour(next, side)),
    ).length;
    return {
      direction,
      inputs: [
        0,
        Math.min(1, count(region) / snake.length),
        distance(next) < distance(head) ? 1 : -1,
        food?.x === next.x && food.y === next.y ? 1 : 0,
        has(region, tail.x, tail.y) ? 1 : 0,
        hemmed / 3,
        straight,
      ],
    };
  });
}

/** The network scores each move on its own, and the snake takes the best one. */
export function chooseTurn(weights: ArrayLike<number>, game: Game): Direction {
  let turn = game.direction;
  let value = -Infinity;
  for (const move of observe(game)) {
    const score = activate(SHAPE, weights, move.inputs);
    if (score > value) {
      value = score;
      turn = move.direction;
    }
  }
  return turn;
}
