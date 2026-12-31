import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { SITE_CONFIG } from './config';
import { SeoService } from './seo.service';
import { translations } from './translations';

@Component({ template: '' })
class Blank {}

describe('SeoService', () => {
  let router: Router;
  let title: Title;
  let meta: Meta;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'es', component: Blank },
          { path: '**', component: Blank },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    title = TestBed.inject(Title);
    meta = TestBed.inject(Meta);
    TestBed.inject(SeoService);
  });

  afterEach(() => {
    document.head
      .querySelectorAll('link[rel="canonical"], link[rel="alternate"]')
      .forEach((el) => el.remove());
    meta.removeTag('name="robots"');
  });

  async function go(url: string): Promise<void> {
    await router.navigateByUrl(url);
    TestBed.tick();
  }

  it('sets English metadata, canonical and hreflang links on /', async () => {
    await go('/');

    expect(title.getTitle()).toBe(translations.en.meta.title);
    expect(meta.getTag('name="description"')?.content).toBe(translations.en.meta.description);
    expect(meta.getTag('property="og:url"')?.content).toBe(`${SITE_CONFIG.siteUrl}/`);
    expect(meta.getTag('property="og:locale"')?.content).toBe('en_US');
    expect(meta.getTag('property="og:locale:alternate"')?.content).toBe('es_CO');
    expect(meta.getTag('property="og:image"')?.content).toBe(`${SITE_CONFIG.siteUrl}/og-en.png`);
    expect(meta.getTag('property="og:image:alt"')?.content).toBe(translations.en.meta.imageAlt);
    expect(meta.getTag('name="twitter:image"')?.content).toBe(`${SITE_CONFIG.siteUrl}/og-en.png`);
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');
    expect(meta.getTag('name="robots"')).toBeNull();

    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG.siteUrl}/`,
    );
    expect(
      document.head.querySelector('link[rel="alternate"][hreflang="en"]')?.getAttribute('href'),
    ).toBe(`${SITE_CONFIG.siteUrl}/`);
    expect(
      document.head.querySelector('link[rel="alternate"][hreflang="es"]')?.getAttribute('href'),
    ).toBe(`${SITE_CONFIG.siteUrl}/es`);
    expect(
      document.head
        .querySelector('link[rel="alternate"][hreflang="x-default"]')
        ?.getAttribute('href'),
    ).toBe(`${SITE_CONFIG.siteUrl}/`);
  });

  it('switches metadata and canonical to Spanish on /es', async () => {
    await go('/es');

    expect(title.getTitle()).toBe(translations.es.meta.title);
    expect(meta.getTag('property="og:url"')?.content).toBe(`${SITE_CONFIG.siteUrl}/es`);
    expect(meta.getTag('property="og:image"')?.content).toBe(`${SITE_CONFIG.siteUrl}/og-es.png`);
    expect(meta.getTag('property="og:locale"')?.content).toBe('es_CO');
    expect(meta.getTag('property="og:locale:alternate"')?.content).toBe('en_US');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG.siteUrl}/es`,
    );
  });

  it('sets a localized 404 title, noindex, and clears canonical on unknown routes', async () => {
    await go('/');
    await go('/nope');

    expect(title.getTitle()).toBe(`${translations.en.notFound.title} — ${SITE_CONFIG.name}`);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelector('link[rel="alternate"]')).toBeNull();

    await go('/es/nope');
    expect(title.getTitle()).toBe(`${translations.es.notFound.title} — ${SITE_CONFIG.name}`);

    await go('/');
    expect(meta.getTag('name="robots"')).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG.siteUrl}/`,
    );
  });
});
