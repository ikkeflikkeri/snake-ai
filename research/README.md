# Training research

Working files for comparing learning methods. This folder is not part of the app and will be removed
before the pull request.

## The score

Train for 120 CPU seconds on one core, then take the mean food eaten over 100 new games on a 20x20
board (the game also ends after 800 steps without food). The official score is the average over
training seeds 1, 2 and 3.

```sh
research/bench.sh research/inputs 1          # seed 1, 120 s
research/bench.sh research/inputs 1 120 5000000 200   # other evaluation games, to confirm a result
```

Rules: pure TypeScript that can run in a Web Worker, unchanged game rules, and the learned network
makes the decisions (no hand-coded solver, planner or rule that picks or vetoes moves). A candidate
must not start work that overruns its budget; check `trainCpu` in the output.

A candidate is a folder with `candidate.ts` exporting `train(budget)`, which returns a policy, plus
its own copies of `board.ts` and `game.ts`.

## Round 1 (as reported by the research agents, not re-checked)

| Folder      | What it is                                          | Seeds 1 / 2 / 3       | Average |
| ----------- | --------------------------------------------------- | --------------------- | ------- |
| `inputs`    | One shared network scores each move, bitboard fill  | 347.7 / 345.2 / 292.2 | **328** |
| `gradient`  | TD(lambda) value network with Adam                  | 240.9 / 151.4 / 202.9 | 198     |
| `optimiser` | CEM, fast simulation, playoff for the final network | 134.6 / 112.0 / 104.1 | 117     |
| `baseline`  | The first network                                   | not run               | 27-31 (one seed, 30-60 s) |

The evaluation seeds are fixed and were visible while tuning, so confirm the best with another offset.
