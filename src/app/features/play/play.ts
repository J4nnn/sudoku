import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n.service';

@Component({
  selector: 'app-play',
  template: `
    <section class="section" aria-labelledby="play-title">
      <h1 class="section__title" id="play-title">{{ t().meta.title }}</h1>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class Play {
  protected readonly t = inject(I18nService).t;
}
