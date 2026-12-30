import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_SETTINGS, SettingsStore } from './settings.store';
import { SETTINGS_STORAGE_KEY, loadSettings, saveSettings } from './storage';

describe('SettingsStore', () => {
  function configure(platformId = 'browser'): SettingsStore {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: platformId }],
    });
    return TestBed.inject(SettingsStore);
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('starts with defaults before load() even when localStorage has saved values (hydration safe)', () => {
    saveSettings({ highlightErrors: false, showTimer: false, autoRemoveNotes: false });

    const store = configure('browser');
    expect(store.settings()).toEqual(DEFAULT_SETTINGS);
    expect(store.highlightErrors()).toBe(true);
    expect(store.showTimer()).toBe(true);
    expect(store.autoRemoveNotes()).toBe(true);

    store.load();
    expect(store.settings()).toEqual({
      highlightErrors: false,
      showTimer: false,
      autoRemoveNotes: false,
    });
    expect(store.highlightErrors()).toBe(false);
    expect(store.showTimer()).toBe(false);
    expect(store.autoRemoveNotes()).toBe(false);
  });

  it('updates signals and persists immediately in the browser', () => {
    const store = configure('browser');

    store.update({ showTimer: false, autoRemoveNotes: false });
    expect(store.settings()).toEqual({
      highlightErrors: true,
      showTimer: false,
      autoRemoveNotes: false,
    });
    expect(store.showTimer()).toBe(false);
    expect(store.autoRemoveNotes()).toBe(false);
    expect(loadSettings()).toEqual({
      highlightErrors: true,
      showTimer: false,
      autoRemoveNotes: false,
    });

    // Ignores undefined keys in Partial<Settings>
    store.update({ showTimer: undefined, highlightErrors: false });
    expect(store.settings()).toEqual({
      highlightErrors: false,
      showTimer: false,
      autoRemoveNotes: false,
    });
  });

  it('holds defaults and does not touch localStorage on the server', () => {
    saveSettings({ highlightErrors: false, showTimer: false, autoRemoveNotes: false });
    const getSpy = vi.spyOn(Storage.prototype, 'getItem');
    const setSpy = vi.spyOn(Storage.prototype, 'setItem');

    const store = configure('server');
    store.load();
    expect(store.settings()).toEqual(DEFAULT_SETTINGS);
    expect(getSpy).not.toHaveBeenCalled();

    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    setSpy.mockClear();
    store.update({ showTimer: false });
    expect(store.showTimer()).toBe(false);
    expect(setSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();
  });
});
