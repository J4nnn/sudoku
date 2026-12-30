import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { Digit } from '../../../game/model';
import { Keypad } from './keypad';

function makeRemaining(overrides: Partial<Record<Digit, number>> = {}): Record<Digit, number> {
  return { 1: 4, 2: 3, 3: 5, 4: 2, 5: 1, 6: 0, 7: 6, 8: 7, 9: 8, ...overrides };
}

@Component({
  imports: [Keypad],
  template: `
    <app-keypad
      [remaining]="remaining()"
      [notesMode]="notesMode()"
      [canUndo]="canUndo()"
      [canRedo]="canRedo()"
      [disabled]="disabled()"
      (digit)="events.push('digit:' + $event)"
      (undo)="events.push('undo')"
      (redo)="events.push('redo')"
      (erase)="events.push('erase')"
      (notesToggle)="events.push('notes')"
      (hint)="events.push('hint')"
    />
  `,
})
class KeypadHost {
  readonly remaining = signal<Record<Digit, number>>(makeRemaining());
  readonly notesMode = signal(false);
  readonly canUndo = signal(true);
  readonly canRedo = signal(false);
  readonly disabled = signal(false);
  readonly events: string[] = [];
}

describe('Keypad', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KeypadHost],
      providers: [provideRouter([{ path: 'es', children: [] }]), provideTaiga()],
    }).compileComponents();
  });

  async function setup(url = '/') {
    const fixture = TestBed.createComponent(KeypadHost);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('renders digits 1-9 with remaining counts, accessible names, and disables completed digits', async () => {
    const { fixture, host, el } = await setup('/');
    const digits = Array.from(el.querySelectorAll<HTMLButtonElement>('button.digit'));
    expect(digits.length).toBe(9);

    expect(digits[1].querySelector('.visually-hidden')?.textContent).toBe('2, 3 left');
    expect(digits[5].querySelector('.visually-hidden')?.textContent).toBe('6, 0 left');
    expect(digits[5].getAttribute('aria-disabled')).toBe('true');
    expect(digits[1].hasAttribute('aria-disabled')).toBe(false);
    expect(digits[5].classList.contains('digit--done')).toBe(true);

    digits[1].click();
    digits[5].click();
    expect(host.events).toEqual(['digit:2']);

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(digits[4].querySelector('.visually-hidden')?.textContent).toBe('5, queda 1');
    expect(digits[1].querySelector('.visually-hidden')?.textContent).toBe('2, quedan 3');
  });

  it('emits tool actions and reflects undo, redo, and notesMode state', async () => {
    const { fixture, host, el } = await setup('/');
    const tools = Array.from(el.querySelectorAll<HTMLButtonElement>('button.tool'));
    expect(tools.length).toBe(5);
    const [undoBtn, redoBtn, eraseBtn, notesBtn, hintBtn] = tools;

    expect(undoBtn.hasAttribute('aria-disabled')).toBe(false);
    expect(redoBtn.getAttribute('aria-disabled')).toBe('true');
    expect(notesBtn.getAttribute('aria-pressed')).toBe('false');

    undoBtn.click();
    redoBtn.click();
    eraseBtn.click();
    notesBtn.click();
    hintBtn.click();
    expect(host.events).toEqual(['undo', 'erase', 'notes', 'hint']);

    host.notesMode.set(true);
    host.canRedo.set(true);
    fixture.detectChanges();
    expect(notesBtn.getAttribute('aria-pressed')).toBe('true');
    expect(notesBtn.classList.contains('tool--active')).toBe(true);
    expect(redoBtn.hasAttribute('aria-disabled')).toBe(false);
  });

  it('keeps the focus on a button that has nothing left to do', async () => {
    const { fixture, host, el } = await setup('/');
    document.body.append(el);
    const undoBtn = el.querySelector<HTMLButtonElement>('button.tool');
    undoBtn?.focus();
    host.canUndo.set(false);
    fixture.detectChanges();
    expect(undoBtn?.disabled).toBe(false);
    expect(document.activeElement).toBe(undoBtn);
    undoBtn?.click();
    expect(host.events).toEqual([]);
  });

  it('does not repeat an action while Enter is held', async () => {
    const { el } = await setup('/');
    const hintBtn = [...el.querySelectorAll('button.tool')].at(-1);
    const enter = (repeat: boolean) => {
      const init = { key: 'Enter', repeat, bubbles: true, cancelable: true };
      const event = new KeyboardEvent('keydown', init);
      hintBtn?.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(enter(false)).toBe(false);
    expect(enter(true)).toBe(true);
  });

  it('disables all buttons when disabled is true', async () => {
    const { fixture, host, el } = await setup('/');
    host.disabled.set(true);
    fixture.detectChanges();

    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
    expect(buttons.length).toBe(14);
    expect(buttons.every((b) => b.disabled)).toBe(true);
  });
});
