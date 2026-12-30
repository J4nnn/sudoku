import { isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, PLATFORM_ID, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { TuiButton, TuiRoot } from '@taiga-ui/core';
import { Observable, filter, of, take } from 'rxjs';
import { I18nService } from './core/i18n.service';
import { SeoService } from './core/seo.service';
import { SettingsPanel } from './core/settings-panel';
import { Settings } from './features/settings/settings';
import { Footer } from './shared/footer/footer';
import { Header } from './shared/header/header';

/** Root shell: Taiga root, skip link, sticky header, routed page, footer. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, TuiButton, TuiRoot, Header, Footer, Settings],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly i18n = inject(I18nService);
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');
  protected readonly t = this.i18n.t;
  protected readonly settingsOpen = inject(SettingsPanel).open;

  constructor() {
    inject(SeoService);
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const router = inject(Router);
    // Until the first navigation ends, router.url reads '/' whatever the address is.
    const settled: Observable<unknown> = router.navigated
      ? of(true)
      : router.events.pipe(filter((event) => event instanceof NavigationEnd));
    settled.pipe(take(1), takeUntilDestroyed()).subscribe(() => {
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
