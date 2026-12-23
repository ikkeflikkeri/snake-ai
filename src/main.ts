import { createBoard } from './board';
import { keyDirection, swipeDirection } from './input';
import { drawGame } from './render';
import { createSession, pause, statusText, steer, tick, toggle, type Session } from './session';
import './style.css';

const CELL_SIZE = 24;
const STEP_MS = 120;

const canvas = document.querySelector<HTMLCanvasElement>('#board');
const context = canvas?.getContext('2d');
const score = document.querySelector('#score');
const best = document.querySelector('#best');
const status = document.querySelector('#status');
if (!canvas || !context || !score || !best || !status) {
  throw new Error('The page is missing part of the game');
}

const random = () => Math.random();
const board = createBoard(20, 20);
canvas.width = board.columns * CELL_SIZE;
canvas.height = board.rows * CELL_SIZE;

let session = createSession(board, random);
let bestScore = 0;
let timer: number | undefined;

function update(next: Session): void {
  const wasRunning = timer !== undefined;
  session = next;
  const running = session.phase === 'running' && session.game.status === 'playing';
  if (running && !wasRunning) {
    timer = window.setInterval(() => {
      update(tick(session, random));
    }, STEP_MS);
  } else if (!running && wasRunning) {
    window.clearInterval(timer);
    timer = undefined;
  }
  render();
}

/** Writes only on change, so screen readers are not told the same thing every step. */
function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

function render(): void {
  if (!context || !score || !best || !status) return;
  bestScore = Math.max(bestScore, session.game.score);
  drawGame(context, session.game, CELL_SIZE);
  setText(score, String(session.game.score));
  setText(best, String(bestScore));
  setText(status, statusText(session));
}

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const direction = keyDirection(event.key);
  if (direction) {
    event.preventDefault();
    update(steer(session, direction));
  } else if (event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) update(toggle(session, random));
  }
});

let touch: { x: number; y: number } | undefined;
canvas.addEventListener('pointerdown', (event) => {
  touch = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointerup', (event) => {
  if (!touch) return;
  const direction = swipeDirection(event.clientX - touch.x, event.clientY - touch.y);
  touch = undefined;
  update(direction ? steer(session, direction) : toggle(session, random));
});
canvas.addEventListener('pointercancel', () => {
  touch = undefined;
});

// A hidden tab should not play on without anyone watching.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) update(pause(session));
});

render();
