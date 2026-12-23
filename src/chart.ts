/** A line chart of the training: the best and the average score of each generation. */
export interface Point {
  readonly best: number;
  readonly average: number;
}

/** The part of CanvasRenderingContext2D that the chart needs, so tests can fake it. */
export type Pen = Pick<
  CanvasRenderingContext2D,
  | 'clearRect'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'stroke'
  | 'fillText'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'font'
>;

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const SERIES = { best: '#3987e5', average: '#d95926' } as const;

const GRID = '#2b3644';
const TEXT = '#9aa7b4';
const LEFT = 34;
const PAD = 8;

/** A round number at or above the highest score, for the top of the scale. */
export function scaleTop(points: readonly Point[]): number {
  const highest = Math.max(1, ...points.map((point) => point.best));
  const unit = 10 ** Math.floor(Math.log10(highest));
  return [1, 2, 4, 5, 10].map((n) => n * unit).find((n) => n >= highest) ?? highest;
}

/** The generation under a horizontal position, as an index into the points. */
export function pointAt(x: number, points: number, width: number): number | undefined {
  if (points === 0) return undefined;
  const share = (x - LEFT) / (width - LEFT - PAD);
  return Math.round(Math.min(1, Math.max(0, share)) * (points - 1));
}

export function drawChart(pen: Pen, points: readonly Point[], { width, height }: Size): void {
  pen.clearRect(0, 0, width, height);
  const top = scaleTop(points);
  const x = (i: number) => LEFT + (i / Math.max(1, points.length - 1)) * (width - LEFT - PAD);
  const y = (score: number) => height - PAD - (score / top) * (height - 2 * PAD);

  pen.font = '12px system-ui, sans-serif';
  pen.lineWidth = 1;
  pen.strokeStyle = GRID;
  pen.fillStyle = TEXT;
  for (const score of [0, top / 2, top]) {
    pen.beginPath();
    pen.moveTo(LEFT, y(score));
    pen.lineTo(width - PAD, y(score));
    pen.stroke();
    pen.fillText(String(score), 4, y(score) + 4);
  }

  pen.lineWidth = 2;
  for (const series of ['average', 'best'] as const) {
    pen.strokeStyle = SERIES[series];
    pen.beginPath();
    points.forEach((point, i) => {
      if (i === 0) pen.moveTo(x(i), y(point[series]));
      // A single generation still shows, as a short dash.
      pen.lineTo(x(i) + (points.length === 1 ? 4 : 0), y(point[series]));
    });
    pen.stroke();
  }
}
