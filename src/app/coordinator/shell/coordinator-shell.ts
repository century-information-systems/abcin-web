import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'clubs' | 'players' | 'approvals' | 'report';
  route: string;
}

/**
 * Coordinator's own shell — same persistent sidebar+topbar pattern as
 * SecretaryShell (see shared/dashboard-shell-chrome.scss), with the same
 * three sections plus its own Zonal Report. Every section here is already
 * scoped server-side to the coordinator's own zone, so this shell carries
 * no zone-filtering logic of its own.
 */
@Component({
  selector: 'app-coordinator-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './coordinator-shell.html',
  styleUrl: './coordinator-shell.scss',
})
export class CoordinatorShell {
  private readonly store = inject(Store);

  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly navItems: NavItem[] = [
    {label: 'Clubs', icon: 'clubs', route: '/coordinator/clubs'},
    {label: 'Players', icon: 'players', route: '/coordinator/players'},
    {label: 'Approvals', icon: 'approvals', route: '/coordinator/approvals'},
    {label: 'Zonal Report', icon: 'report', route: '/coordinator/report'},
  ];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
