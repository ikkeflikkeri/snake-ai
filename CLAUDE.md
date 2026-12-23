# snake-ai

A neural network learning to play snake, as a Vite + TypeScript browser app.

- Before committing, run `npm run check`. For UI changes also run `npm run test:e2e`.
- Keep game and network logic free of the DOM, with unit tests in `tests/`. `src/main.ts` only wires things together.
- TypeScript stays on 6.0 until typescript-eslint supports 7.
