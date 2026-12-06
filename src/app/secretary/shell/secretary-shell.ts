import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'clubs' | 'players' | 'approvals';
  route: string;
}

/**
 * Secretary's own shell — same persistent sidebar+topbar pattern as
 * AdminShell (see shared/dashboard-shell-chrome.scss), but only the three
 * sections a Secretary actually has: Coordinators/Reports/Audit/Settings
 * are Super-Admin-only per the build plan, so there's nothing to list even
 * as "Coming soon" here.
 */
@Component({
  selector: 'app-secretary-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './secretary-shell.html',
  styleUrl: './secretary-shell.scss',
})
export class SecretaryShell {
  private readonly store = inject(Store);

  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly navItems: NavItem[] = [
    {label: 'Clubs', icon: 'clubs', route: '/secretary/clubs'},
    {label: 'Players', icon: 'players', route: '/secretary/players'},
    {label: 'Approvals', icon: 'approvals', route: '/secretary/approvals'},
  ];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
