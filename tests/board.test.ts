import { describe, expect, it } from 'vitest';
import { contains, createBoard } from '../src/board';

describe('createBoard', () => {
  it('keeps the requested size', () => {
    expect(createBoard(20, 10)).toEqual({ columns: 20, rows: 10 });
  });

  it.each([
    [0, 5],
    [5, 0],
    [2.5, 5],
    [5, 2.5],
  ])('rejects the size %s x %s', (columns, rows) => {
    expect(() => createBoard(columns, rows)).toThrow(RangeError);
  });
});

describe('contains', () => {
  const board = createBoard(3, 2);

  it('accepts the corners', () => {
    expect(contains(board, { x: 0, y: 0 })).toBe(true);
    expect(contains(board, { x: 2, y: 1 })).toBe(true);
  });

  it.each([
    [-1, 0],
    [0, -1],
    [3, 0],
    [0, 2],
  ])('rejects the outside cell (%s, %s)', (x, y) => {
    expect(contains(board, { x, y })).toBe(false);
  });
});
