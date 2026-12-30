import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiCell, TuiIcon, TuiTitle } from '@taiga-ui/core';
import { TuiSegmented, TuiSwitch } from '@taiga-ui/kit';
import { I18nService } from '../../../core/i18n.service';
import { AppLang } from '../../../core/translations';
import { PLAY_TRANSLATIONS } from '../play.i18n';

export interface Settings {
  readonly highlightErrors: boolean;
  readonly showTimer: boolean;
  readonly autoRemoveNotes: boolean;
}

type SettingKey = keyof Settings;

let nextInstanceId = 0;

@Component({
  selector: 'app-settings-dialog',
  imports: [FormsModule, TuiCell, TuiIcon, TuiSegmented, TuiSwitch, TuiTitle],
  templateUrl: './settings-dialog.html',
  styleUrl: './settings-dialog.scss',
})
export class SettingsDialog {
  protected readonly t = inject(I18nService).localize(PLAY_TRANSLATIONS);

  readonly settings = input.required<Settings>();
  readonly dark = input.required<boolean>();
  readonly lang = input.required<AppLang>();

  readonly settingsChange = output<Partial<Settings>>();
  readonly darkChange = output<boolean>();
  readonly langChange = output<AppLang>();

  private readonly uid = ++nextInstanceId;
  protected readonly themeGroupName = `sudoku-theme-${this.uid}`;
  protected readonly langGroupName = `sudoku-lang-${this.uid}`;
  protected readonly shortcutsHeadingId = `sudoku-shortcuts-${this.uid}`;

  protected onDarkChange(nextDark: boolean): void {
    if (nextDark !== this.dark()) {
      this.darkChange.emit(nextDark);
    }
  }

  protected onLangChange(nextLang: AppLang): void {
    if (nextLang !== this.lang()) {
      this.langChange.emit(nextLang);
    }
  }

  protected onSettingChange(key: SettingKey, value: boolean): void {
    if (this.settings()[key] !== value) {
      this.settingsChange.emit({ [key]: value });
    }
  }
}
