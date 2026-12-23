import type { Direction } from './game';

const KEYS: Record<string, Direction> = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

/** Shorter drags than this, in CSS pixels, count as a tap. */
const SWIPE_DISTANCE = 20;

export function keyDirection(key: string): Direction | undefined {
  return KEYS[key.toLowerCase()];
}

/** The direction of a drag, or undefined when it was only a tap. */
export function swipeDirection(dx: number, dy: number): Direction | undefined {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return undefined;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}
