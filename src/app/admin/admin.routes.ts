import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3/M6/M7/M11 replace this with Clubs Management, Player Management,
// Coordinators & Zonal Reps, Dual-Club Approval, Payments & Transactions,
// Audit Logs, Settings.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [superAdminRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Super Admin'},
  },
];
