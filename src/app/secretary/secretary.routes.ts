import {Routes} from '@angular/router';
import {secretaryRouteGuard} from '../auth/guards/role.guard';

// M5/M11 — moderation queues and reports scoped to the Secretary role. Clubs
// Management is shared with the Super Admin area, but read-only here: the API
// only grants changeStatus to a Super Admin (ClubPolicy).
export const SECRETARY_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'clubs',
  },
  {
    path: 'clubs',
    canActivate: [secretaryRouteGuard],
    loadComponent: () =>
      import('../shared/clubs-management/clubs-management.component').then(
        (m) => m.ClubsManagementComponent,
      ),
    data: {title: 'Clubs Management'},
  },
];
