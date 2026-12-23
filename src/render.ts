import type { Board, Cell } from './board';
import type { Game } from './game';

/** The part of CanvasRenderingContext2D that drawing needs, so tests can fake it. */
export type Painter = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'>;

export const COLORS = {
  cells: ['#1b2430', '#202b39'],
  head: '#8ef0a7',
  body: '#3fb968',
  food: '#ff6b6b',
} as const;

export function drawBoard(painter: Painter, board: Board, cellSize: number): void {
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.columns; x++) {
      painter.fillStyle = COLORS.cells[(x + y) % 2 === 0 ? 0 : 1];
      painter.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }
}

function drawCell(painter: Painter, { x, y }: Cell, cellSize: number, color: string): void {
  painter.fillStyle = color;
  painter.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
}

export function drawGame(painter: Painter, game: Game, cellSize: number): void {
  drawBoard(painter, game.board, cellSize);
  if (game.food) drawCell(painter, game.food, cellSize, COLORS.food);
  game.snake.forEach((cell, i) => {
    drawCell(painter, cell, cellSize, i === 0 ? COLORS.head : COLORS.body);
  });
}
