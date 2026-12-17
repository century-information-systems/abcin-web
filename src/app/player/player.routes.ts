import {Routes} from '@angular/router';
import {playerAlreadyOnboardedGuard, playerOnboardingGuard} from '../auth/guards/player-onboarding.guard';
import {playerRouteGuard} from '../auth/guards/role.guard';

export const PLAYER_ROUTES: Routes = [
  {
    path: 'select-club',
    canActivate: [playerRouteGuard, playerAlreadyOnboardedGuard],
    loadComponent: () => import('./player-club-onboarding.component').then((m) => m.PlayerClubOnboardingComponent),
    data: {title: 'Choose your clubs'},
  },
  {
    path: 'tournaments/:slug',
    canActivate: [playerRouteGuard, playerOnboardingGuard],
    loadComponent: () => import('./player-tournament-detail.component').then((m) => m.PlayerTournamentDetailComponent),
    data: {title: 'Tournament details'},
  },
  {
    path: 'tournaments',
    canActivate: [playerRouteGuard, playerOnboardingGuard],
    loadComponent: () => import('./player-tournaments.component').then((m) => m.PlayerTournamentsComponent),
    data: {title: 'Tournaments'},
  },
  {
    path: 'calendar',
    redirectTo: 'tournaments',
    pathMatch: 'full',
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [playerRouteGuard, playerOnboardingGuard],
    loadComponent: () => import('./player-dashboard.component').then((m) => m.PlayerDashboardComponent),
    data: {title: 'Player Dashboard'},
  },
];
