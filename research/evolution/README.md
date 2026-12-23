# Evolution

The network and inputs of `research/inputs`, trained differently:

1. Cross-entropy training on a 10x10 board instead of 20x20. The inputs do not depend on the board size.
2. Training games allow two boards' worth of steps (200) without food, not one.
3. The last 20% of the time is a playoff on 20x20 between the average network and the last 7 champions.
4. A training copy of the rules that changes one game in place, which is much faster.

Scored with 15 CPU seconds, training seeds 1 to 12:

| Games                               | Mean food | Seeds 1 to 12                                               |
| ----------------------------------- | --------- | ----------------------------------------------------------- |
| Default                             | **364.0** | 365 348 375 378 370 373 377 340 351 346 367 377             |
| Offset 5000000, 200 games (confirm) | **358.4** | 367 293 376 378 369 345 378 339 377 355 347 377             |

The most possible is 397.

## What the rounds showed (15 CPU seconds, 6 seeds unless noted)

- Same optimiser on 20x20 with no playoff: 321. With the small board and the playoff: 358.
- Longer patience in training added about 10. Patience 0.5 lost about 35.
- Board sizes 10, 12 and schedules of sizes were all within noise of each other. So were population
  (100 or 200), parents (12 or 25), games per network (1, 3 or 6), playoff share (12% to 40%) and
  hidden neurons (4, 8 or 12). No hidden layer lost about 25.
- A genetic algorithm did no better than cross-entropy.
