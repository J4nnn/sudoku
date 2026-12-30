import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TuiRoot, provideTaiga } from '@taiga-ui/core';
import { SettingsPanel } from '../../core/settings-panel';
import { generatePuzzle } from '../../game/generator';
import { Puzzle } from '../../game/model';
import { GameStore } from '../../state/game.store';
import { PuzzleGenerator } from '../../state/puzzle-generator';
import { SettingsStore } from '../../state/settings.store';
import { Play } from './play';

@Component({ imports: [Play, TuiRoot], template: '<tui-root><app-play /></tui-root>' })
class Page {}

describe('Play', () => {
  let puzzle: Puzzle;
  let generate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    puzzle = generatePuzzle('easy');
    generate = vi.fn(() => Promise.resolve(puzzle));
    TestBed.configureTestingModule({
      imports: [Page],
      providers: [
        provideRouter([]),
        provideTaiga(),
        { provide: PuzzleGenerator, useValue: { generate } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(Page);
    document.body.append(fixture.nativeElement as HTMLElement);
    await fixture.whenStable();
    const store = TestBed.inject(GameStore);
    await vi.waitFor(() => expect(store.phase()).toBe('playing'));
    await fixture.whenStable();
    return { fixture, store, el: fixture.nativeElement as HTMLElement };
  }

  function press(key: string, init: KeyboardEventInit = {}, target: Element = document.body) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  }

  const firstEmpty = () => puzzle.givens.indexOf(0);
  const live = (el: HTMLElement) => el.querySelector('[aria-live]')?.textContent;

  it('shows an inert placeholder until the puzzle is there', async () => {
    generate.mockReturnValue(new Promise(() => undefined));
    const fixture = TestBed.createComponent(Page);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role=grid]')?.getAttribute('aria-disabled')).toBe('true');
    expect(el.textContent).toContain('Generating puzzle');
  });

  it('plays from the keyboard and announces what happened', async () => {
    const { fixture, store, el } = await render();
    const cell = firstEmpty();
    const right = puzzle.solution[cell];
    store.select(cell);

    expect(press(String(right)).defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(store.game()?.values[cell]).toBe(right);
    expect(live(el)).toContain(`Placed ${right}`);

    press('z', { ctrlKey: true });
    await fixture.whenStable();
    expect(store.game()?.values[cell]).toBe(0);
    expect(live(el)).toBe('Undone');

    press('%', { code: 'Digit5', shiftKey: true });
    await fixture.whenStable();
    expect(store.game()?.notes[cell]).toBe(0b10000);
    expect(live(el)).toBe('Note 5 added');
  });

  it('leaves the keyboard alone while the settings are open and in form fields', async () => {
    const { store } = await render();
    store.select(firstEmpty());
    const field = document.createElement('input');
    document.body.append(field);
    expect(press('5', {}, field).defaultPrevented).toBe(false);
    field.remove();

    TestBed.inject(SettingsPanel).open.set(true);
    expect(press('5').defaultPrevented).toBe(false);
    expect(store.canUndo()).toBe(false);
  });

  it('does not say that a digit is wrong when errors are not highlighted', async () => {
    const { fixture, store, el } = await render();
    TestBed.inject(SettingsStore).update({ highlightErrors: false });
    const cell = firstEmpty();
    const wrong = (puzzle.solution[cell] % 9) + 1;
    store.select(cell);
    press(String(wrong));
    await fixture.whenStable();
    expect(live(el)).toContain(`Placed ${wrong}`);
    expect(el.querySelector('[aria-invalid]')).toBeNull();
  });

  it('hides the timer when the setting is off', async () => {
    const { fixture, el } = await render();
    expect(el.querySelector('[role=timer]')).not.toBeNull();
    TestBed.inject(SettingsStore).update({ showTimer: false });
    await fixture.whenStable();
    expect(el.querySelector('[role=timer]')).toBeNull();
  });

  it('announces the win once the last cell is right', async () => {
    const { fixture, store, el } = await render();
    puzzle.givens.forEach((value, cell) => {
      if (value !== 0) return;
      store.select(cell);
      press(String(puzzle.solution[cell]));
    });
    await fixture.whenStable();
    expect(store.phase()).toBe('won');
    expect(live(el)).toBe('Puzzle solved!');
  });

  it('offers to try again when the puzzle could not be made', async () => {
    generate.mockRejectedValueOnce(new Error('no'));
    const fixture = TestBed.createComponent(Page);
    const store = TestBed.inject(GameStore);
    await vi.waitFor(() => expect(store.phase()).toBe('failed'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Could not generate a puzzle.');
    [...el.querySelectorAll('button')].find((b) => b.textContent.includes('Try again'))?.click();
    await vi.waitFor(() => expect(store.phase()).toBe('playing'));
  });
});
