import { describe, expect, it, vi } from 'vitest';
import { createBoard } from '../src/board';
import { drawBoard } from '../src/render';

describe('drawBoard', () => {
  it('paints every cell at its position', () => {
    const fillRect = vi.fn();

    drawBoard({ fillStyle: '', fillRect }, createBoard(3, 2), 10);

    expect(fillRect).toHaveBeenCalledTimes(6);
    expect(fillRect).toHaveBeenLastCalledWith(20, 10, 10, 10);
  });
});
