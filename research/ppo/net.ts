/** tanh, close enough and much quicker than Math.tanh. */
function squash(s: number): number {
  if (s > 3) return 1;
  if (s < -3) return -1;
  const q = s * s;
  return (s * (27 + q)) / (27 + 9 * q);
}

/** One tanh hidden layer, one output, flat weights, with Adam. */
export class Net {
  readonly w: Float64Array;
  readonly g: Float64Array;
  private readonly m: Float64Array;
  private readonly v: Float64Array;
  private readonly h: Float64Array;
  private b1 = 1;
  private b2 = 1;
  constructor(readonly n: number, readonly hidden: number, random: () => number, scale = 1) {
    const size = hidden * (n + 1) + hidden + 1;
    this.w = new Float64Array(size);
    this.g = new Float64Array(size);
    this.m = new Float64Array(size);
    this.v = new Float64Array(size);
    this.h = new Float64Array(hidden);
    for (let i = 0; i < hidden * (n + 1); i++) this.w[i] = ((random() * 2 - 1) * 1.7) / Math.sqrt(n);
    for (let i = hidden * (n + 1); i < size; i++) this.w[i] = ((random() * 2 - 1) * scale) / Math.sqrt(hidden);
  }
  value(x: Float64Array, off: number): number {
    const { n, hidden, w, h } = this;
    const top = hidden * (n + 1);
    let out = w[top + hidden]!;
    for (let j = 0, k = 0; j < hidden; j++, k += n + 1) {
      let s = w[k + n]!;
      for (let i = 0; i < n; i++) s += w[k + i]! * x[off + i]!;
      const a = squash(s);
      h[j] = a;
      out += a * w[top + j]!;
    }
    return out;
  }
  /** Adds d * d(output)/d(weights) to `into`, for the input last passed to `value`. */
  grad(x: Float64Array, off: number, d: number, into: Float64Array = this.g): void {
    const { n, hidden, w, h } = this;
    const top = hidden * (n + 1);
    for (let j = 0, k = 0; j < hidden; j++, k += n + 1) {
      const a = h[j]!;
      into[top + j]! += d * a;
      const back = d * w[top + j]! * (1 - a * a);
      for (let i = 0; i < n; i++) into[k + i]! += back * x[off + i]!;
      into[k + n]! += back;
    }
    into[top + hidden]! += d;
  }
  /** Adam, moving downhill on `g * scale`. */
  step(lr: number, g: Float64Array = this.g, scale = 1): void {
    this.b1 *= 0.9;
    this.b2 *= 0.999;
    const rate = (lr * Math.sqrt(1 - this.b2)) / (1 - this.b1);
    const { w, m, v } = this;
    for (let i = 0; i < w.length; i++) {
      const gi = g[i]! * scale;
      const mi = (m[i] = 0.9 * m[i]! + 0.1 * gi);
      const vi = (v[i] = 0.999 * v[i]! + 0.001 * gi * gi);
      w[i]! -= (rate * mi) / (Math.sqrt(vi) + 1e-8);
    }
  }
}
