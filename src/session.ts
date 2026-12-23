import type { Board } from './board';
import { createGame, isReverse, step, type Direction, type Game, type Random } from './game';

/** A game played by a person: waiting to start, running or paused, with turns queued up. */
export interface Session {
  readonly game: Game;
  readonly phase: 'ready' | 'running' | 'paused';
  /** Turns pressed but not yet made, oldest first. */
  readonly turns: readonly Direction[];
}

/** Enough for a quick U-turn, without the snake lagging behind the keys. */
const MAX_TURNS = 2;

export function createSession(board: Board, random: Random): Session {
  return { game: createGame(board, random), phase: 'ready', turns: [] };
}

/** A direction key or swipe. It also starts or resumes the game. */
export function steer(session: Session, turn: Direction): Session {
  if (session.game.status !== 'playing') return session;
  const last = session.turns.at(-1) ?? session.game.direction;
  const useful = turn !== last && !isReverse(last, turn) && session.turns.length < MAX_TURNS;
  return {
    ...session,
    phase: 'running',
    turns: useful ? [...session.turns, turn] : session.turns,
  };
}

/** Space or a tap: start, pause, resume, or play again after the game has ended. */
export function toggle(session: Session, random: Random): Session {
  if (session.game.status !== 'playing') {
    return { ...createSession(session.game.board, random), phase: 'running' };
  }
  return { ...session, phase: session.phase === 'running' ? 'paused' : 'running' };
}

export function pause(session: Session): Session {
  const running = session.phase === 'running' && session.game.status === 'playing';
  return running ? { ...session, phase: 'paused' } : session;
}

export function tick(session: Session, random: Random): Session {
  if (session.phase !== 'running' || session.game.status !== 'playing') return session;
  const [turn, ...turns] = session.turns;
  return { ...session, game: step(session.game, random, turn), turns };
}

export function statusText({ game, phase }: Session): string {
  if (game.status === 'won') return 'You filled the board! Press space or tap to play again.';
  if (game.status === 'over') return 'Game over. Press space or tap to play again.';
  if (phase === 'ready') return 'Press an arrow key or swipe to start.';
  if (phase === 'paused') return 'Paused. Press space or tap to resume.';
  return 'Press space or tap to pause.';
}
