import {
  ApplicationConfig,
  computed,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { ActivationStart, Router, provideRouter, withInMemoryScrolling } from '@angular/router';
import { TUI_DIALOGS_CLOSE, provideTaiga } from '@taiga-ui/core';
import { TUI_ENGLISH_LANGUAGE } from '@taiga-ui/i18n/languages/english';
import { TUI_SPANISH_LANGUAGE } from '@taiga-ui/i18n/languages/spanish';
import { TUI_LANGUAGE } from '@taiga-ui/i18n/tokens';
import { filter } from 'rxjs';
import { routes } from './app.routes';
import { I18nService } from './core/i18n.service';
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
      // Taiga's own strings, such as the label of a dialog's close button.
      provide: TUI_LANGUAGE,
      useFactory: () => {
        const { lang } = inject(I18nService);
        return computed(() => (lang() === 'es' ? TUI_SPANISH_LANGUAGE : TUI_ENGLISH_LANGUAGE));
      },
    },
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
