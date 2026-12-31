import { Component } from '@angular/core';
import type { Mock } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TuiRoot, provideTaiga } from '@taiga-ui/core';
import { SettingsPanel } from '../../core/settings-panel';
import { dayOf } from '../../game/daily';
import { generatePuzzle } from '../../game/generator';
import { Digit, Puzzle } from '../../game/model';
import { GameStore } from '../../state/game.store';
import { PuzzleGenerator } from '../../state/puzzle-generator';
import { SettingsStore } from '../../state/settings.store';
import { Play } from './play';

@Component({ imports: [Play, TuiRoot], template: '<tui-root><app-play /></tui-root>' })
class Page {}

describe('Play', () => {
  let puzzle: Puzzle;
  let generate: Mock<PuzzleGenerator['generate']>;

  beforeEach(() => {
    puzzle = generatePuzzle('easy');
    generate = vi.fn<PuzzleGenerator['generate']>(() => Promise.resolve(puzzle));
    TestBed.configureTestingModule({
      imports: [Page],
      providers: [
        provideRouter([]),
        provideTaiga(),
        { provide: PuzzleGenerator, useValue: { generate } },
      ],
    });
  });

  afterEach(() => document.body.replaceChildren());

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

  const button = (text: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));

  function solve(store: GameStore) {
    puzzle.givens.forEach((value, cell) => {
      if (value !== 0) return;
      store.select(cell);
      store.enter(puzzle.solution[cell] as Digit);
    });
  }

  it('repeats an announcement so that a screen reader reads it again', async () => {
    const { fixture, store, el } = await render();
    const empty = puzzle.givens.flatMap((value, cell) => (value === 0 ? [cell] : []));
    const heard = new Set<string | null | undefined>();
    for (const cell of empty.slice(0, 2)) {
      store.select(cell);
      press('5', { code: 'Digit5', shiftKey: true });
      await fixture.whenStable();
      heard.add(live(el));
      expect(live(el)?.trim()).toBe('Note 5 added');
    }
    expect(heard.size).toBe(2);
  });

  it('keeps the status region on the page while it is empty', async () => {
    const { el } = await render();
    const region = el.querySelector('.messages[role=status]');
    expect(region).not.toBeNull();
    if (region) expect(getComputedStyle(region).display).not.toBe('none');
  });

  it('takes N and H only from the board and the keypad', async () => {
    const { fixture, store, el } = await render();
    press('h', {}, button('New game'));
    press('n');
    expect(store.game()?.hintsUsed).toBe(0);
    expect(store.notesMode()).toBe(false);

    press('h', {}, el.querySelector('app-board [role=gridcell]') ?? undefined);
    press('n', {}, el.querySelector('app-keypad button') ?? undefined);
    await fixture.whenStable();
    expect(store.game()?.hintsUsed).toBe(1);
    expect(store.notesMode()).toBe(true);
  });

  it('announces the hint', async () => {
    const { fixture, store, el } = await render();
    store.select(firstEmpty());
    button('Hint')?.click();
    await fixture.whenStable();
    expect(live(el)).toContain(`Hint: placed ${puzzle.solution[firstEmpty()]}`);
  });

  it('opens the win dialog, which holds the keyboard', async () => {
    const { fixture, store } = await render();
    solve(store);
    await fixture.whenStable();
    await vi.waitFor(() => expect(document.querySelector('app-win-dialog')).not.toBeNull());
    expect(press('ArrowDown').defaultPrevented).toBe(false);
  });

  it('asks before dropping a game with moves, and holds the keyboard meanwhile', async () => {
    const { fixture, store } = await render();
    store.select(firstEmpty());
    press(String(puzzle.solution[firstEmpty()]));

    button('New game')?.click();
    await fixture.whenStable();
    expect(press('5').defaultPrevented).toBe(false);
    document.querySelector<HTMLElement>('[role=menuitem]')?.click();
    await vi.waitFor(() => expect(button('Keep playing')).toBeDefined());
    expect(press('5').defaultPrevented).toBe(false);
    expect(generate).toHaveBeenCalledTimes(1);

    button('Start new game')?.click();
    await vi.waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
  });

  it('asks before trying again too, and retries the level that failed', async () => {
    const { fixture, store } = await render();
    generate.mockRejectedValueOnce(new Error('no'));
    await store.newGame('hard');
    store.select(firstEmpty());
    press(String(puzzle.solution[firstEmpty()]));
    await fixture.whenStable();

    button('Try again')?.click();
    await vi.waitFor(() => expect(button('Start new game')).toBeDefined());
    expect(generate).toHaveBeenCalledTimes(2);
    button('Start new game')?.click();
    await vi.waitFor(() => expect(generate).toHaveBeenLastCalledWith('hard', undefined));
    expect(generate).toHaveBeenCalledTimes(3);
  });

  describe('daily puzzle and statistics', () => {
    const today = () => dayOf(new Date());

    beforeEach(() => {
      localStorage.clear();
      generate.mockImplementation(async (_level, day) => {
        // Like the worker, answers after the page has shown that it is generating.
        await new Promise((resolve) => setTimeout(resolve, 20));
        return day ? { ...puzzle, difficulty: 'medium', day } : puzzle;
      });
    });

    afterEach(() => localStorage.clear());

    async function chooseDaily(fixture: ComponentFixture<unknown>) {
      button('New game')?.click();
      await fixture.whenStable();
      const item = document.querySelector<HTMLElement>('[role=menuitem]');
      expect(item?.textContent).toContain('Daily puzzle');
      const text = item?.textContent;
      item?.click();
      await fixture.whenStable();
      return text;
    }

    it('starts the daily puzzle, and keeps it when it is chosen again', async () => {
      const { fixture, store, el } = await render();
      expect(await chooseDaily(fixture)).not.toContain('Solved');
      await vi.waitFor(() => expect(store.game()?.puzzle.day).toBe(today()));
      await fixture.whenStable();
      expect(generate).toHaveBeenLastCalledWith('medium', today());
      expect(el.querySelector('.status__level')?.textContent).toBe('Daily');
      expect(live(el)).toBe('Daily puzzle ready');

      store.select(firstEmpty());
      press(String(puzzle.solution[firstEmpty()]));
      await vi.waitFor(() => expect(document.querySelector('[role=menuitem]')).toBeNull());
      await chooseDaily(fixture);
      expect(button('Keep playing')).toBeUndefined();
      expect(generate).toHaveBeenCalledTimes(2);
      expect(store.canUndo()).toBe(true);
    });

    it('retries a daily puzzle that failed, not a random one', async () => {
      const { fixture, store } = await render();
      generate.mockRejectedValueOnce(new Error('no'));
      await store.newGame('medium', '2027-01-01');
      await fixture.whenStable();
      button('Try again')?.click();
      await vi.waitFor(() => expect(store.game()?.puzzle.day).toBe('2027-01-01'));
    });

    it('shows the streak on winning, and marks the daily puzzle as solved', async () => {
      const { fixture, store } = await render();
      await store.newGame('medium', today());
      await fixture.whenStable();
      solve(store);
      await fixture.whenStable();
      await vi.waitFor(() =>
        expect(document.querySelector('app-win-dialog')?.textContent).toContain('Streak: 1 day.'),
      );
      button('Close')?.click();
      await vi.waitFor(() => expect(document.querySelector('app-win-dialog')).toBeNull());
      expect(await chooseDaily(fixture)).toContain('Solved');
    });

    it('opens the statistics, which hold the keyboard', async () => {
      const { fixture, store } = await render();
      solve(store);
      await fixture.whenStable();
      await vi.waitFor(() => expect(button('Close')).toBeDefined());
      button('Close')?.click();
      await vi.waitFor(() => expect(document.querySelector('app-win-dialog')).toBeNull());

      button('Statistics')?.click();
      await vi.waitFor(() =>
        expect(document.querySelector('app-stats-dialog tbody tr')?.textContent).toContain('Easy1'),
      );
      expect(press('ArrowDown').defaultPrevented).toBe(false);
    });
  });
});
