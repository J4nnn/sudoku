import { Component, computed, inject, input, output } from '@angular/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { I18nService } from '../../../core/i18n.service';
import { DIGITS, Digit } from '../../../game/model';
import { PLAY_TRANSLATIONS } from '../play.i18n';

export interface KeypadDigitView {
  readonly digit: Digit;
  readonly left: number;
  readonly done: boolean;
  readonly label: string;
}

/**
 * The tools and digits. A button with nothing left to do is `aria-disabled`, not `disabled`: it may
 * have just been pressed, and disabling a focused button drops the focus.
 */
@Component({
  selector: 'app-keypad',
  imports: [TuiButton, TuiIcon],
  templateUrl: './keypad.html',
  styleUrl: './keypad.scss',
  host: { '(keydown.enter)': 'onEnter($event)' },
})
export class Keypad {
  protected readonly t = inject(I18nService).localize(PLAY_TRANSLATIONS);

  readonly remaining = input.required<Readonly<Record<Digit, number>>>();
  readonly notesMode = input.required<boolean>();
  readonly canUndo = input.required<boolean>();
  readonly canRedo = input.required<boolean>();
  readonly disabled = input.required<boolean>();

  readonly digit = output<Digit>();
  readonly undo = output<void>();
  readonly redo = output<void>();
  readonly erase = output<void>();
  readonly notesToggle = output<void>();
  readonly hint = output<void>();

  protected readonly digitItems = computed<readonly KeypadDigitView[]>(() => {
    const counts = this.remaining();
    const labelFor = this.t().keypad.digitLabel;
    return DIGITS.map((d) => {
      const left = Math.max(0, counts[d] ?? 0);
      return {
        digit: d,
        left,
        done: left === 0,
        label: labelFor(d, left),
      };
    });
  });

  /** Holding Enter repeats the click, which would spend a hint each time. */
  protected onEnter(event: Event): void {
    if ((event as KeyboardEvent).repeat) event.preventDefault();
  }

  protected onDigit(d: Digit): void {
    if (this.disabled() || (this.remaining()[d] ?? 0) <= 0) return;
    this.digit.emit(d);
  }
}
