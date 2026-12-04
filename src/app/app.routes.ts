import {isDevMode} from '@angular/core';
import {Routes} from '@angular/router';
import {authGuard} from './auth/guards/auth.guard';
import {
  clubRouteGuard,
  contentManagerRouteGuard,
  financialSecretaryRouteGuard,
  playerRouteGuard,
  secretaryRouteGuard,
  superAdminRouteGuard,
} from './auth/guards/role.guard';

// Role-segmented top level, each lazy-loaded — mirrors §2 "Roles &
// Permissions" in the Requirements doc. `authGuard` gates "logged in at
// all"; the role guard (repeated inside each feature's own *.routes.ts
// per the two-tier convention) gates "logged in as the right role".
export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./public/public.routes').then((m) => m.PUBLIC_ROUTES),
  },
  {
    path: 'auth',
    loadChildren: () => import('./auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'club',
    canActivate: [authGuard, clubRouteGuard],
    loadChildren: () => import('./club/club.routes').then((m) => m.CLUB_ROUTES),
  },
  {
    path: 'player',
    canActivate: [authGuard, playerRouteGuard],
    loadChildren: () => import('./player/player.routes').then((m) => m.PLAYER_ROUTES),
  },
  {
    path: 'admin',
    canActivate: [authGuard, superAdminRouteGuard],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'content-manager',
    canActivate: [authGuard, contentManagerRouteGuard],
    loadChildren: () => import('./content-manager/content-manager.routes').then((m) => m.CONTENT_MANAGER_ROUTES),
  },
  {
    path: 'secretary',
    canActivate: [authGuard, secretaryRouteGuard],
    loadChildren: () => import('./secretary/secretary.routes').then((m) => m.SECRETARY_ROUTES),
  },
  {
    path: 'finance',
    canActivate: [authGuard, financialSecretaryRouteGuard],
    loadChildren: () => import('./finance/finance.routes').then((m) => m.FINANCE_ROUTES),
  },
  // Dev-only design previews for screens that normally sit behind a role guard.
  // While the API is mocked there is no real club/player login, so these let the
  // screens be reviewed in a browser. isDevMode() is false in production builds,
  // so none of this ships.
  ...(isDevMode()
    ? [
        {
          path: 'design/club-dashboard',
          loadComponent: () =>
            import('./club/club-dashboard.component').then((m) => m.ClubDashboardComponent),
        },
      ]
    : []),
];
