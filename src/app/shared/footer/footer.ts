import { Component, computed, inject } from '@angular/core';
import { SITE_CONFIG } from '../../core/config';
import { I18nService } from '../../core/i18n.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  private readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly authorName = SITE_CONFIG.authorName;
  protected readonly portfolioUrl = computed(() =>
    this.i18n.lang() === 'es' ? `${SITE_CONFIG.portfolioUrl}/es` : `${SITE_CONFIG.portfolioUrl}/`,
  );
}
