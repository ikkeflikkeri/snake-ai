/** A network with one hidden layer. Its weights are one flat list, so they are easy to evolve. */
export interface Shape {
  readonly inputs: number;
  readonly hidden: number;
  readonly outputs: number;
}

export function weightCount({ inputs, hidden, outputs }: Shape): number {
  // Every neuron also has a bias.
  return (inputs + 1) * hidden + (hidden + 1) * outputs;
}

export function activate(
  shape: Shape,
  weights: readonly number[],
  inputs: readonly number[],
): number[] {
  if (inputs.length !== shape.inputs || weights.length !== weightCount(shape)) {
    throw new RangeError('The inputs or weights do not fit the network');
  }
  let next = 0;
  const layer = (values: readonly number[], size: number): number[] =>
    Array.from({ length: size }, () => {
      let sum = 0;
      for (const value of values) sum += value * (weights[next++] ?? 0);
      return sum + (weights[next++] ?? 0);
    });
  const hidden = layer(inputs, shape.hidden).map(Math.tanh);
  return layer(hidden, shape.outputs);
}
