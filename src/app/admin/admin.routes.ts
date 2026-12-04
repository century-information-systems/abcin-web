import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3 adds Clubs Management; M6/M7/M11 add Player Management, Coordinators &
// Zonal Reps, Dual-Club Approval, Payments & Transactions, Audit Logs, Settings.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'clubs',
  },
  {
    path: 'clubs',
    canActivate: [superAdminRouteGuard],
    loadComponent: () =>
      import('../shared/clubs-management/clubs-management.component').then(
        (m) => m.ClubsManagementComponent,
      ),
    data: {title: 'Clubs Management'},
  },
];
