import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, Signal, computed, inject, signal } from '@angular/core';
import { DEFAULT_SETTINGS, Settings, loadSettings, saveSettings } from './storage';

export { DEFAULT_SETTINGS, type Settings } from './storage';

/**
 * Starts with defaults on both server and browser so hydrated DOM matches prerendered HTML;
 * `GameStore.start()` calls `load()` in the browser after initial render.
 */
@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly state = signal<Settings>(DEFAULT_SETTINGS);

  readonly settings: Signal<Settings> = this.state.asReadonly();
  readonly highlightErrors: Signal<boolean> = computed(() => this.state().highlightErrors);
  readonly showTimer: Signal<boolean> = computed(() => this.state().showTimer);
  readonly autoRemoveNotes: Signal<boolean> = computed(() => this.state().autoRemoveNotes);

  load(): void {
    if (!this.isBrowser) {
      return;
    }
    const saved = loadSettings();
    if (saved !== null) {
      this.state.set(saved);
    }
  }

  update(patch: Partial<Settings>): void {
    const current = this.state();
    const next: Settings = {
      highlightErrors:
        typeof patch.highlightErrors === 'boolean'
          ? patch.highlightErrors
          : current.highlightErrors,
      showTimer: typeof patch.showTimer === 'boolean' ? patch.showTimer : current.showTimer,
      autoRemoveNotes:
        typeof patch.autoRemoveNotes === 'boolean'
          ? patch.autoRemoveNotes
          : current.autoRemoveNotes,
    };

    if (
      next.highlightErrors !== current.highlightErrors ||
      next.showTimer !== current.showTimer ||
      next.autoRemoveNotes !== current.autoRemoveNotes
    ) {
      this.state.set(next);
    }

    if (this.isBrowser) {
      saveSettings(next);
    }
  }
}
