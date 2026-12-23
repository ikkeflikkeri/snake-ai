/** One tanh hidden layer, one output: the value of a move. */
export class Net {
  readonly w: Float64Array;
  readonly h: Float64Array;
  constructor(readonly inputs: number, readonly hidden: number, random: () => number) {
    this.w = new Float64Array((inputs + 1) * hidden + hidden + 1);
    this.h = new Float64Array(hidden);
    for (let i = 0; i < (inputs + 1) * hidden; i++) this.w[i] = (random() * 2 - 1) / Math.sqrt(inputs);
  }
  value(x: Float64Array, at: number): number {
    const { w, h, inputs, hidden } = this;
    let p = 0;
    const top = (inputs + 1) * hidden;
    let out = w[top + hidden]!;
    for (let j = 0; j < hidden; j++) {
      let s = 0;
      for (let i = 0; i < inputs; i++) s += w[p++]! * x[at + i]!;
      s += w[p++]!;
      const t = Math.tanh(s);
      h[j] = t;
      out += t * w[top + j]!;
    }
    return out;
  }
  /** trace = decay * trace + d value / d weights, for the input last given to value(). */
  trace(x: Float64Array, at: number, trace: Float64Array, decay: number): void {
    const { w, h, inputs, hidden } = this;
    const top = (inputs + 1) * hidden;
    let p = 0;
    for (let j = 0; j < hidden; j++) {
      const g = w[top + j]! * (1 - h[j]! * h[j]!);
      for (let i = 0; i < inputs; i++, p++) trace[p] = decay * trace[p]! + g * x[at + i]!;
      trace[p] = decay * trace[p]! + g; p++;
    }
    for (let j = 0; j < hidden; j++, p++) trace[p] = decay * trace[p]! + h[j]!;
    trace[p] = decay * trace[p]! + 1;
  }
}
