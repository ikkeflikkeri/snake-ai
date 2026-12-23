export interface Board {
  readonly columns: number;
  readonly rows: number;
}

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export function createBoard(columns: number, rows: number): Board {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) {
    throw new RangeError(`Board size must be positive whole numbers, got ${columns}x${rows}`);
  }
  return { columns, rows };
}

export function contains(board: Board, { x, y }: Cell): boolean {
  return x >= 0 && y >= 0 && x < board.columns && y < board.rows;
}
