import { beforeEach } from 'vitest';

// jsdom gaps for browser APIs the app touches.

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Spec files can share one jsdom window, so saved state must not leak between them.
beforeEach(() => localStorage.clear());
