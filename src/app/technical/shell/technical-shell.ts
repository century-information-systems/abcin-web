import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'players' | 'tournaments' | 'rankings';
  route?: string;
  comingSoon?: boolean;
}

/**
 * Technical's own shell — same persistent sidebar+topbar pattern as
 * AdminShell/FinanceShell (see shared/dashboard-shell-chrome.scss). Player
 * Verification is the one real section today; Tournaments & Match Results
 * and Rankings are listed "Coming soon" until M9/M10 land, the same way
 * AdminShell lists its own unbuilt sections.
 */
@Component({
  selector: 'app-technical-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './technical-shell.html',
  styleUrl: './technical-shell.scss',
})
export class TechnicalShell {
  private readonly store = inject(Store);

  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly navItems: NavItem[] = [
    {label: 'Player Verification', icon: 'players', route: '/technical/players'},
    {label: 'Tournaments & Match Results', icon: 'tournaments', comingSoon: true},
    {label: 'Rankings', icon: 'rankings', comingSoon: true},
  ];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
