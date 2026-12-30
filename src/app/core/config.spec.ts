import { SITE_CONFIG, toCanonicalUrl } from './config';

describe('SITE_CONFIG', () => {
  it('uses the sudoku domain and portfolio link', () => {
    expect(SITE_CONFIG.name).toBe('Sudoku');
    expect(SITE_CONFIG.siteUrl).toBe('https://sudoku.j4nn.dev');
    expect(SITE_CONFIG.portfolioUrl).toBe('https://www.j4nn.dev');
  });
});

describe('toCanonicalUrl', () => {
  it('canonicalizes the root to a trailing slash', () => {
    expect(toCanonicalUrl('/')).toBe(`${SITE_CONFIG.siteUrl}/`);
    expect(toCanonicalUrl('')).toBe(`${SITE_CONFIG.siteUrl}/`);
  });

  it('drops hash, query and trailing slashes', () => {
    expect(toCanonicalUrl('/es/?a=1#b')).toBe(`${SITE_CONFIG.siteUrl}/es`);
  });
});
