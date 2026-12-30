import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { NotFound } from './not-found';

@Component({ template: '' })
class Blank {}

describe('NotFound', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'es', component: Blank },
          { path: '**', component: Blank },
        ]),
        provideTaiga(),
      ],
    }).compileComponents();
  });

  async function render(url: string): Promise<HTMLElement> {
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(NotFound);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the English 404 heading, message and home link', async () => {
    const el = await render('/nope');
    expect(el.querySelector('section')?.getAttribute('aria-labelledby')).toBe('not-found-title');
    expect(el.querySelector('h1#not-found-title')?.textContent).toContain('Page not found');
    expect(el.textContent).toContain('There is nothing at this address.');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/');
  });

  it('renders the Spanish 404 copy and /es home link under /es/*', async () => {
    const el = await render('/es/nope');
    expect(el.querySelector('h1#not-found-title')?.textContent).toContain('Página no encontrada');
    expect(el.textContent).toContain('No hay nada en esta dirección.');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/es');
  });
});
