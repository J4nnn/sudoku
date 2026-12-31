import { Component, computed, inject, input, output } from '@angular/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { I18nService } from '../../../core/i18n.service';
import { DIFFICULTIES, Difficulty } from '../../../game/model';
import { formatSpokenTime, formatTime } from '../format-time';
import { PLAY_TRANSLATIONS } from '../play.i18n';

@Component({
  selector: 'app-win-dialog',
  imports: [TuiButton, TuiIcon],
  templateUrl: './win-dialog.html',
  styleUrl: './win-dialog.scss',
})
export class WinDialog {
  private readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.localize(PLAY_TRANSLATIONS);
  protected readonly difficulties = DIFFICULTIES;

  readonly difficulty = input.required<Difficulty>();
  readonly elapsedSeconds = input.required<number>();
  readonly hintsUsed = input.required<number>();
  /** On a daily puzzle, the streak it brings; null on any other game. */
  readonly dailyStreak = input<number | null>(null);
  readonly newBest = input(false);
  /** Lets the dialog around it be labelled by the title. */
  readonly titleId = input<string>();

  readonly newGame = output<Difficulty>();
  readonly dismiss = output<void>();

  protected readonly subtitle = computed(() => {
    const { subtitle, dailySubtitle } = this.t().win;
    const streak = this.dailyStreak();
    return streak === null ? subtitle : dailySubtitle(streak);
  });
  protected readonly formattedTime = computed(() => formatTime(this.elapsedSeconds()));
  protected readonly spokenTime = computed(() =>
    formatSpokenTime(this.elapsedSeconds(), this.i18n.lang()),
  );
  protected readonly difficultyLabel = computed(() => this.t().difficulties[this.difficulty()]);
}
