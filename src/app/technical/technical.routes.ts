import {Routes} from '@angular/router';
import {technicalRouteGuard} from '../auth/guards/role.guard';

// Technical — player verification, shared with Super Admin/Secretary's own
// Players Management (same component, same pattern as Clubs/Players/
// Approvals/Payments being shared across roles elsewhere), plus M9's match
// results (the public rankings are computed from these). Tournaments &
// Match Results itself still lands with M10.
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
      {
        path: 'rankings',
        loadComponent: () =>
          import('./rankings/match-results-management.component').then(
            (m) => m.MatchResultsManagementComponent,
          ),
        data: {title: 'Match Results'},
      },
    ],
  },
];
