import {Routes} from '@angular/router';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    loadComponent: () => import('./register/register').then((m) => m.Register),
  },
  {
    path: 'register-club',
    loadComponent: () => import('./register-club/register-club').then((m) => m.RegisterClub),
  },
  {
    path: 'verification-sent',
    loadComponent: () =>
      import('./verification-sent/verification-sent').then((m) => m.VerificationSent),
  },
  {
    path: 'otp-verify',
    loadComponent: () => import('./otp-verify/otp-verify').then((m) => m.OtpVerify),
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'change-password',
    loadComponent: () => import('./change-password/change-password').then((m) => m.ChangePassword),
  },
];
