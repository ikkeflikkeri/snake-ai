/** A network with one hidden layer and one output. Its weights are one flat list, easy to evolve. */
export interface Shape {
  readonly inputs: number;
  readonly hidden: number;
}

export function weightCount({ inputs, hidden }: Shape): number {
  // Every neuron also has a bias.
  return (inputs + 1) * hidden + hidden + 1;
}

/** An element of a list whose length has already been checked. */
export function at(list: ArrayLike<number>, i: number): number {
  return list[i] ?? 0;
}

export function activate(
  shape: Shape,
  weights: ArrayLike<number>,
  inputs: ArrayLike<number>,
): number {
  if (inputs.length !== shape.inputs || weights.length !== weightCount(shape)) {
    throw new RangeError('The inputs or weights do not fit the network');
  }
  // The weights of the output neuron come after those of the hidden layer.
  const top = (shape.inputs + 1) * shape.hidden;
  let next = 0;
  let output = at(weights, top + shape.hidden);
  for (let j = 0; j < shape.hidden; j++) {
    let sum = 0;
    for (let i = 0; i < shape.inputs; i++) sum += at(inputs, i) * at(weights, next++);
    sum += at(weights, next++);
    output += Math.tanh(sum) * at(weights, top + j);
  }
  return output;
}
