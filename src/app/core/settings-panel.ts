import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SettingsPanel {
  readonly open = signal(false);
}
