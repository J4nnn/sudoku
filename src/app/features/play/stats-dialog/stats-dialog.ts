import { Component, computed, inject, input } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';
import { I18nService } from '../../../core/i18n.service';
import { DIFFICULTIES } from '../../../game/model';
import { Stats } from '../../../state/stats.store';
import { formatSpokenTime, formatTime } from '../format-time';
import { PLAY_TRANSLATIONS } from '../play.i18n';

/** Games won and best time per level, and the daily puzzle's streak. */
@Component({
  selector: 'app-stats-dialog',
  imports: [TuiIcon],
  templateUrl: './stats-dialog.html',
  styleUrl: './stats-dialog.scss',
})
export class StatsDialog {
  private readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.localize(PLAY_TRANSLATIONS);

  readonly stats = input.required<Stats>();
  /** The streak as of today; the saved one may be over. */
  readonly streak = input.required<number>();

  protected readonly rows = computed(() =>
    DIFFICULTIES.map((difficulty) => {
      const { won, bestSeconds } = this.stats().levels[difficulty];
      return {
        difficulty,
        won,
        best: bestSeconds === null ? null : formatTime(bestSeconds),
        spokenBest: bestSeconds === null ? '' : formatSpokenTime(bestSeconds, this.i18n.lang()),
      };
    }),
  );
}
