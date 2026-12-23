import { createTrainer, createWeights } from './ai/evolve';
import { createWatch, watchStep, type Champion } from './ai/watch';
import { createBoard } from './board';
import { drawChart, pointAt } from './chart';
import { keyDirection, swipeDirection } from './input';
import { drawGame } from './render';
import { createSession, pause, statusText, steer, tick, toggle, type Session } from './session';
import './style.css';
import type { Report, Request } from './worker';

const CELL_SIZE = 24;
const STEP_MS = 120;
/** How often the watched game is redrawn. The speed setting is the number of steps per frame. */
const FRAME_MS = 60;
const CHART = { width: 448, height: 160 };

function find<T extends Element>(selector: string, kind: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof kind)) throw new Error(`The page is missing ${selector}`);
  return element;
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw on a canvas');
  return context;
}

const canvas = find('#board', HTMLCanvasElement);
const context = contextOf(canvas);
const chart = find('#chart', HTMLCanvasElement);
const pen = contextOf(chart);
const score = find('#score', HTMLElement);
const best = find('#best', HTMLElement);
const status = find('#status', HTMLElement);
const reading = find('#reading', HTMLElement);
const training = find('#training', HTMLElement);
const watchButton = find('#watch-mode', HTMLButtonElement);
const playButton = find('#play-mode', HTMLButtonElement);
const trainButton = find('#train', HTMLButtonElement);
const restartButton = find('#restart', HTMLButtonElement);
const speed = find('#speed', HTMLSelectElement);

const random = () => Math.random();
const board = createBoard(20, 20);
canvas.width = board.columns * CELL_SIZE;
canvas.height = board.rows * CELL_SIZE;
chart.width = CHART.width;
chart.height = CHART.height;

let mode: 'watch' | 'play' = 'watch';
const bests = { watch: 0, play: 0 };

/** Writes only on change, so screen readers are not told the same thing every step. */
function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

// Watching the network learn.

const untrained = (): Champion => ({
  weights: createWeights(createTrainer(), random),
  generation: 0,
});

let champion = untrained();
let watch = createWatch(board, champion, random);
let history: Report[] = [];
let worker: Worker | undefined;
let isTraining = false;

function setTraining(on: boolean): void {
  if (on && !worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }: MessageEvent<Report>) => {
      history.push(data);
      champion = { weights: data.champion, generation: data.generation };
      renderChart();
    });
    worker.addEventListener('error', () => {
      setTraining(false);
      setText(reading, 'Training stopped because of an error.');
    });
  }
  isTraining = on;
  worker?.postMessage({ type: on ? 'start' : 'pause' } satisfies Request);
  setText(trainButton, on ? 'Pause training' : 'Start training');
  render();
}

function restart(): void {
  worker?.terminate();
  worker = undefined;
  history = [];
  champion = untrained();
  watch = createWatch(board, champion, random);
  bests.watch = 0;
  setTraining(false);
  renderChart();
}

function describe(report: Report): string {
  return `Generation ${report.generation}: best ${report.best.toFixed(0)}, average ${report.average.toFixed(0)} food on the training board. The network shown ate ${report.score.toFixed(0)} on the full board.`;
}

function renderChart(index = history.length - 1): void {
  drawChart(pen, history, CHART);
  const report = history[index];
  reading.textContent = report
    ? describe(report)
    : 'Food eaten per game on the small training board. No generations yet.';
}

window.setInterval(() => {
  if (mode !== 'watch' || document.hidden) return;
  for (let i = 0; i < Number(speed.value); i++) {
    watch = watchStep(watch, champion, random);
    bests.watch = Math.max(bests.watch, watch.run.game.score);
  }
  render();
}, FRAME_MS);

// Playing yourself.

let session = createSession(board, random);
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
  bests.play = Math.max(bests.play, session.game.score);
  render();
}

function watchStatus(): string {
  const who = watch.generation
    ? `The best network of generation ${watch.generation} is playing.`
    : 'An untrained network is playing.';
  return isTraining ? `${who} Training…` : who;
}

function render(): void {
  const game = mode === 'watch' ? watch.run.game : session.game;
  drawGame(context, game, CELL_SIZE);
  setText(score, String(game.score));
  setText(best, String(bests[mode]));
  setText(status, mode === 'watch' ? watchStatus() : statusText(session));
}

function setMode(next: typeof mode): void {
  if (next !== 'play') update(pause(session));
  mode = next;
  watchButton.setAttribute('aria-pressed', String(mode === 'watch'));
  playButton.setAttribute('aria-pressed', String(mode === 'play'));
  training.hidden = mode !== 'watch';
  canvas.classList.toggle('steerable', mode === 'play');
  render();
}

watchButton.addEventListener('click', () => {
  setMode('watch');
});
playButton.addEventListener('click', () => {
  setMode('play');
  // Otherwise space would press the button again instead of starting the game.
  playButton.blur();
});
trainButton.addEventListener('click', () => {
  setTraining(!isTraining);
});
restartButton.addEventListener('click', restart);

chart.addEventListener('pointermove', (event) => {
  const box = chart.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * CHART.width;
  renderChart(pointAt(x, history.length, CHART.width));
});
chart.addEventListener('pointerleave', () => {
  renderChart();
});

window.addEventListener('keydown', (event) => {
  if (mode !== 'play' || event.ctrlKey || event.metaKey || event.altKey) return;
  const direction = keyDirection(event.key);
  if (direction) {
    event.preventDefault();
    update(steer(session, direction));
  } else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    if (!event.repeat) update(toggle(session, random));
  }
});

let touch: { x: number; y: number } | undefined;
canvas.addEventListener('pointerdown', (event) => {
  if (mode !== 'play') return;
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

// A hidden tab should not play on without anyone watching. Training does go on.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) update(pause(session));
});

render();
renderChart();
