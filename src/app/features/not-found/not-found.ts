import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { I18nService } from '../../core/i18n.service';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TuiButton],
  template: `
    <section class="section" aria-labelledby="not-found-title">
      <h1 class="section__title" id="not-found-title">{{ t().notFound.title }}</h1>
      <p>{{ t().notFound.message }}</p>
      <a appearance="primary" tuiButton [routerLink]="home()">{{ t().notFound.back }}</a>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }

    p {
      margin: 0 0 1.5rem;
      font: var(--tui-typography-body-l);
      color: var(--tui-text-secondary);
    }
  `,
})
export class NotFound {
  private readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly home = this.i18n.homePath;
}
