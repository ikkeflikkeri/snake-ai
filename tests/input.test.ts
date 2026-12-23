import { describe, expect, it } from 'vitest';
import { keyDirection, swipeDirection } from '../src/input';

describe('keyDirection', () => {
  it('reads arrows and WASD in either case', () => {
    expect(['ArrowUp', 'a', 'S', 'd'].map(keyDirection)).toEqual(['up', 'left', 'down', 'right']);
    expect(keyDirection('q')).toBeUndefined();
  });
});

describe('swipeDirection', () => {
  it.each([
    [50, 10, 'right'],
    [-50, 10, 'left'],
    [10, 50, 'down'],
    [10, -50, 'up'],
    [5, -5, undefined],
  ])('reads a drag of (%s, %s) as %s', (dx, dy, direction) => {
    expect(swipeDirection(dx, dy)).toBe(direction);
  });
});
