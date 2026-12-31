export type AppLang = 'en' | 'es';

export const LANGS: readonly AppLang[] = ['en', 'es'];

/** Route path prefix for each language: English lives at the root, Spanish under /es. */
export const LANG_PATH: Record<AppLang, string> = { en: '/', es: '/es' };

/** Strings for the shell (meta, header, footer, not-found). */
export interface Translations {
  meta: {
    title: string;
    description: string;
    /** Describes the image shown with a shared link. */
    imageAlt: string;
    locale: string;
  };
  header: {
    skipToContent: string;
    home: string;
    portfolio: string;
    portfolioLabel: string;
    settings: string;
    langSwitch: string;
    toLight: string;
    toDark: string;
  };
  footer: {
    madeBy: string;
    builtWith: string;
  };
  /** Read by screen readers after the text of links that open a new tab. */
  newTab: string;
  notFound: {
    title: string;
    message: string;
    back: string;
  };
}

export const translations: Record<AppLang, Translations> = {
  en: {
    meta: {
      title: 'Sudoku — play free in your browser',
      description:
        'Play free, distraction-free Sudoku in English and Spanish with pencil notes, hints, undo/redo, and light/dark themes.',
      imageAlt: 'A Sudoku board halfway through a game, next to the name of the site.',
      locale: 'en_US',
    },
    header: {
      skipToContent: 'Skip to main content',
      home: 'Sudoku, home',
      portfolio: 'Portfolio',
      portfolioLabel: 'Back to Janer Vega’s portfolio',
      settings: 'Open settings',
      langSwitch: 'Jugar en español',
      toLight: 'Switch to light theme',
      toDark: 'Switch to dark theme',
    },
    footer: {
      madeBy: 'Made by',
      builtWith: 'Built with Angular and Taiga UI.',
    },
    newTab: '(opens in a new tab)',
    notFound: {
      title: 'Page not found',
      message: 'There is nothing at this address.',
      back: 'Back to the game',
    },
  },
  es: {
    meta: {
      title: 'Sudoku — juega gratis en tu navegador',
      description:
        'Juega Sudoku gratis y sin distracciones en inglés y español con notas, pistas, deshacer/rehacer y tema claro/oscuro.',
      imageAlt: 'Un tablero de sudoku a mitad de partida, junto al nombre del sitio.',
      locale: 'es_CO',
    },
    header: {
      skipToContent: 'Ir al contenido principal',
      home: 'Sudoku, inicio',
      portfolio: 'Portafolio',
      portfolioLabel: 'Volver al portafolio de Janer Vega',
      settings: 'Abrir ajustes',
      langSwitch: 'Play in English',
      toLight: 'Cambiar a tema claro',
      toDark: 'Cambiar a tema oscuro',
    },
    footer: {
      madeBy: 'Hecho por',
      builtWith: 'Construido con Angular y Taiga UI.',
    },
    newTab: '(se abre en una pestaña nueva)',
    notFound: {
      title: 'Página no encontrada',
      message: 'No hay nada en esta dirección.',
      back: 'Volver al juego',
    },
  },
};
