import {Component, computed, inject} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {NotificationsBellComponent} from '../shared/notifications-bell/notifications-bell.component';
import {NAV_IMPORTS} from '../shared/shared-imports';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';
import {ClubContext} from './club-context.service';

/**
 * Persistent chrome for the club portal — the floating sidebar every club
 * screen sits in. It exists so Members, Officials, Payments, Reports and
 * Approvals all carry the same side nav as the dashboard: those are separate
 * routes, and before this shell they rendered as bare pages reachable only
 * by direct URL.
 *
 * Mirrors the player dashboard's floating shell (dashboard-shell-floating.scss)
 * rather than the flush admin chrome.
 */
@Component({
  selector: 'app-club-shell',
  standalone: true,
  imports: [RouterOutlet, ...NAV_IMPORTS, NotificationsBellComponent],
  template: `
    <div class="floating-shell">
      <aside class="floating-shell__sidebar">
        <a class="floating-shell__brand" routerLink="/" aria-label="ABCIN home">
          <img src="images/abcin-logo.png" alt="" width="32" height="32" />
          <span>
            <strong>ABCIN</strong>
            <em>Club portal</em>
          </span>
        </a>

        <nav class="floating-shell__nav" aria-label="Club sections">
          <a
            class="floating-shell__link"
            routerLink="/club"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{exact: true}"
          >
            Overview
          </a>
          <a class="floating-shell__link" routerLink="/club/members" routerLinkActive="is-active">Members</a>
          <a class="floating-shell__link" routerLink="/club/officials" routerLinkActive="is-active">Club Excos</a>
          <a class="floating-shell__link" routerLink="/club/approvals" routerLinkActive="is-active">Approvals</a>
          <a class="floating-shell__link" routerLink="/club/payments" routerLinkActive="is-active">Payments</a>
          <a class="floating-shell__link" routerLink="/club/reports" routerLinkActive="is-active">Reports</a>
        </nav>

        <div class="floating-shell__account">
          <app-notifications-bell />
          <span class="floating-shell__who">{{ clubName() }}</span>
          <button type="button" class="floating-shell__signout" (click)="logout()">Log out</button>
        </div>
      </aside>

      <div class="floating-shell__content floating-shell__content--flush">
        <router-outlet />
      </div>
    </div>
  `,
  styleUrl: './club-shell.component.scss',
})
export class ClubShellComponent {
  private readonly store = inject(Store);
  private readonly context = inject(ClubContext);

  private readonly user = this.store.selectSignal(selectUser);

  /**
   * Whichever page loaded the club wins (it stays fresh after an edit); the
   * account's own club covers the first paint of a deep link.
   */
  protected readonly clubName = computed(
    () => this.context.club()?.name ?? this.user()?.club?.name ?? 'Your club',
  );

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
