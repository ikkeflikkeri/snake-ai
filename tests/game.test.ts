import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board';
import { createGame, step, type Game } from '../src/game';

const first = () => 0;

function game(changes: Partial<Game> = {}): Game {
  return { ...createGame(createBoard(10, 10), first), food: { x: 0, y: 0 }, ...changes };
}

describe('createGame', () => {
  it('starts a snake of three in the middle, heading right', () => {
    expect(createGame(createBoard(10, 10), first)).toMatchObject({
      snake: [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 3, y: 5 },
      ],
      direction: 'right',
      food: { x: 0, y: 0 },
      score: 0,
      status: 'playing',
    });
  });

  it('never puts food on the snake', () => {
    const board = createBoard(6, 1);
    expect(createGame(board, first).food).toEqual({ x: 0, y: 0 });
    expect(createGame(board, () => 0.999).food).toEqual({ x: 5, y: 0 });
  });

  it('rejects a board too narrow for the snake', () => {
    expect(() => createGame(createBoard(5, 5), first)).toThrow(RangeError);
  });
});

describe('step', () => {
  it('moves the snake one cell without changing its length', () => {
    expect(step(game(), first).snake).toEqual([
      { x: 6, y: 5 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ]);
  });

  it.each([
    ['up', { x: 5, y: 4 }],
    ['down', { x: 5, y: 6 }],
  ] as const)('turns %s', (turn, head) => {
    expect(step(game(), first, turn)).toMatchObject({ direction: turn, snake: { 0: head } });
  });

  it('ignores a turn straight back', () => {
    expect(step(game(), first, 'left')).toMatchObject({
      direction: 'right',
      snake: { 0: { x: 6, y: 5 } },
    });
  });

  it('grows, scores and places new food after eating', () => {
    const next = step(game({ food: { x: 6, y: 5 } }), first);
    expect(next.snake).toHaveLength(4);
    expect(next.score).toBe(1);
    expect(next.food).toEqual({ x: 0, y: 0 });
  });

  it('ends at the wall and then stays put', () => {
    let current = game();
    for (let i = 0; i < 5; i++) current = step(current, first);
    expect(current.status).toBe('over');
    expect(current.snake[0]).toEqual({ x: 9, y: 5 });
    expect(step(current, first)).toBe(current);
  });

  const loop = [
    { x: 2, y: 2 },
    { x: 2, y: 3 },
    { x: 3, y: 3 },
    { x: 3, y: 2 },
  ];

  it('ends when the snake runs into itself', () => {
    const snake = [...loop, { x: 4, y: 2 }];
    expect(step(game({ snake }), first, 'right').status).toBe('over');
  });

  it('may follow its own tail', () => {
    expect(step(game({ snake: loop }), first, 'right').status).toBe('playing');
  });

  it('is won when the snake fills the board', () => {
    const board = createBoard(6, 1);
    let current = createGame(board, () => 0.999);
    current = { ...current, food: { x: 4, y: 0 } };
    current = step(current, first);
    current = { ...current, food: { x: 5, y: 0 } };
    current = step(current, first);
    expect(current.status).toBe('playing');

    const full = step(
      {
        ...current,
        snake: [4, 3, 2, 1, 0].map((x) => ({ x, y: 0 })),
        food: { x: 5, y: 0 },
      },
      first,
    );
    expect(full).toMatchObject({ status: 'won', food: null });
  });
});
