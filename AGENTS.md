# AGENTS.md

## Project purpose

Ongdu is a browser-based, single-human-vs-AI implementation of a 2–6 player, three-layer card game inspired by Chinese poker. Players arrange nine cards into top, middle, and bottom three-card layers; the layers must be ordered from weakest to strongest, except in a special hand (Single Color, three Jokers, four of a kind or a Boom). The canonical product rules are in `spec/ongdu.md`. When behavior, UI copy, and the spec disagree, inspect the current implementation and clarify the intended rule before changing scoring.

The application is a Next.js 16 App Router project using React 19, TypeScript in strict mode, and Tailwind CSS 4. Game state and gameplay run client-side. There is no application server or game-state persistence.

## Architecture and directory map

- `app/page.tsx`: top-level game state machine. It creates players and hands, coordinates the discard/arrangement/scoring phases, dispatches AI work, rotates the starting player, and starts the next round.
- `app/layout.tsx`, `app/globals.css`: root metadata, local fonts (files, sources and licenses in `app/fonts/`), Tailwind import, global theme, and shared animations/styles.
- `app/helper/page.tsx`: standalone `/helper` tool for entering 9 or 10 cards and comparing expected-value arrangements.
- `components/`: game UI. `GameLobby` collects setup, `GameTable` renders active play, `HandArrangement` manages placement and suggestions, `ScoreDisplay` renders results, and `Card` is the shared card renderer.
- `lib/types.ts`: shared cards, players, arrangements, phases, scores, and hand-ranking types.
- `lib/game-logic.ts`: deck creation/shuffling, hand evaluation, layer validation, pairwise scoring, special hands, and cash updates. This is the central rules module.
- `lib/round.ts`: AI arrangements, which start when arranging begins, and the step that scores a round once and moves to the results or game over.
- `lib/score-summary.ts`: the round from the human player's side, for `ScoreDisplay`. Its points come from `compareArrangements` and the round scores.
- `lib/discard.ts`: which 6-player discard is shown face-up while hands are arranged. The AI does not use it.
- `lib/ai.ts`: difficulty selection and AI arrangement/discard entry points.
- `lib/expected-value.ts`: sampling and the net-points search (points won minus points lost) used by Medium, Hard, Best Hand, the helper page, and every level when a special hand is possible.
- `lib/ai.worker.ts`, `lib/ai-worker-client.ts`, `lib/use-ai-worker.ts`: Web Worker protocol, request handling (timeout, restart, cancel) and React hook that keep expensive AI searches off the browser main thread.
- `lib/ai-fallback.ts`: legal arrangement and discard used when an AI request fails, so the round can finish.
- `scripts/experiment.ts`, `scripts/experiment-types.ts`: Node CLI for comparing hard and easy AI strategies and writing CSV results.
- `spec/ongdu.md`: detailed gameplay specification. `README.md` is the user-facing overview and setup guide.
- `public/`: stock static assets. Root configuration lives in `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, and `postcss.config.mjs`.

## Prerequisites and local commands

The repository uses npm and commits `package-lock.json`. No Node version is pinned in the repository; use a Node/npm version supported by Next.js 16.

```bash
npm ci                 # reproducible install from package-lock.json
npm run dev            # development server at http://localhost:3000
npm run lint           # ESLint: Next core-web-vitals + TypeScript rules
npm test               # all tests that need no download (Node 22.18+)
npm run build          # production compilation and Next checks
npm start              # serve an existing production build
npm run experiment     # run the default AI simulation; writes experiment-results.csv
```

The experiment runner accepts `--players=2|4|6|all`, `--split=half|solo|all`, `--games=N`, `--rounds=N`, and `--output=PATH`. Use a small run while iterating, for example:

```bash
npm run experiment -- --players=2 --split=solo --games=2 --rounds=5 --output=/tmp/ongdu-results.csv
```

Generated experiment CSV files are not currently ignored; do not accidentally commit them.

## Testing and quality checks

Tests live in `tests/*.test.mjs` and use Node's built-in runner (Node 22.18+). For every change, run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build`. CI (`.github/workflows/ci.yml`) runs the same four on pull requests and on pushes to `main`.

- `tests/rules.test.mjs` is the readable list of rules: hands, special hands, fouls, matchups, cash, bankruptcy and dealing. Entries marked "current behaviour, not confirmed" record what the code does today, not a settled rule.
- `tests/three-card-hands.test.mjs` compares all 26,235 three-card hands with `tests/snapshots/three-card-hands.txt`. After changing a hand rule on purpose, run `npm run test:update-hands` and review the diff before committing it.
- `tests/round.test.mjs` covers the AI being early, late, failing or cancelled, and scoring once. The React wiring in `app/page.tsx` is not covered.
- `tests/random-deals.test.mjs` checks dealing, legal arrangements and zero-sum scoring over seeded random deals.
- `tests/support/load-typescript.mjs` compiles `lib/` modules for tests. Reuse it instead of adding another loader.
- `tests/card-recognition-images.test.mjs` can download OCR data, so `npm test` and CI leave it out. Run it with `npm run test:ocr-images`.

AI quality, the wiring of the round flow in React and UI components have no automated tests; do not imply coverage that does not exist.

Manually exercise the affected paths:

- `/`: start 2-player and 6-player games, arrange/confirm a hand, let AI finish, inspect scoring, and continue a round. In a 6-player game, verify the rotating starting player receives 10 cards and discards one.
- `/helper`: try both typed and picker input, nine-card suggestions, and ten-card discard analysis.

AI and EV behavior is randomized through shuffling and sampling, so compare invariants and aggregate results rather than expecting identical arrangements on every run. Keep expensive AI calculations in the worker and check that the UI stays responsive.

## Coding conventions

- Keep TypeScript strict and use the shared domain types from `lib/types.ts`. Avoid `any` and preserve nullability in arrangement slots.
- Use the `@/` alias for application imports. Components and pages use default exports; reusable library functions use named exports.
- Add `'use client'` only to modules that require state, effects, browser APIs, or event handlers. The game currently depends heavily on client-side APIs.
- Follow the existing functional React style: hooks, immutable array/object updates, typed props, and small event callbacks. Never mutate `GameState`, players, hands, or arrangements in place.
- Styling is utility-first Tailwind in JSX, with shared/global effects in `app/globals.css`. Reuse `Card` and established slate/amber/rose/emerald visual patterns rather than duplicating card markup.
- Preserve stable, unique card IDs. `evaluateHand` memoizes by sorted card IDs, and deck-removal logic also normalizes IDs.
- Comments should explain game rules, performance choices, or non-obvious constraints, not restate code. Existing files vary between single and double quotes; follow the file being edited because no formatter is configured.

## Rules, AI, and scoring workflow

Treat changes to rules as cross-cutting. A hand-ranking or Joker change may need coordinated updates in:

1. `spec/ongdu.md` and user-visible descriptions;
2. `HandType`, evaluations, comparisons, point values, fouls, and special hands in `lib/types.ts` and `lib/game-logic.ts`;
3. arrangement scoring in `lib/ai.ts`;
4. net-points search and special-hand ranking in `lib/expected-value.ts`;
5. helper/score UI text and rendering.

`findBestArrangementByDifficulty` in `lib/ai.ts` picks the search: Easy uses the exhaustive `findBestArrangement` in the same file, while Medium and Hard use the net-points search in `lib/expected-value.ts` (`rankLayouts`, `rankDiscards`). Best Hand (`findBestHand`, with its own `best-hand` worker request) and the helper use Hard's search. Medium imagines careless opponents and Hard capable ones; that difference, not the sample count, keeps the levels apart. A hand that can be played as a special hand takes a shared path at every level and in the helper (`rankSpecialHandLayouts`, `rankSpecialHandDiscards`), which always ranks against capable opponents. When discarding, the hand worth more is kept, so a 15-point Boom is preferred to Single Color even though Single Color beats it when they meet. Special hands are detected only in `lib/game-logic.ts`; `getDealtSpecialHand` names the ones that need no arranging.

Important current invariants include a 55-card deck, exactly three cards per layer, `top <= middle <= bottom`, a 10-point foul, special hands ranked Single Color > three Jokers > four of a kind > Boom and paying their own points (at least 10 from a foul), special hands never fouling whatever their layer order (`isFoul`, not `validateArrangement`, decides fouls), pairwise zero-sum cash changes, and game end when any player reaches zero or less. One Joker can complete a same-suit J-Q-K, which ranks below three of a kind with Jokers, and takes the suit of the other two cards for the same-suit bonus; two Jokers always make three of a kind. Jokers do not count towards four of a kind and rule out a Boom. The three Jokers (`red-joker`, `black-joker`, `red-black-joker`, stored in `Card.suit`) are equal in every layer; their color matters only for Single Color. Some internal names still say "wild"; player-facing text must say Joker. Use the implementation and spec together when resolving edge cases.

Worker requests are correlated by generated IDs and return promises. If adding a worker operation, update the request/response unions and handler in `lib/ai.worker.ts` together with `lib/ai-worker-client.ts`, which sends requests and rejects or cleans up outstanding work on errors, timeout, cancel and unmount. The hook only creates and disposes the client.

## Environment and deployment

The app needs no environment variables and sends no player data anywhere. The only thing it saves is the language choice, in `localStorage`. `.env*` is ignored; keep credentials out of Git.

CI runs checks only and does not deploy. No hosting configuration is checked in. Production is the standard `npm run build` followed by `npm start`. Do not claim a specific deployment provider based only on the default Next.js/Vercel ignore entries and assets.

## Practical cautions

- Preserve the client-only design unless a task explicitly introduces server authority or persistence. Reloading the page currently resets the game.
- `crypto.getRandomValues` is used by the shared shuffle code and must work in both browser play and the Node experiment environment.
- Medium/hard AI sampling counts directly affect latency; benchmark the browser worker and run a small experiment before increasing them.
- Avoid broad refactors of rule logic without regression coverage. Small ranking changes can alter validation, AI search, scoring, special hands, and simulations simultaneously.
- Check `git status` before and after work. Preserve unrelated user changes and do not commit generated `.next`, environment files, or experiment output.
