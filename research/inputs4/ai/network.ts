/** A network with one hidden layer (or none) and one output. Its weights are one flat list. */
export interface Shape {
  readonly inputs: number;
  readonly hidden: number;
  readonly outputs: number;
}

export function weightCount({ inputs, hidden }: Shape): number {
  // Every neuron also has a bias. With no hidden layer the network is linear.
  return hidden === 0 ? inputs : (inputs + 1) * hidden + hidden + 1;
}

export function activate(shape: Shape, weights: readonly number[], inputs: ArrayLike<number>): number {
  const n = shape.inputs;
  let next = 0;
  if (shape.hidden === 0) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += inputs[i]! * weights[next++]!;
    return sum;
  }
  let out = 0;
  const top = (n + 1) * shape.hidden;
  for (let j = 0; j < shape.hidden; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += inputs[i]! * weights[next++]!;
    sum += weights[next++]!;
    out += Math.tanh(sum) * weights[top + j]!;
  }
  return out + weights[top + shape.hidden]!;
}
