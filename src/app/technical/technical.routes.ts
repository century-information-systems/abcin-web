import {Routes} from '@angular/router';
import {technicalRouteGuard} from '../auth/guards/role.guard';

// Technical — player verification today, shared with Super Admin/Secretary's
// own Players Management (same component, same pattern as Clubs/Players/
// Approvals/Payments being shared across roles elsewhere). Tournaments &
// Match Results and Rankings land with M9/M10.
export const TECHNICAL_ROUTES: Routes = [
  {
    path: '',
    canActivate: [technicalRouteGuard],
    loadComponent: () => import('./shell/technical-shell').then((m) => m.TechnicalShell),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'players'},
      {
        path: 'players',
        loadComponent: () =>
          import('../shared/players-management/players-management.component').then(
            (m) => m.PlayersManagementComponent,
          ),
        data: {title: 'Player Verification'},
      },
    ],
  },
];
