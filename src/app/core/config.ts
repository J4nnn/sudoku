import { AppLang, LANG_PATH } from './translations';

/**
 * Single source of truth for identity and URLs.
 * src/index.html hardcodes some of these for the prerendered shell (SEO tags,
 * JSON-LD) — change both together.
 */
export const SITE_CONFIG = {
  name: 'Sudoku',
  authorName: 'Janer Vega',
  siteUrl: 'https://sudoku.j4nn.dev',
  portfolioUrl: 'https://www.j4nn.dev',
} as const;

/** Size of the images that `scripts/generate-og.ts` draws for shared links. */
export const OG_IMAGE = { width: 1200, height: 630 } as const;

export function ogImagePath(lang: AppLang): string {
  return `/og-${lang}.png`;
}

/** The portfolio's page in the given language. */
export function portfolioUrlFor(lang: AppLang): string {
  return `${SITE_CONFIG.portfolioUrl}${LANG_PATH[lang]}`;
}

/**
 * Strips the hash/query and any trailing slashes from `path` and returns an absolute,
 * canonical URL under `SITE_CONFIG.siteUrl`. The root path always canonicalizes to '/'.
 */
export function toCanonicalUrl(path: string): string {
  const cleanPath = path.split('#')[0].split('?')[0].replace(/\/+$/, '');
  return `${SITE_CONFIG.siteUrl}${cleanPath || '/'}`;
}
