import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SITE_CONFIG } from '../../core/config';
import { Footer } from './footer';

describe('Footer', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([{ path: 'es', children: [] }])],
    }).compileComponents();
  });

  async function render(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Footer);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the author portfolio link and built-with text in English', async () => {
    const el = await render('/');
    const link = el.querySelector<HTMLAnchorElement>('a.footer__link');
    expect(el.textContent).toContain('Made by');
    expect(el.textContent).toContain('Built with Angular and Taiga UI.');
    expect(link?.textContent).toContain(SITE_CONFIG.authorName);
    expect(link?.getAttribute('href')).toBe(`${SITE_CONFIG.portfolioUrl}/`);
  });

  it('links to the Spanish portfolio home on /es', async () => {
    const el = await render('/es');
    const link = el.querySelector<HTMLAnchorElement>('a.footer__link');
    expect(el.textContent).toContain('Hecho por');
    expect(el.textContent).toContain('Construido con Angular y Taiga UI.');
    expect(link?.getAttribute('href')).toBe(`${SITE_CONFIG.portfolioUrl}/es`);
  });
});
