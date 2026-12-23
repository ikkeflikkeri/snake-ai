import { describe, expect, it, vi } from 'vitest';
import { drawChart, pointAt, scaleTop, type Pen } from '../src/chart';

function pen() {
  return {
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
  } satisfies Pen;
}

const size = { width: 142, height: 116 };

describe('chart', () => {
  it('rounds the top of the scale up', () => {
    const top = (best: number) => scaleTop([{ best, average: 0 }]);
    expect([top(0), top(3), top(37), top(212)]).toEqual([1, 4, 40, 400]);
  });

  it('draws both lines from the first generation to the last', () => {
    const fake = pen();
    drawChart(
      fake,
      [
        { best: 10, average: 0 },
        { best: 20, average: 10 },
      ],
      size,
    );
    expect(fake.lineTo).toHaveBeenLastCalledWith(134, 8);
    expect(fake.fillText).toHaveBeenCalledWith('20', 4, 12);
  });

  it('finds the generation under the pointer', () => {
    expect(pointAt(50, 0, 142)).toBeUndefined();
    expect([pointAt(0, 5, 142), pointAt(84, 5, 142), pointAt(500, 5, 142)]).toEqual([0, 2, 4]);
  });

  it('shows a single generation', () => {
    const fake = pen();
    drawChart(fake, [{ best: 10, average: 5 }], size);
    expect(fake.lineTo).toHaveBeenLastCalledWith(38, 8);
  });
});
