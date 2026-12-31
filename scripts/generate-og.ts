/**
 * Draws public/og-en.png and public/og-es.png, the images that chats and social networks show
 * with a shared link. Run it after changing the name, the texts below or the light palette:
 *
 *   bun run generate:og
 *
 * Colors come from the light theme in src/styles.scss. The fonts are the site's, but resvg only
 * reads static TrueType files and the @fontsource packages ship none, so they are downloaded from
 * Fontsource's CDN, at the versions in package.json, into node_modules/.cache/og-fonts.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { OG_IMAGE, SITE_CONFIG, ogImagePath } from '../src/app/core/config';
import { AppLang, LANGS } from '../src/app/core/translations';
import { dailyPuzzle } from '../src/app/game/daily';
import { SIZE } from '../src/app/game/model';

const ROOT = join(import.meta.dir, '..');
const FONT_CACHE_DIR = join(ROOT, 'node_modules/.cache/og-fonts');
const FONTS = [
  { name: 'jaini-purva', pkg: '@fontsource/jaini-purva', weight: 400 },
  { name: 'ibm-plex-sans', pkg: '@fontsource-variable/ibm-plex-sans', weight: 400 },
  { name: 'ibm-plex-sans', pkg: '@fontsource-variable/ibm-plex-sans', weight: 700 },
] as const;

const TEXTS: Record<AppLang, { tagline: string; features: readonly string[] }> = {
  en: {
    tagline: 'Play free in your browser',
    features: ['A new daily puzzle', 'Easy, medium and hard', 'Notes, hints and statistics'],
  },
  es: {
    tagline: 'Juega gratis en tu navegador',
    features: [
      'Un sudoku nuevo cada día',
      'Fácil, medio y difícil',
      'Notas, pistas y estadísticas',
    ],
  },
};

const { width, height } = OG_IMAGE;
const CELL = 54;
const BOARD = CELL * SIZE;
const BOARD_X = width - BOARD - 72;
const BOARD_Y = (height - BOARD) / 2;
const TEXT_X = 72;
/** Drawn as selected, on a digit that the player placed. */
const SELECTED = 40;

const styles = readFileSync(join(ROOT, 'src/styles.scss'), 'utf8');

/** The light palette comes first in the file, so the first match is the light value. */
function color(name: string): string {
  const match = new RegExp(`--gruvbox-${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(styles);
  if (!match) throw new Error(`Missing --gruvbox-${name} in src/styles.scss`);
  return match[1];
}

async function fontFiles(): Promise<string[]> {
  const { dependencies } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  mkdirSync(FONT_CACHE_DIR, { recursive: true });
  return Promise.all(
    FONTS.map(async ({ name, pkg, weight }) => {
      const version = dependencies[pkg];
      const path = join(FONT_CACHE_DIR, `${name}-${version}-latin-${weight}-normal.ttf`);
      if (!existsSync(path)) {
        const url = `https://cdn.jsdelivr.net/fontsource/fonts/${name}@${version}/latin-${weight}-normal.ttf`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status}`);
        writeFileSync(path, Buffer.from(await response.arrayBuffer()));
      }
      return path;
    }),
  );
}

/** A game in play, on a day that is past so it spoils nothing: the givens, and every other cell of the rest filled by the player. */
function board(): string {
  const { givens, solution } = dailyPuzzle('2026-01-01');
  const cells = solution.map((digit, cell) => {
    const x = (cell % SIZE) * CELL;
    const y = Math.floor(cell / SIZE) * CELL;
    const given = givens[cell] !== 0;
    const background =
      cell === SELECTED
        ? `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${color('yellow')}" fill-opacity="0.35" />`
        : '';
    if (!given && cell % 2 === 1) return background;
    return `${background}<text x="${x + CELL / 2}" y="${y + CELL / 2 + 11}" text-anchor="middle"
      font-size="31" font-weight="${given ? 700 : 400}"
      fill="${color(given ? 'fg1' : 'blue')}">${digit}</text>`;
  });
  const lines = Array.from({ length: SIZE - 1 }, (_, index) => index + 1)
    // Box borders last, over the thin lines.
    .sort((a, b) => Number(a % 3 === 0) - Number(b % 3 === 0))
    .map((line) => {
      const at = line * CELL;
      const box = line % 3 === 0;
      return `<path d="M${at} 0V${BOARD}M0 ${at}H${BOARD}" stroke="${color(box ? 'grey2' : 'bg5')}"
        stroke-width="${box ? 3 : 1.5}" />`;
    });
  return `<g transform="translate(${BOARD_X} ${BOARD_Y})">
    <rect width="${BOARD}" height="${BOARD}" rx="10" fill="${color('bg0')}" />
    ${cells.join('')}
    ${lines.join('')}
    <rect width="${BOARD}" height="${BOARD}" rx="10" fill="none" stroke="${color('grey2')}" stroke-width="3" />
  </g>`;
}

function image(lang: AppLang): string {
  const { tagline, features } = TEXTS[lang];
  const accents = ['yellow', 'green', 'blue'];
  const list = features.map((feature, index) => {
    const y = 382 + index * 46;
    return `<circle cx="${TEXT_X + 7}" cy="${y - 9}" r="7" fill="${color(accents[index])}" />
      <text x="${TEXT_X + 32}" y="${y}" font-size="28" fill="${color('fg0')}">${feature}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="IBM Plex Sans">
    <rect width="${width}" height="${height}" fill="${color('bg1')}" />
    <text x="${TEXT_X}" y="200" font-family="Jaini Purva" font-size="150" fill="${color('fg1')}">${SITE_CONFIG.name}</text>
    <rect x="${TEXT_X}" y="232" width="88" height="8" rx="4" fill="${color('accent')}" />
    <text x="${TEXT_X}" y="306" font-size="36" fill="${color('fg1')}">${tagline}</text>
    ${list.join('')}
    <text x="${TEXT_X}" y="550" font-size="30" font-weight="700" fill="${color('accent')}">${new URL(SITE_CONFIG.siteUrl).host}</text>
    ${board()}
  </svg>`;
}

const font = {
  fontFiles: await fontFiles(),
  loadSystemFonts: false,
  defaultFontFamily: 'IBM Plex Sans',
};
for (const lang of LANGS) {
  const png = new Resvg(image(lang), { font }).render().asPng();
  writeFileSync(join(ROOT, 'public', ogImagePath(lang)), png);
  console.log(`Wrote public${ogImagePath(lang)} (${(png.length / 1024).toFixed(0)} kB)`);
}
