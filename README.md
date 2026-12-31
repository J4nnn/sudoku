# Sudoku

Client-only web Sudoku ([sudoku.j4nn.dev](https://sudoku.j4nn.dev)): bilingual (EN/ES)
with light and dark themes. `/` and `/es` are prerendered to static HTML; puzzles are
generated or restored in the browser.

## Features

- Three difficulty levels (`easy`, `medium`, `hard`) graded by solving technique, not only clue count; hard puzzles never require guessing.
- Daily puzzle: the same one for everybody each day, with a streak for solving them in a row.
- Statistics: games won and best time per level, kept in the browser.
- Web Worker puzzle generation with a main-thread fallback.
- Pencil notes, auto-remove notes in peers, undo/redo, and hints.
- Error highlighting against the unique solution, and a full-but-wrong check even when highlighting is off.
- Elapsed timer that pauses when the tab is hidden.
- Bilingual EN/ES via the URL (`/` and `/es`).
- Light and dark themes (Gruvbox Material palettes), following the system until chosen.
- Full keyboard navigation and shortcuts.

## Stack

- Angular 22 (standalone, signals), prerendered to static HTML
- Taiga UI 5 (components, theming, icons)
- Jaini Purva (headings) and IBM Plex Sans (body), self-hosted via Fontsource
- Vitest via `ng test`, ESLint, Prettier
- Bun and Node, pinned with [mise](https://mise.jdx.dev); deployed on Vercel

## Getting started

```bash
mise trust
mise install    # installs bun and Node at the versions in mise.toml
mise run dev    # http://localhost:4200 (Spanish at /es)
```

Every `mise` task that needs dependencies runs `install` automatically.

## Tasks

| Task                    | Description                                                              |
| ----------------------- | ------------------------------------------------------------------------ |
| `mise run install`      | Install dependencies from the lockfile (`bun install --frozen-lockfile`) |
| `mise run dev`          | Start the local dev server                                               |
| `mise run format`       | Format source and config files with Prettier                             |
| `mise run format:check` | Check formatting with Prettier                                           |
| `mise run lint`         | Run ESLint and Angular template checks                                   |
| `mise run test`         | Run unit tests once with Vitest (`CI=1 bun run test`)                    |
| `mise run build`        | Build and prerender the app with `404.html`                              |
| `mise run check`        | Run `format:check`, `lint`, `test`, and `build` in order                 |

CI (`.github/workflows/ci.yml`) runs `mise run check`.

## Keyboard controls

| Key                                                  | Action                                          |
| ---------------------------------------------------- | ----------------------------------------------- |
| `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` | Move selection (clamps at grid edges)           |
| `Home` / `End`                                       | Jump to start / end of the current row          |
| `Ctrl+Home` / `Ctrl+End`                             | Jump to first / last cell                       |
| `1`–`9` (number row or numpad)                       | Enter digit (or toggle note in notes mode)      |
| `Shift+1`–`9`                                        | Enter in the opposite of the current notes mode |
| `Backspace` / `Delete` / `0`                         | Erase cell                                      |
| `N`                                                  | Toggle notes mode                               |
| `H`                                                  | Reveal a hint                                   |
| `Ctrl+Z` / `Cmd+Z`                                   | Undo                                            |
| `Ctrl+Shift+Z` / `Cmd+Shift+Z` / `Ctrl+Y`            | Redo                                            |

`N` and `H` need the focus on the board or the keypad.

## Architecture

The app is a static, client-only Angular app organized into five folders under `src/app/`:

```
src/app/
  core/       config, i18n, SEO, settings panel
  game/       rules in plain TypeScript: no Angular, no DOM
  state/      signal stores, localStorage, the puzzle Web Worker
  features/   play (the game page) and its presentational parts, settings, not-found
  shared/     header, footer
```

Dependencies point one way: `features -> state -> game`, with `core` shared across `features`,
`shared`, and `state`.

Data flows in a single loop: `worker -> store -> page -> board/keypad -> store -> localStorage`.
The Web Worker generates a puzzle and hands it to `GameStore`; the `play` page binds store signals
to `<app-board>` and `<app-keypad>` and forwards user events back to the store; state changes
are validated and persisted to `localStorage`.

See [docs/architecture.md](docs/architecture.md) for module contracts and game behavior, and
[docs/decisions.md](docs/decisions.md) for design decisions.

## Storage

All state is stored in browser `localStorage`:

- `sudoku:game` — current puzzle, values, notes, undo/redo stacks, hints used, elapsed seconds, and status (versioned JSON, validated on read).
- `sudoku:settings` — `highlightErrors`, `showTimer`, and `autoRemoveNotes`.
- `sudoku:stats` — games won and best time per level, and the daily puzzle's count, streak and last day solved.
- `lang-preference` — saved language (`en` or `es`); used when opening `/` (never redirects away from `/es`).
- `tuiDark` — Taiga UI's light/dark theme preference.

## Images for shared links

`public/og-en.png` and `public/og-es.png` are drawn by `bun run generate:og`. Run it after changing
the texts in `scripts/generate-og.ts` or the light palette, and commit the result.

## Tests

Unit tests use Vitest via `ng test` and live next to the files they test (`*.spec.ts`).

```bash
mise run test   # runs once (CI=1 bun run test)
bun run test    # watch mode
```

## Deployment

The Vercel project `sudoku` is connected to this repository: every push to `main` deploys to
production, and other branches get a preview. To deploy by hand, run `vercel deploy --prod`
from an up-to-date `main`.

## License

[MIT](LICENSE)
