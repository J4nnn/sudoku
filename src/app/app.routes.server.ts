import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'es', renderMode: RenderMode.Prerender },
  // Unknown URLs get the client-rendered shell: index.csr.html, deployed as 404.html.
  { path: '**', renderMode: RenderMode.Client },
];
