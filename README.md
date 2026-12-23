# snake-ai

A neural network learning to play the snake game, in the browser.

Press **Start training** and watch it learn. The training runs in a Web Worker: each generation, 100
variations of the network play three games each on a small 10×10 board, and the next generation is
drawn around the 12 best (the cross-entropy method). The strongest network on the full 20×20 board is
the one you watch. The network has 7 inputs, 8 hidden neurons and 1 output. It scores each
of the three moves on its own, from what that move would lead to, and the snake takes the best one.

You can also play yourself. Steer with the arrow keys or WASD, or swipe on the board. Space or a tap pauses, resumes and starts a
new game.

## Getting started

Needs Node 26 (see `.nvmrc`).

```sh
npm ci
npm run dev
```

## Scripts

| Command            | What it does                                               |
| ------------------ | ---------------------------------------------------------- |
| `npm run dev`      | Start the dev server                                       |
| `npm run check`    | Format check, lint, type check, tests with coverage, build |
| `npm run test:e2e` | Browser test against the production build                  |
| `npm run format`   | Format all files                                           |

Before the first `test:e2e`, run `npx playwright install chromium`.

## Layout

- `src/` app code, with the network and its training in `src/ai/`
- `tests/` unit tests
- `e2e/` browser tests

## CI and deployment

Every pull request and every push to `main` runs CI. When CI passes on `main`, the site deploys to
GitHub Pages. In the repository settings, Pages must use **GitHub Actions** as its source. On a free
GitHub plan this needs a public repository.
