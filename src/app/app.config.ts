import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { ActivationStart, Router, provideRouter, withInMemoryScrolling } from '@angular/router';
import { TUI_DIALOGS_CLOSE, provideTaiga } from '@taiga-ui/core';
import { filter } from 'rxjs';
import { routes } from './app.routes';
import { SettingsPanel } from './core/settings-panel';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
    ),
    provideClientHydration(withEventReplay()),
    provideTaiga(),
    {
      // Taiga closes dialogs on every navigation. Switching the language is one, and it must not
      // close the settings it was changed from.
      provide: TUI_DIALOGS_CLOSE,
      useFactory: () => {
        const settings = inject(SettingsPanel);
        return inject(Router).events.pipe(
          filter((event) => event instanceof ActivationStart && !settings.open()),
        );
      },
    },
  ],
};
