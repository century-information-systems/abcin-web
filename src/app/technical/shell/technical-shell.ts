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
 * Verification and Rankings (M9 — recording match results, which the
 * public rankings are computed from) are real; Tournaments & Match
 * Results itself is listed "Coming soon" until M10 lands, the same way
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
    {label: 'Rankings', icon: 'rankings', route: '/technical/rankings'},
    {label: 'Tournaments & Match Results', icon: 'tournaments', comingSoon: true},
  ];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
