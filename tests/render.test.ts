import { describe, expect, it, vi } from 'vitest';
import { createBoard } from '../src/board';
import { createGame } from '../src/game';
import { COLORS, drawBoard, drawGame } from '../src/render';

describe('drawBoard', () => {
  it('paints every cell at its position', () => {
    const fillRect = vi.fn();

    drawBoard({ fillStyle: '', fillRect }, createBoard(3, 2), 10);

    expect(fillRect).toHaveBeenCalledTimes(6);
    expect(fillRect).toHaveBeenLastCalledWith(20, 10, 10, 10);
  });
});

describe('drawGame', () => {
  it('paints the food and the snake over the board, with its own head color', () => {
    const painted: string[] = [];
    const painter = {
      fillStyle: '' as string,
      fillRect: () => painted.push(painter.fillStyle),
    };

    drawGame(
      painter,
      createGame(createBoard(6, 1), () => 0),
      10,
    );

    expect(painted.slice(6)).toEqual([COLORS.food, COLORS.head, COLORS.body, COLORS.body]);
  });
});
