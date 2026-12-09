import {Component, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {
  PLAYER_CATEGORIES,
  PLAYER_STATUSES,
  PlayerCategory,
  PlayerResource,
  PlayerStatus,
  membershipOf,
  maskNin,
  playerAge,
} from '../../api/models/player.model';
import {PlayerRanking, ordinal} from '../../api/models/ranking.model';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * M4 "Player Management" — the Super Admin / Secretary listing the plan puts
 * next to Clubs Management. Filters are the three the plan names (status, club,
 * category) plus search; the drawer reuses the same endpoint the player sees.
 *
 * TODO(M4-backend): GET /players?search=&status=&category=&club_id=&page= and
 * GET /players/{id}/ranking.
 */
@Component({
  selector: 'app-admin-players',
  standalone: true,
  imports: [...TABLE_IMPORTS],
  templateUrl: './players.html',
  styleUrl: './players.scss',
})
export class PlayersComponent implements OnInit {
  private readonly players = inject(PlayerEndpoint);
  private readonly rankings = inject(RankingEndpoint);
  private readonly store = inject(Store);

  protected readonly statuses = PLAYER_STATUSES;
  protected readonly categories = PLAYER_CATEGORIES;
  protected readonly maskNin = maskNin;
  protected readonly ordinal = ordinal;

  protected readonly search = signal('');
  protected readonly status = signal<PlayerStatus | ''>('');
  protected readonly category = signal<PlayerCategory | ''>('');
  protected readonly clubId = signal<number | null>(null);
  protected readonly page = signal(1);

  protected readonly rows = signal<PlayerResource[]>([]);
  protected readonly clubs = signal<{id: number; name: string}[]>([]);
  protected readonly meta = signal<PaginationMeta>({current_page: 1, per_page: 12, total: 0, last_page: 1});
  protected readonly loading = signal(true);

  protected readonly selected = signal<PlayerResource | null>(null);
  protected readonly selectedRanking = signal<PlayerRanking[]>([]);

  protected readonly membershipOf = membershipOf;
  protected readonly ageOf = playerAge;

  ngOnInit(): void {
    // Club options come from the roster itself so the filter can never offer a
    // club nobody belongs to.
    this.players.list({per_page: 200}).subscribe(({data}) => {
      const seen = new Map<number, string>();

      for (const player of data) {
        for (const membership of player.memberships) {
          seen.set(membership.club_id, membership.club_name);
        }
      }

      this.clubs.set(
        [...seen.entries()].map(([id, name]) => ({id, name})).sort((a, b) => a.name.localeCompare(b.name)),
      );
    });

    this.load();
  }

  protected apply(): void {
    this.page.set(1);
    this.load();
  }

  protected reset(): void {
    this.search.set('');
    this.status.set('');
    this.category.set('');
    this.clubId.set(null);
    this.page.set(1);
    this.load();
  }

  protected go(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected view(player: PlayerResource): void {
    this.selected.set(player);
    this.selectedRanking.set([]);
    this.rankings.forPlayer(player.id).subscribe(({data}) => this.selectedRanking.set(data));
  }

  protected close(): void {
    this.selected.set(null);
    this.selectedRanking.set([]);
  }

  protected primaryClub(player: PlayerResource): string {
    return membershipOf(player, 'primary')?.club_name ?? '—';
  }

  protected secondaryClub(player: PlayerResource): string {
    return membershipOf(player, 'secondary')?.club_name ?? '—';
  }

  private load(): void {
    this.loading.set(true);

    this.players
      .list({
        search: this.search(),
        status: this.status(),
        category: this.category(),
        club_id: this.clubId(),
        page: this.page(),
        per_page: 12,
      })
      .subscribe({
        next: ({data, meta}) => {
          this.rows.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.store.dispatch(
            NotificationActions.show({
              level: 'error',
              message: err.error?.message ?? 'The player list could not be loaded.',
            }),
          );
        },
      });
  }
}
