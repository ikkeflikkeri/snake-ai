import type { Board } from './board';

/** The part of CanvasRenderingContext2D that drawing needs, so tests can fake it. */
export type Painter = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'>;

export function drawBoard(painter: Painter, board: Board, cellSize: number): void {
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.columns; x++) {
      painter.fillStyle = (x + y) % 2 === 0 ? '#1b2430' : '#202b39';
      painter.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }
}
