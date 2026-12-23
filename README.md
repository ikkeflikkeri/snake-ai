# snake-ai

A neural network learning to play the snake game, in the browser.

The project is scaffolded: the page draws an empty board. The game and the network come next.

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

- `src/` app code
- `tests/` unit tests
- `e2e/` browser tests

## CI and deployment

Every pull request and every push to `main` runs CI. When CI passes on `main`, the site deploys to
GitHub Pages. In the repository settings, Pages must use **GitHub Actions** as its source. On a free
GitHub plan this needs a public repository.
