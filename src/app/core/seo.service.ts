import { DOCUMENT, Injectable, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { OG_IMAGE, SITE_CONFIG, ogImagePath, toCanonicalUrl } from './config';
import { I18nService } from './i18n.service';
import { LANGS, LANG_PATH, translations } from './translations';

/**
 * Keeps <title>, description, canonical, Open Graph and hreflang in step with
 * the current route and language. Runs during prerendering, so each language's
 * HTML ships with its own tags. Injecting it (App does) is enough to start it.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly i18n = inject(I18nService);

  constructor() {
    effect(() => {
      const lang = this.i18n.lang();
      const { meta, notFound } = this.i18n.t();

      if (!this.i18n.isHomeRoute()) {
        this.title.setTitle(`${notFound.title} — ${SITE_CONFIG.name}`);
        this.meta.updateTag({ name: 'description', content: notFound.message });
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
        this.removeLinks('canonical');
        this.removeLinks('alternate');
        return;
      }

      const otherLang = lang === 'en' ? 'es' : 'en';
      const url = toCanonicalUrl(LANG_PATH[lang]);
      const image = `${SITE_CONFIG.siteUrl}${ogImagePath(lang)}`;

      this.title.setTitle(meta.title);
      this.meta.removeTag('name="robots"');
      this.meta.updateTag({ name: 'description', content: meta.description });
      this.meta.updateTag({ property: 'og:title', content: meta.title });
      this.meta.updateTag({ property: 'og:description', content: meta.description });
      this.meta.updateTag({ property: 'og:url', content: url });
      this.meta.updateTag({ property: 'og:locale', content: meta.locale });
      this.meta.updateTag({
        property: 'og:locale:alternate',
        content: translations[otherLang].meta.locale,
      });
      this.meta.updateTag({ property: 'og:image', content: image });
      this.meta.updateTag({ property: 'og:image:width', content: String(OG_IMAGE.width) });
      this.meta.updateTag({ property: 'og:image:height', content: String(OG_IMAGE.height) });
      this.meta.updateTag({ property: 'og:image:alt', content: meta.imageAlt });
      this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
      this.meta.updateTag({ name: 'twitter:title', content: meta.title });
      this.meta.updateTag({ name: 'twitter:description', content: meta.description });
      this.meta.updateTag({ name: 'twitter:image', content: image });
      this.meta.updateTag({ name: 'twitter:image:alt', content: meta.imageAlt });

      this.setLink('canonical', url);
      for (const l of LANGS) this.setLink('alternate', toCanonicalUrl(LANG_PATH[l]), l);
      this.setLink('alternate', toCanonicalUrl(LANG_PATH.en), 'x-default');
    });
  }

  private setLink(rel: string, href: string, hreflang?: string): void {
    const head = this.document.head;
    const selector = hreflang
      ? `link[rel="${rel}"][hreflang="${hreflang}"]`
      : `link[rel="${rel}"]:not([hreflang])`;
    let link = head.querySelector<HTMLLinkElement>(selector);
    if (!link) {
      link = this.document.createElement('link');
      link.rel = rel;
      if (hreflang) link.hreflang = hreflang;
      head.appendChild(link);
    }
    link.href = href;
  }

  private removeLinks(rel: string): void {
    this.document.head.querySelectorAll(`link[rel="${rel}"]`).forEach((el) => el.remove());
  }
}
