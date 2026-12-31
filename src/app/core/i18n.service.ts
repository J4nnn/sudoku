import { DOCUMENT, Injectable, PLATFORM_ID, Signal, computed, effect, inject } from '@angular/core';
import { Location, isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AppLang, LANG_PATH, translations } from './translations';

const STORAGE_KEY = 'lang-preference';

/** Normalized path portion of a router URL (no query, no fragment, no trailing slash). */
export function pathnameFromUrl(url: string): string {
  const path = url.split(/[?#]/)[0];
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path || '/';
}

/** `/es` and anything under `/es/` is Spanish; every other path is English. */
export function langFromUrl(url: string): AppLang {
  const path = pathnameFromUrl(url);
  return path === '/es' || path.startsWith('/es/') ? 'es' : 'en';
}

/**
 * The language is part of the URL (`/` vs `/es`), so both versions are
 * prerendered as real HTML. This service derives the current language from the
 * router; it never decides it on its own.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Until the first navigation ends, router.url reads '/' whatever the address is. */
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.navigated ? this.router.url : inject(Location).path() },
  );

  readonly lang = computed(() => langFromUrl(this.currentUrl()));

  /** Whether the active URL is one of the prerendered home routes (`/` or `/es`). */
  readonly isHomeRoute = computed(() => {
    const path = pathnameFromUrl(this.currentUrl());
    return path === LANG_PATH.en || path === LANG_PATH.es;
  });

  readonly t = computed(() => translations[this.lang()]);

  /** Path of the home page in the current language, for in-page `[routerLink]`s. */
  readonly homePath = computed(() => this.pathFor(this.lang()));

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.lang();
    });
  }

  /** Picks the current language's entry from a per-feature dictionary. */
  localize<T>(dictionary: Record<AppLang, T>): Signal<T> {
    return computed(() => dictionary[this.lang()]);
  }

  /** URL of the home page in `lang`. */
  pathFor(lang: AppLang): string {
    return LANG_PATH[lang];
  }

  /** Remembers an explicit choice so `/` can reopen it. */
  rememberChoice(lang: AppLang): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Storage disabled (private mode, blocked cookies): the choice just isn't remembered.
    }
  }

  /**
   * Browser-only, on `/`: honors a saved `es` preference, stays on `en` when
   * saved as `en`, and falls back to the browser language when nothing is saved.
   * Never redirects away from `/es`.
   */
  preferredRedirect(): AppLang | null {
    if (!this.isBrowser || pathnameFromUrl(this.router.url) !== LANG_PATH.en) return null;
    let saved: string | null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
    if (saved === 'es') return 'es';
    if (saved === 'en') return null;
    return navigator.language.toLowerCase().startsWith('es') ? 'es' : null;
  }
}
