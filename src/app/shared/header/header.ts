import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TUI_DARK_MODE, TuiButton } from '@taiga-ui/core';
import { TuiFlagPipe } from '@taiga-ui/kit';
import { TuiAppBar } from '@taiga-ui/layout';
import { SITE_CONFIG, portfolioUrlFor } from '../../core/config';
import { I18nService } from '../../core/i18n.service';
import { SettingsPanel } from '../../core/settings-panel';
import { AppLang } from '../../core/translations';

const LANG_FLAG: Record<AppLang, 'US' | 'CO'> = { en: 'US', es: 'CO' };

/** Sticky top bar: link back to the portfolio, brand home link, settings trigger, language and theme switches. */
@Component({
  selector: 'app-header',
  imports: [RouterLink, TuiAppBar, TuiButton, TuiFlagPipe],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private readonly i18n = inject(I18nService);
  private readonly settingsPanel = inject(SettingsPanel);
  protected readonly t = this.i18n.t;
  protected readonly darkMode = inject(TUI_DARK_MODE);

  protected readonly themeLabel = computed(() =>
    this.darkMode() ? this.t().header.toLight : this.t().header.toDark,
  );

  protected readonly name = SITE_CONFIG.name;
  protected readonly home = this.i18n.homePath;
  protected readonly portfolioUrl = computed(() => portfolioUrlFor(this.i18n.lang()));
  protected readonly otherLang = computed<AppLang>(() => (this.i18n.lang() === 'en' ? 'es' : 'en'));
  protected readonly otherLangFlag = computed(() => LANG_FLAG[this.otherLang()]);
  protected readonly otherLangPath = computed(() => this.i18n.pathFor(this.otherLang()));

  protected openSettings(): void {
    this.settingsPanel.open.set(true);
  }

  protected toggleTheme(): void {
    this.darkMode.set(!this.darkMode());
  }

  protected switchLang(): void {
    this.i18n.rememberChoice(this.otherLang());
  }
}
