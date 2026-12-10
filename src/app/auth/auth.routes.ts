import {Routes} from '@angular/router';

// `data.title` drives the browser tab (see AbcinTitleStrategy) — every screen
// needs one, otherwise the tab falls back to the generic site title.
export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((m) => m.Login),
    data: {title: 'Sign in'},
  },
  {
    path: 'register',
    loadComponent: () => import('./register/register').then((m) => m.Register),
    data: {title: 'Player registration'},
  },
  {
    path: 'register-club',
    loadComponent: () => import('./register-club/register-club').then((m) => m.RegisterClub),
    data: {title: 'Club registration'},
  },
  {
    path: 'verification-sent',
    loadComponent: () =>
      import('./verification-sent/verification-sent').then((m) => m.VerificationSent),
    data: {title: 'Verify your email'},
  },
  {
    path: 'otp-verify',
    loadComponent: () => import('./otp-verify/otp-verify').then((m) => m.OtpVerify),
    data: {title: 'Enter your code'},
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./forgot-password/forgot-password').then((m) => m.ForgotPassword),
    data: {title: 'Forgot password'},
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./reset-password/reset-password').then((m) => m.ResetPassword),
    data: {title: 'Reset password'},
  },
  {
    path: 'change-password',
    loadComponent: () => import('./change-password/change-password').then((m) => m.ChangePassword),
  },
];
