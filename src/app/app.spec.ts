import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideTaiga()],
    }).compileComponents();
  });

  async function render(url: string) {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('renders the skip link, header, play title and footer', async () => {
    const { el } = await render('/');
    expect(el.querySelector('a.skip-link')?.getAttribute('href')).toBe('/#main');
    expect(el.querySelector('main#main')).not.toBeNull();
    expect(el.querySelector('app-header')?.textContent).toContain('Sudoku');
    expect(el.querySelector('h1.section__title')?.textContent).toContain('Sudoku');
    expect(el.querySelector('app-footer')?.textContent).toContain('Janer Vega');
  });

  it('offers Spanish from the English page and vice versa', async () => {
    const { fixture, el } = await render('/');
    expect(el.querySelector('a[hreflang]')?.getAttribute('href')).toBe('/es');
    expect(document.documentElement.lang).toBe('en');

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    expect(el.querySelector('a[hreflang]')?.getAttribute('href')).toBe('/');
    expect(document.documentElement.lang).toBe('es');
  });

  it('shows the localized not-found page for unknown paths', async () => {
    const { fixture, el } = await render('/nope');
    expect(el.textContent).toContain('Page not found');

    await TestBed.inject(Router).navigateByUrl('/es/nope');
    await fixture.whenStable();
    expect(el.textContent).toContain('Página no encontrada');
  });

  it('keeps unknown addresses even with a saved language', async () => {
    localStorage.setItem('lang-preference', 'es');
    await render('/nope');
    expect(TestBed.inject(Router).url).toBe('/nope');
  });

  it('redirects / to the saved language', async () => {
    localStorage.setItem('lang-preference', 'es');
    const { fixture } = await render('/');
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/es');
  });
});
