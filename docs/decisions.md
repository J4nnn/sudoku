# Decisions

- Same stack as the portfolio (Angular 22, Taiga UI 5, bun, prerendered) so both are maintained the same way.
- Difficulty is graded by technique, not by clue count alone; easy needs only singles with at least 36 clues and 6 simultaneous openings, medium needs only singles with fewer clues or a bottleneck, and hard requires eliminations (locked candidates, pairs, triples, X-wing, swordfish) and never needs guessing (`game/grader.ts`, `game/generator.ts`).
- Generation runs in a Web Worker, with a main-thread fallback where workers don't exist.
- Errors are compared with the solution, since it is unique; a full but wrong board always says so, even with error highlighting off, without pointing at the cell.
- Hints reveal a digit, count in the result, and undoing one doesn't give it back.
- A won game is locked; the win dialog only opens at the moment of winning, not when a finished game is restored.
- The day seeds the generator, so everybody gets the same daily puzzle without a server. A change to the generator changes the puzzles; `daily.spec.ts` pins one to make that visible.
- The daily puzzle is always medium, and its day is the player's own, not UTC: it changes at their midnight.
- Statistics stay in the browser: no accounts, and clearing the site data loses them.
- The timer pauses in hidden tabs; there is no pause button.
- The first visit starts an easy game right away.
- Theme setting is light or dark; until chosen it follows the system.
- Language lives in the URL; `/` opens the saved language, `/es` is never redirected.
- Settings belong to the shell, so they work on the 404 page and stay open while the language changes.
- `vercel.json` lists routes explicitly so unknown URLs answer 404.
- The images for shared links, one per language, are committed (`public/og-*.png`) instead of drawn on every build; `bun run generate:og` draws them from the light palette, the fonts and the game's own generator.
- The settings dialog ships in the main bundle (7 kB compressed). Loaded on demand, a failed download left the game without a keyboard until reload; the bundle warning went from 600 to 700 kB for it.
- `N` and `H` need the focus on the board or the keypad, but digits work anywhere on the page once a cell is selected: they do nothing without one and can be undone.
