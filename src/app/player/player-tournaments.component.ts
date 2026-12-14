import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {catchError, of, switchMap, take} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {PlayerEndpoint} from '../api/endpoints/player.endpoint';
import {PlayerResource} from '../api/models/player.model';
import {TournamentsV2ListComponent} from '../public/tournaments/tournaments-v2-list.component';
import {PortalHeaderComponent, PortalHeaderDetail} from '../shared/portal-header/portal-header.component';
import {NAV_IMPORTS} from '../shared/shared-imports';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';

/**
 * The public tournaments list brought inside the player portal: same topbar
 * as the player dashboard, a portal header with the player's context, and the
 * tournaments list rendered in embedded mode (no public page head).
 */
@Component({
  selector: 'app-player-tournaments',
  standalone: true,
  imports: [...NAV_IMPORTS, PortalHeaderComponent, TournamentsV2ListComponent],
  template: `
    <div class="player-tour">
      <header class="topbar">
        <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
          <img src="images/abcin-logo.png" alt="" width="52" height="52" />
          <span class="topbar__marks">
            <strong>ABCIN</strong>
            <em>Player portal</em>
          </span>
        </a>

        <nav class="topbar__quick" aria-label="Dashboard sections">
          <a routerLink="/player">Overview</a>
          <a routerLink="/player/tournaments" routerLinkActive="is-active" ariaCurrentWhenActive="page">Tournaments</a>
        </nav>

        <div class="topbar__account">
          <span class="topbar__who">{{ player()?.name ?? 'Your account' }}</span>
          <button type="button" class="topbar__signout" (click)="logout()">Log out</button>
        </div>
      </header>

      <main class="player-tour__body">
        <app-portal-header
          [logoUrl]="player()?.photo_url"
          eyebrow="Player portal"
          title="Tournaments"
          lede="Every published ABCIN tournament in one place. Open an event to see its details and enter with your player account."
          [details]="headerDetails()"
        >
          <a heroActions routerLink="/player" class="btn btn--primary">Back to dashboard</a>
        </app-portal-header>

        <section class="player-tour__list" aria-label="Tournaments">
          <app-tournaments-v2-list [embedded]="true" baseRoute="/player/tournaments" />
        </section>
      </main>
    </div>
  `,
  styleUrl: './player-tournaments.component.scss',
})
export class PlayerTournamentsComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly playerEndpoint = inject(PlayerEndpoint);

  protected readonly player = signal<PlayerResource | null>(null);

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const memberships = (this.player()?.memberships ?? []).filter((membership) => membership.status !== 'rejected');
    const primary = memberships.find((membership) => membership.type === 'primary');
    const secondary = memberships.find((membership) => membership.type === 'secondary');

    return [
      {label: 'Player ID', value: this.player()?.player_code || '—'},
      {label: 'Primary club', value: primary?.club?.name ?? '—'},
      {label: 'Secondary club', value: secondary?.club?.name ?? 'None'},
      {label: 'Status', value: this.player()?.status ?? '—'},
    ];
  });

  ngOnInit(): void {
    this.store
      .select(selectUser)
      .pipe(
        take(1),
        switchMap((user) => {
          const knownId = user?.player?.id;
          if (knownId) {
            return this.playerEndpoint.details(knownId);
          }

          return this.authEndpoint.me().pipe(
            switchMap(({user: account}) => {
              const id = account.player?.id;
              return id ? this.playerEndpoint.details(id) : of(null);
            }),
          );
        }),
        catchError(() => of(null)),
      )
      .subscribe((player) => this.player.set(player));
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
