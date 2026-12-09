import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, switchMap, take} from 'rxjs';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  PlayerResource,
  PlayerStats,
  membershipOf,
  playerAge,
  maskNin,
} from '../../api/models/player.model';
import {PlayerRanking, ordinal} from '../../api/models/ranking.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationsBellComponent} from '../../shared/notifications-bell/notifications-bell.component';
import {AuthActions} from '../../store/auth/auth.actions';

/**
 * M4 player dashboard. The profile comes from the signed-in account
 * (GET /players/me — null means the wizard has not been submitted), the
 * numbers from the result book, and the rank/points tiles from the same M9
 * board the public /ranking page draws. Nothing is invented here, which is why
 * an unranked player reads "Unranked" with no points instead of a zero.
 *
 * TODO(M4-backend): GET /players/me, GET /players/{id}/stats and
 * GET /players/{id}/ranking.
 */
@Component({
  selector: 'app-player-dashboard',
  standalone: true,
  imports: [...TABLE_IMPORTS, RouterLink, NotificationsBellComponent],
  templateUrl: './player-dashboard.html',
  styleUrl: './player-dashboard.scss',
})
export class PlayerDashboard implements OnInit {
  private readonly players = inject(PlayerEndpoint);
  private readonly tournaments = inject(TournamentEndpoint);
  private readonly store = inject(Store);

  protected readonly player = signal<PlayerResource | null>(null);
  protected readonly stats = signal<PlayerStats>({matches: 0, wins: 0, losses: 0});
  protected readonly rankings = signal<PlayerRanking[]>([]);
  protected readonly events = signal<TournamentResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly primary = computed(() => {
    const player = this.player();

    return player ? membershipOf(player, 'primary') : null;
  });

  protected readonly secondary = computed(() => {
    const player = this.player();

    return player ? membershipOf(player, 'secondary') : null;
  });

  /** The best-placed board row, which is what the Rank/Points tiles show. */
  protected readonly bestRank = computed<PlayerRanking | null>(() => {
    const ranked = this.rankings().filter((row) => row.rank !== null);

    if (ranked.length === 0) {
      return null;
    }

    return ranked.reduce((best, row) => ((row.rank ?? 99) < (best.rank ?? 99) ? row : best));
  });

  protected readonly winRate = computed(() => {
    const {matches, wins} = this.stats();

    return matches === 0 ? 0 : Math.round((wins / matches) * 100);
  });

  protected readonly ordinal = ordinal;
  protected readonly maskNin = maskNin;

  protected age(): number | null {
    return playerAge(this.player()?.date_of_birth ?? null);
  }

  ngOnInit(): void {
    this.players
      .me()
      .pipe(
        take(1),
        switchMap((player) => this.load(player)),
      )
      .subscribe({
        next: ({player, dashboard, events}) => {
          this.player.set(player);
          this.stats.set(dashboard?.stats ?? {matches: 0, wins: 0, losses: 0});
          this.rankings.set(dashboard?.ranking ?? []);
          this.events.set(events);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.error?.message ?? 'Your dashboard could not be loaded.');
        },
      });
  }

  private load(player: PlayerResource | null): Observable<{
    player: PlayerResource | null;
    dashboard: {stats: PlayerStats; ranking: PlayerRanking[]} | null;
    events: TournamentResource[];
  }> {
    if (!player) {
      return forkJoin({events: this.tournaments.list()}).pipe(
        map(({events}) => ({player: null, dashboard: null, events: this.upcoming(events.data)})),
      );
    }

    return forkJoin({
      dashboard: this.players.dashboard(player),
      events: this.tournaments.list(),
    }).pipe(
      map(({dashboard, events}) => ({
        player,
        dashboard,
        events: this.upcoming(events.data),
      })),
    );
  }

  /** Published events, soonest first, capped at three for the side column. */
  private upcoming(rows: TournamentResource[]): TournamentResource[] {
    return [...rows]
      .filter((row) => row.status === 'published')
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 3);
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
