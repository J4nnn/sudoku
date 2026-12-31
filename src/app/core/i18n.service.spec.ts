import { Location } from '@angular/common';
import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { I18nService, langFromUrl, pathnameFromUrl } from './i18n.service';

@Component({ template: '' })
class Blank {}

describe('pathnameFromUrl', () => {
  it('strips query strings, fragments and trailing slashes', () => {
    expect(pathnameFromUrl('/')).toBe('/');
    expect(pathnameFromUrl('/#top')).toBe('/');
    expect(pathnameFromUrl('/es/')).toBe('/es');
    expect(pathnameFromUrl('/es?x=1#top')).toBe('/es');
    expect(pathnameFromUrl('/nope/')).toBe('/nope');
  });
});

describe('langFromUrl', () => {
  it('maps /es and anything under it to Spanish', () => {
    expect(langFromUrl('/es')).toBe('es');
    expect(langFromUrl('/es/')).toBe('es');
    expect(langFromUrl('/es/whatever')).toBe('es');
    expect(langFromUrl('/es?x=1#top')).toBe('es');
  });

  it('maps everything else to English', () => {
    expect(langFromUrl('/')).toBe('en');
    expect(langFromUrl('/espresso')).toBe('en');
    expect(langFromUrl('/en')).toBe('en');
  });
});

describe('I18nService', () => {
  let router: Router;
  let service: I18nService;

  function configure(platformId = 'browser'): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'es', component: Blank },
          { path: '**', component: Blank },
        ]),
        { provide: PLATFORM_ID, useValue: platformId },
      ],
    });
    router = TestBed.inject(Router);
    service = TestBed.inject(I18nService);
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('takes the language from the address before the first navigation ends', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(Location).go('/es?x=1#top');
    expect(TestBed.inject(Router).navigated).toBe(false);

    const early = TestBed.inject(I18nService);
    expect(early.lang()).toBe('es');
    expect(early.isHomeRoute()).toBe(true);
    TestBed.tick();
    expect(document.documentElement.lang).toBe('es');
  });

  it('derives lang, homePath, isHomeRoute, localize() and <html lang> from navigation', async () => {
    configure();
    const label = service.localize({ en: 'Hello', es: 'Hola' });

    await router.navigateByUrl('/');
    TestBed.tick();
    expect(service.lang()).toBe('en');
    expect(service.homePath()).toBe('/');
    expect(service.isHomeRoute()).toBe(true);
    expect(label()).toBe('Hello');
    expect(document.documentElement.lang).toBe('en');

    await router.navigateByUrl('/es');
    TestBed.tick();
    expect(service.lang()).toBe('es');
    expect(service.homePath()).toBe('/es');
    expect(service.isHomeRoute()).toBe(true);
    expect(label()).toBe('Hola');
    expect(document.documentElement.lang).toBe('es');

    await router.navigateByUrl('/unknown');
    TestBed.tick();
    expect(service.lang()).toBe('en');
    expect(service.isHomeRoute()).toBe(false);
  });

  it('remembers explicit language choices and ignores storage errors', () => {
    configure();
    service.rememberChoice('es');
    expect(localStorage.getItem('lang-preference')).toBe('es');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => service.rememberChoice('en')).not.toThrow();
  });

  it('redirects from / when saved preference is es, even for English browsers', async () => {
    configure();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    service.rememberChoice('es');

    await router.navigateByUrl('/');
    expect(service.preferredRedirect()).toBe('es');
  });

  it('stays on / when saved preference is en, even for Spanish browsers', async () => {
    configure();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-CO');
    service.rememberChoice('en');

    await router.navigateByUrl('/');
    expect(service.preferredRedirect()).toBeNull();
  });

  it('uses browser language when nothing is saved, and never redirects away from /es', async () => {
    configure();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-CO');

    await router.navigateByUrl('/#main');
    expect(service.preferredRedirect()).toBe('es');

    await router.navigateByUrl('/nope');
    expect(service.preferredRedirect()).toBeNull();

    await router.navigateByUrl('/es');
    expect(service.preferredRedirect()).toBeNull();

    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    await router.navigateByUrl('/');
    expect(service.preferredRedirect()).toBeNull();
  });

  it('returns null on storage errors or SSR', async () => {
    configure();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await router.navigateByUrl('/');
    expect(service.preferredRedirect()).toBeNull();

    TestBed.resetTestingModule();
    configure('server');
    await router.navigateByUrl('/');
    expect(service.preferredRedirect()).toBeNull();
  });
});
