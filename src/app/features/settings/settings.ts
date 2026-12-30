import { Component, afterNextRender, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TUI_DARK_MODE, TuiDialog, TuiTitle } from '@taiga-ui/core';
import { TuiHeader } from '@taiga-ui/layout';
import { I18nService } from '../../core/i18n.service';
import { SettingsPanel } from '../../core/settings-panel';
import { AppLang } from '../../core/translations';
import { SettingsStore } from '../../state/settings.store';
import { PLAY_TRANSLATIONS } from '../play/play.i18n';
import { SettingsDialog } from '../play/settings-dialog/settings-dialog';

/** The settings dialog. It belongs to the shell, so it stays open when the language changes. */
@Component({
  selector: 'app-settings',
  imports: [SettingsDialog, TuiDialog, TuiHeader, TuiTitle],
  template: `
    <ng-template let-id="id" [tuiDialogOptions]="{ size: 's' }" [(tuiDialog)]="open">
      <header tuiHeader>
        <h2 tuiTitle [id]="id">{{ t().settings.title }}</h2>
      </header>
      <app-settings-dialog
        [dark]="dark()"
        [lang]="lang()"
        [settings]="store.settings()"
        (darkChange)="dark.set($event)"
        (langChange)="switchLang($event)"
        (settingsChange)="store.update($event)"
      />
    </ng-template>
  `,
})
export class Settings {
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  protected readonly store = inject(SettingsStore);
  protected readonly open = inject(SettingsPanel).open;
  protected readonly dark = inject(TUI_DARK_MODE);
  protected readonly lang = this.i18n.lang;
  protected readonly t = this.i18n.localize(PLAY_TRANSLATIONS);

  constructor() {
    // The not-found page has no game to load them. After the first render, so hydration matches.
    afterNextRender(() => this.store.load());
  }

  protected switchLang(lang: AppLang): void {
    this.i18n.rememberChoice(lang);
    void this.router.navigateByUrl(this.i18n.pathFor(lang));
  }
}
