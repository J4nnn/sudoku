# CLAUDE.md

Guidance for AI agents working in this repository. Read this before editing.
See `docs/architecture.md` for the module layout, contracts, and game behavior.

## What this is

Client-only web Sudoku at `https://sudoku.j4nn.dev`. Angular 22, standalone components,
**Taiga UI 5** as the UI layer, light and dark themes, bilingual EN/ES via the URL.
`/` and `/es` are prerendered to static HTML and deployed to Vercel; puzzles are always
generated or restored in the browser.

## Commands

Package manager is **bun**. Tools are pinned in `mise.toml` (`bun = "1.5.0"`,
`node = "26.15.1"`). Keep `packageManager` in `package.json` in sync.

```bash
mise run install       # bun install --frozen-lockfile
mise run dev           # ng serve -> http://localhost:4200 (/es for Spanish)
mise run build         # prerenders / and /es to dist/sudoku/browser, adds 404.html
mise run test          # vitest once (CI=1 bun run test)
mise run lint          # eslint (type-aware) + angular-eslint template a11y rules
mise run format:check  # prettier check
mise run check         # format:check -> lint -> test -> build
```

- Every mise task that needs dependencies depends on `install`.
- CI (`.github/workflows/ci.yml`) runs `mise run check`.
- `.husky/pre-commit` runs `lint-staged` (Prettier on staged files).

## AI tooling

`AGENTS.md` is a symlink to this file so Codex and Antigravity read the same rules.

- **Taiga UI MCP** (`@taiga-ui/mcp@0.4.1`, `https://taiga-ui.dev/llms-full.txt`) is
  configured in `.mcp.json` and auto-approved in `.claude/settings.json`.
- **Taiga skills** (`taiga-ui`, `taiga-ui-setup`) live in `.agents/skills/` and are
  symlinked from `.claude/skills/`, pinned in `skills-lock.json`.

## Dependencies are pinned

Every version in `package.json` is exact (no `^`/`~`), and `bunfig.toml` sets
`exact = true`. Upgrade `@angular/*` packages together and respect peer ranges.

## Invariants

- **Prerendering.** `/` and `/es` render in Node at build time; `**` uses client
  rendering (`index.csr.html`, copied to `404.html`). Guard `window`, `localStorage`,
  `navigator`, workers, and timers with `isPlatformBrowser(inject(PLATFORM_ID))` or
  `afterNextRender`.
- **i18n in the URL.** English is `/`, Spanish is `/es`. `I18nService` derives `lang`
  from the router. At `/`, a saved `localStorage['lang-preference']` of `es` redirects
  to `/es`; `en` stays; nothing saved falls back to the browser language. Never redirect
  away from `/es`. No user-visible strings in templates; EN and ES for all.
- **Taiga first.** Use real Taiga components/directives/appearances and query the MCP
  or skills before writing `Tui*` APIs. Icons come from `angular.json` globs into
  `assets/taiga-ui/icons`.
- **Tokens & themes.** Gruvbox Material palettes live in `src/styles.scss`. Use only
  `--tui-*` tokens in components; never hardcode colors. Theme uses `TUI_DARK_MODE`
  (`localStorage['tuiDark']`). Keep the pre-bootstrap theme script in `src/index.html`.
- **Motion.** Respect `prefers-reduced-motion` (global rule in `src/styles.scss`).
- **SEO.** Keep `SITE_CONFIG`, `src/index.html`, and `public/sitemap.xml` in sync.

- **Vercel.** `vercel.json` spells out `routes` on purpose. Vercel detects Angular and appends a
  catch-all to `index.html` that answers unknown URLs with a 200; the explicit last route
  comes before it and serves `404.html` with a real 404.

## Code conventions

- Standalone components, `inject()` over constructors, OnPush default (omit unless needed).
- No `.component` suffix (`header.ts` exports `class Header`).
- Built-in control flow (`@if`, `@for`) and signals (`signal`, `computed`, `toSignal`).
- Prettier: 100 columns, single quotes, Angular HTML parser.
- Conventional commits, English, subject line only, no body, no co-author trailers.
