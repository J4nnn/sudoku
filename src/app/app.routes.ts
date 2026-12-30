import { Routes } from '@angular/router';

const play = () => import('./features/play/play').then((m) => m.Play);

export const routes: Routes = [
  { path: '', loadComponent: play },
  { path: 'es', loadComponent: play },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
