# Architecture

A static, client-only Angular app. `/` (English) and `/es` (Spanish) are prerendered; the
puzzle itself is always created or restored in the browser.

```
src/app/
  core/       config, i18n, SEO (same approach as j4nn.dev)
  game/       rules in plain TypeScript: no Angular, no DOM
  state/      signal stores, localStorage, the puzzle Web Worker
  features/   play (the game page) and its presentational parts, not-found
  shared/     header, footer
```

Dependencies point one way: `features -> state -> game`. `core` is used by `features`,
`shared` and `state`.

## Contracts

These names and signatures are fixed; the pieces are built in parallel against them.
Shared types live in `src/app/game/model.ts`.

### Rules (`game/`)

```ts
// solver.ts
solve(grid: Grid): Grid | null;                        // null when there is no solution
countSolutions(grid: Grid, limit?: number): number;    // stops at limit, default 2
candidates(grid: Grid, cell: number): Notes;           // digits its peers allow; 0 if filled

// grader.ts — rates a puzzle by the techniques a person needs
grade(givens: Grid): Difficulty;

// generator.ts — `random` returns [0, 1), Math.random by default
generatePuzzle(difficulty: Difficulty, random?: () => number): Puzzle;

// daily.ts — days are 'YYYY-MM-DD' in the player's time zone
dailyPuzzle(day: string): Puzzle;                      // the same for everybody
dayOf(date: Date): string;

// hint.ts — which cell to reveal; null when nothing is left to fix
findHintCell(values: Grid, solution: Grid, preferred: number | null): number | null;

// game-state.ts — pure transitions; each returns the same object when nothing changes
createGame(puzzle: Puzzle): GameState;
enterDigit(state: GameState, cell: number, digit: Digit, autoRemoveNotes: boolean): GameState;
toggleNote(state: GameState, cell: number, digit: Digit): GameState;
eraseCell(state: GameState, cell: number): GameState;
revealCell(state: GameState, cell: number, autoRemoveNotes: boolean): GameState;   // a hint
undo(state: GameState): GameState;
redo(state: GameState): GameState;
tick(state: GameState, seconds: number): GameState;
wrongCells(state: GameState): ReadonlySet<number>;     // filled by the player, not the solution
isFull(state: GameState): boolean;
```

### State (`state/`)

```ts
// storage.ts — keys 'sudoku:game', 'sudoku:settings' and 'sudoku:stats'
// Versioned JSON, validated on read. Bad data and blocked storage read as null, never throw.

// puzzle-generator.ts
class PuzzleGenerator {
  generate(difficulty: Difficulty, day?: string): Promise<Puzzle>; // the daily one with a day
}

// settings.store.ts
class SettingsStore {
  readonly highlightErrors: Signal<boolean>; // default true
  readonly showTimer: Signal<boolean>; // default true
  readonly autoRemoveNotes: Signal<boolean>; // default true
  update(patch: Partial<Settings>): void;
}

// stats.store.ts
class StatsStore {
  readonly stats: Signal<Stats>;
  load(): void;
  record(game: GameState): boolean; // a game just won; true when it beat an earlier best time
  streakOn(today: string): number;
  solvedOn(day: string): boolean;
}

// game.store.ts
class GameStore {
  readonly phase: Signal<'idle' | 'generating' | 'playing' | 'won' | 'failed'>;
  readonly game: Signal<GameState | null>;
  readonly selected: Signal<number | null>;
  readonly notesMode: Signal<boolean>;
  readonly wrong: Signal<ReadonlySet<number>>; // empty when highlightErrors is off
  readonly remaining: Signal<Readonly<Record<Digit, number>>>; // 9 minus how many are placed
  readonly fullButWrong: Signal<boolean>;
  readonly canUndo: Signal<boolean>;
  readonly canRedo: Signal<boolean>;
  readonly generationFailed: Signal<boolean>; // an earlier game may still be in play
  readonly requested: Signal<GameRequest>; // the level, and day if daily, to retry
  readonly newBest: Signal<boolean>; // this win beat the level's best time
  start(): Promise<void>; // browser only: restore the saved game or make an easy one
  newGame(difficulty: Difficulty, day?: string): Promise<void>;
  select(cell: number | null): void;
  toggleNotesMode(): void;
  enter(digit: Digit, asNote?: boolean): void; // asNote defaults to notesMode
  erase(): void;
  undo(): void;
  redo(): void;
  hint(): void;
}
```

### Presentational parts (`features/play/`)

They take inputs, emit outputs and never inject a store.

```ts
// board/ — <app-board>
values: Grid; givens: Grid; notes: readonly Notes[]; selected: number | null;
wrong: ReadonlySet<number>; disabled: boolean;     // required inputs
cellSelect: number;                                // output

// keypad/ — <app-keypad>
remaining: Record<Digit, number>; notesMode: boolean; canUndo: boolean; canRedo: boolean;
disabled: boolean;
digit: Digit; undo; redo; erase; notesToggle; hint  // outputs

// settings-dialog/ — <app-settings-dialog>, the content of the settings dialog
settings: Settings; dark: boolean; lang: AppLang;
settingsChange: Partial<Settings>; darkChange: boolean; langChange: AppLang

// win-dialog/ — <app-win-dialog>
difficulty: Difficulty; elapsedSeconds: number; hintsUsed: number;
dailyStreak: number | null; newBest: boolean;
newGame: Difficulty; dismiss

// stats-dialog/ — <app-stats-dialog>
stats: Stats; streak: number;
```

## Behaviour

- **Given cells** never change. Every other cell can be edited until the game is won.
- **Entering a digit** replaces the value and clears the cell's own notes. Entering the digit
  the cell already holds clears it. With _auto-remove notes_ on, the digit also leaves the
  notes of its peers, in the same undo step.
- **Notes** can only be added to empty cells.
- **Hint** fills the selected cell if it is empty or wrong, otherwise the empty or wrong cell
  with the fewest candidates. It counts towards `hintsUsed`, and undoing it does not give it back.
- **Errors** are cells that differ from the solution. The puzzle has one solution, so that also
  covers every conflict.
- **Winning** means all 81 cells match the solution. A won game can't be edited, undone or
  redone, and the timer stops.
- **Daily puzzle** is a medium one seeded by the player's date. Choosing it while playing it keeps
  the game. A saved daily puzzle can be finished after its day.
- **Statistics** count a win once, in the tab where it happens. Only games without hints set a
  best time. Solving a daily puzzle again counts for nothing. The streak grows with each day in a
  row and ends when a whole day goes by without solving its puzzle.
- **Timer** runs only while the game is in play and the page is visible.
- **Two tabs** share one saved game. A tab takes over what the other one saves, so neither
  overwrites the other's moves.
- **N and H** only work with the focus on the board or the keypad (WCAG 2.1.4). The other keys
  work anywhere on the page, except in form fields and behind dialogs.
- **Difficulty** is about technique, not only the number of clues. Easy needs only singles and
  has plenty of clues; medium has fewer clues; hard can't be solved with singles alone.
- **Language** lives in the URL, as on j4nn.dev. The choice is saved, and `/` opens the saved
  language. Theme uses Taiga's own `tuiDark` key.
