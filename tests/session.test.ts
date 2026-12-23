import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board';
import {
  createSession,
  pause,
  statusText,
  steer,
  tick,
  toggle,
  type Session,
} from '../src/session';

const first = () => 0;
const start = () => createSession(createBoard(10, 10), first);
const ended = (status: 'over' | 'won'): Session => {
  const session = start();
  return { ...session, phase: 'running', game: { ...session.game, status } };
};

describe('session', () => {
  it('waits for the player before moving', () => {
    const session = start();
    expect(tick(session, first)).toBe(session);
  });

  it('starts on a direction, even the one already heading', () => {
    expect(steer(start(), 'right')).toMatchObject({ phase: 'running', turns: [] });
    expect(steer(start(), 'up')).toMatchObject({ phase: 'running', turns: ['up'] });
  });

  it('makes quick turns one step at a time', () => {
    let session = steer(steer(start(), 'up'), 'left');
    session = tick(session, first);
    expect(session.game.direction).toBe('up');
    session = tick(session, first);
    expect(session.game.direction).toBe('left');
    expect(session.turns).toEqual([]);
  });

  it('drops reversals, repeats and a third queued turn', () => {
    expect(steer(start(), 'left').turns).toEqual([]);
    const queued = steer(steer(start(), 'up'), 'up');
    expect(queued.turns).toEqual(['up']);
    expect(steer(steer(queued, 'left'), 'down').turns).toEqual(['up', 'left']);
  });

  it('pauses and resumes', () => {
    const running = toggle(start(), first);
    const paused = toggle(running, first);
    expect([running.phase, paused.phase]).toEqual(['running', 'paused']);
    expect(tick(paused, first)).toBe(paused);
    expect(pause(running).phase).toBe('paused');
    expect(pause(paused)).toBe(paused);
  });

  it('starts a new game after one ends', () => {
    const over = ended('over');
    expect(steer(over, 'up')).toBe(over);
    expect(tick(over, first)).toBe(over);
    expect(pause(over)).toBe(over);
    expect(toggle(over, first)).toMatchObject({ phase: 'running', game: { status: 'playing' } });
  });

  it('says what to do next', () => {
    expect(statusText(start())).toContain('to start');
    expect(statusText(toggle(start(), first))).toContain('to pause');
    expect(statusText(pause(toggle(start(), first)))).toContain('Paused');
    expect(statusText(ended('over'))).toContain('Game over');
    expect(statusText(ended('won'))).toContain('filled the board');
  });
});
