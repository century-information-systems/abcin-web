import {Routes} from '@angular/router';

// M1 replaces these with Login (Club/Player tabs), Register Club,
// Register Player, OTP Verify, Forgot/Reset Password.
export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Login'},
  },
];
