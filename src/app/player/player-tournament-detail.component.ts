import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {catchError, of, switchMap, take} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {PlayerEndpoint} from '../api/endpoints/player.endpoint';
import {TournamentV2Endpoint} from '../api/endpoints/tournament-v2.endpoint';
import {PlayerResource} from '../api/models/player.model';
import {TournamentV2} from '../api/models/tournament-v2.model';
import {TournamentV2PageComponent} from '../public/tournaments/tournament-v2-page.component';
import {formatLongDateRange} from '../shared/date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../shared/portal-header/portal-header.component';
import {NAV_IMPORTS} from '../shared/shared-imports';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';

/**
 * A single tournament viewed inside the player portal: player topbar, a portal
 * header carrying the tournament's identity, and the public tournament detail
 * page rendered in embedded mode (its public hero and padding are dropped).
 */
@Component({
  selector: 'app-player-tournament-detail',
  standalone: true,
  imports: [...NAV_IMPORTS, PortalHeaderComponent, TournamentV2PageComponent],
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
          eyebrow="Player portal · Tournament"
          [title]="tournament()?.name ?? 'Tournament details'"
          [lede]="tournament()?.description ?? 'Review the events and enter with your player account.'"
          [details]="headerDetails()"
        >
          <a heroActions routerLink="/player/tournaments" class="btn btn--primary">Back to tournaments</a>
        </app-portal-header>

        <section class="player-tour__list" aria-label="Tournament details">
          <app-tournament-v2-page [embedded]="true" />
        </section>
      </main>
    </div>
  `,
  styleUrl: './player-tournaments.component.scss',
})
export class PlayerTournamentDetailComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly tournamentEndpoint = inject(TournamentV2Endpoint);

  protected readonly player = signal<PlayerResource | null>(null);
  protected readonly tournament = signal<TournamentV2 | null>(null);

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const tournament = this.tournament();

    if (!tournament) {
      return [];
    }

    const entry =
      tournament.fee_model === 'free'
        ? 'Free entry'
        : tournament.fee_model === 'per_tournament'
          ? `₦${(tournament.tournament_fee_kobo / 100).toLocaleString('en-NG')} once per player`
          : 'Per event';

    return [
      {label: 'Dates', value: formatLongDateRange(tournament.start_date, tournament.end_date)},
      {label: 'Venue', value: [tournament.venue, tournament.state].filter(Boolean).join(', ')},
      {label: 'Events', value: tournament.events.length},
      {label: 'Entry', value: entry},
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

    this.tournamentEndpoint
      .publicDetails(this.route.snapshot.paramMap.get('slug') ?? '')
      .subscribe({
        next: (tournament) => this.tournament.set(tournament),
        error: () => this.tournament.set(null),
      });
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
