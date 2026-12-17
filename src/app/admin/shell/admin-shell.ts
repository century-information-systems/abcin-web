import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';
import {NotificationsBellComponent} from '../../shared/notifications-bell/notifications-bell.component';

interface NavItem {
  label: string;
  icon: 'dashboard' | 'clubs' | 'players' | 'approvals' | 'payments' | 'tournaments' | 'results' | 'users' | 'transfers' | 'coordinators' | 'reports' | 'audit' | 'ads' | 'settings';
  route?: string;
  comingSoon?: boolean;
}

/**
 * Super Admin's own shell — the persistent sidebar + topbar every Super
 * Admin screen has in the Figma design (every "SUPER ADMIN" frame carries
 * it), which Clubs/Players/Approvals Management were missing: they
 * rendered as bare pages reachable only by direct route. Mirrors
 * ContentManagerShell's structure exactly (see shared/dashboard-shell-chrome.scss).
 * Reports/Audit Logs/Settings (M11) are listed "Coming soon" so the
 * sidebar reads as the design's full section map, not just what happens
 * to exist yet. Payments & Transactions (M7) is a real link now, shared
 * with FinanceShell's own nav. Transfer Windows is brought forward from
 * M11 as part of the post-M7 batch; Coordinators & Zonal Reps is M6.
 */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationsBellComponent],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
})
export class AdminShell {
  private readonly store = inject(Store);

  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly navItems: NavItem[] = [
    {label: 'Dashboard', icon: 'dashboard', route: '/admin/dashboard'},
    {label: 'Clubs', icon: 'clubs', route: '/admin/clubs'},
    {label: 'Players', icon: 'players', route: '/admin/players'},
    {label: 'Approvals', icon: 'approvals', route: '/admin/approvals'},
    {label: 'Payments & Transactions', icon: 'payments', route: '/admin/payments'},
    {label: 'Tournaments', icon: 'tournaments', route: '/admin/tournaments'},
    {label: 'Results', icon: 'results', route: '/admin/tournament-results'},
    {label: 'Transfer Windows', icon: 'transfers', route: '/admin/transfer-windows'},
    {label: 'Coordinators & Zonal Reps', icon: 'coordinators', route: '/admin/coordinators'},
    {label: 'Reports & Analytics', icon: 'reports', route: '/admin/reports'},
    {label: 'Audit Logs', icon: 'audit', route: '/admin/audit-logs'},
    {label: 'Advertisements', icon: 'ads', route: '/admin/advertisements'},
    {label: 'Users & Access', icon: 'users', route: '/admin/users'},
    {label: 'Settings', icon: 'settings', route: '/admin/settings'},
  ];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
