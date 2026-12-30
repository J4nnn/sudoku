import { Component, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { TuiButton, TuiRoot } from '@taiga-ui/core';
import { I18nService } from './core/i18n.service';
import { SeoService } from './core/seo.service';
import { Footer } from './shared/footer/footer';
import { Header } from './shared/header/header';

/** Root shell: Taiga root, skip link, sticky header, routed page, footer. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, TuiButton, TuiRoot, Header, Footer],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly i18n = inject(I18nService);
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');
  protected readonly t = this.i18n.t;

  constructor() {
    inject(SeoService);
    const router = inject(Router);
    afterNextRender(() => {
      const redirect = this.i18n.preferredRedirect();
      if (!redirect) return;
      const { queryParams, fragment } = router.parseUrl(router.url);
      void router.navigate([this.i18n.pathFor(redirect)], {
        queryParams,
        fragment: fragment ?? undefined,
        replaceUrl: true,
      });
    });
  }

  protected focusMain(): void {
    this.main()?.nativeElement.focus();
  }
}
