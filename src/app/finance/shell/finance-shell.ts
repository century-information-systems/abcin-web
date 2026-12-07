import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'payments';
  route: string;
}

/**
 * Financial Secretary's own shell — same persistent sidebar+topbar pattern
 * as AdminShell/SecretaryShell (see shared/dashboard-shell-chrome.scss).
 * M7 is the first module this role actually gets (the Requirements doc's
 * Open Questions flagged its Figma screens as unbuilt) — full parity with
 * Super Admin's Payments & Transactions page, nothing else yet.
 */
@Component({
  selector: 'app-finance-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './finance-shell.html',
  styleUrl: './finance-shell.scss',
})
export class FinanceShell {
  private readonly store = inject(Store);

  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly navItems: NavItem[] = [{label: 'Payments & Transactions', icon: 'payments', route: '/finance/payments'}];

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
