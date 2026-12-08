import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {
  RankingCategory,
  RankingEntryResource,
  UnrankedPlayer,
  formatPointsChange,
  ordinal,
} from '../../api/models/ranking.model';
import {NotificationActions} from '../../store/notification/notification.actions';

/** What the editor works on: the saved rows plus the points being typed. */
interface DraftRow {
  player_id: number;
  player_name: string;
  club_name: string;
  initials: string;
  points: number;
  points_change: number;
}

/**
 * M9 "Rankings" — the Content Manager edits one category at a time and saves it
 * with a single bulk PATCH. Rank is the row's position: moving a player up or
 * down renumbers everyone on save, which is what a re-rank actually means.
 *
 * Switching category while there are unsaved points is blocked (the other
 * categories disable) so a stray click cannot silently drop an edit; Discard
 * reloads the saved board.
 */
@Component({
  selector: 'app-cm-rankings',
  standalone: true,
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Content manager</p>
          <h1>Rankings</h1>
          <p class="lede">
            Reorder a category, adjust points, then save. The public leaderboards and the
            player stat tiles read these same numbers.
          </p>
        </div>

        <div class="page__actions">
          <button type="button" class="ghost" [disabled]="!dirty() || saving()" (click)="discard()">
            Discard
          </button>
          <button
            type="button"
            class="btn btn--primary"
            data-action="save-rankings"
            [disabled]="!dirty() || saving() || loading()"
            (click)="save()"
          >
            {{ saving() ? 'Saving…' : dirty() ? 'Save rankings' : 'Saved' }}
          </button>
        </div>
      </header>

      <div class="board">
        <nav class="cats" aria-label="Ranking categories">
          @for (category of categories(); track category.id) {
            <button
              type="button"
              class="cat"
              [class.is-active]="category.id === activeId()"
              [disabled]="dirty() && category.id !== activeId()"
              [attr.data-category]="category.id"
              (click)="select(category.id)"
            >
              <span class="cat__name">{{ category.name }}</span>
              <small>{{ category.discipline === 'para' ? 'Para badminton' : 'Badminton' }}</small>
            </button>
          }
        </nav>

        <section class="pane">
          @if (loading()) {
            <p class="muted">Loading the leaderboard…</p>
          } @else {
            <header class="pane__head">
              <div>
                <h2>{{ active()?.name }}</h2>
                <p class="muted">
                  {{ active()?.period }} · {{ rows().length }} ranked · {{ unranked().length }} unranked
                </p>
              </div>
              @if (dirty()) {
                <span class="dirty">Unsaved changes</span>
              }
            </header>

            <div class="table-wrap">
              <table class="rankings">
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Player</th>
                    <th scope="col">Club</th>
                    <th scope="col">Points</th>
                    <th scope="col">Change</th>
                    <th scope="col"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of rows(); track row.player_id; let i = $index) {
                    <tr [attr.data-row]="row.player_id">
                      <td class="rank">{{ ordinal(i + 1) }}</td>
                      <td>
                        <span class="who">
                          <span class="avatar" aria-hidden="true">{{ row.initials }}</span>
                          <strong>{{ row.player_name }}</strong>
                        </span>
                      </td>
                      <td class="club">{{ row.club_name }}</td>
                      <td>
                        <input
                          class="points"
                          type="number"
                          min="0"
                          step="1"
                          [value]="row.points"
                          [attr.aria-label]="'Points for ' + row.player_name"
                          (input)="setPoints(i, $any($event.target).value)"
                        />
                      </td>
                      <td class="change" [class.is-down]="row.points_change < 0">
                        {{ formatPointsChange(row.points_change) }}
                      </td>
                      <td class="row__actions">
                        <button
                          type="button"
                          class="icon"
                          [disabled]="i === 0"
                          [attr.aria-label]="'Move ' + row.player_name + ' up'"
                          (click)="move(i, -1)"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          class="icon"
                          [disabled]="i === rows().length - 1"
                          [attr.aria-label]="'Move ' + row.player_name + ' down'"
                          (click)="move(i, 1)"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          class="icon icon--danger"
                          [attr.aria-label]="'Remove ' + row.player_name + ' from the ranking'"
                          (click)="remove(i)"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="muted">
                        Nobody is ranked in this category yet. Add a player below.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <section class="unranked">
              <h3>Unranked players</h3>
              <p class="muted">
                A player with no row here renders as “Unranked” on the public site rather than a
                broken tile.
              </p>

              <ul class="unranked__list">
                @for (player of unranked(); track player.player_id) {
                  <li>
                    <span class="who">
                      <span class="avatar" aria-hidden="true">{{ player.initials }}</span>
                      <strong>{{ player.player_name }}</strong>
                      <small>{{ player.club_name }}</small>
                    </span>
                    <button type="button" class="ghost" (click)="add(player)">Add to rankings</button>
                  </li>
                } @empty {
                  <li class="muted">Every player is ranked in this category.</li>
                }
              </ul>
            </section>
          }
        </section>
      </div>
    </section>
  `,
  styleUrl: './rankings.component.scss',
})
export class RankingsComponent implements OnInit {
  private readonly endpoint = inject(RankingEndpoint);
  private readonly store = inject(Store);

  protected readonly categories = signal<RankingCategory[]>([]);
  protected readonly activeId = signal<number | null>(null);
  protected readonly rows = signal<DraftRow[]>([]);
  protected readonly unranked = signal<UnrankedPlayer[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  /** Serialised rows as last saved — the dirty check against live edits. */
  private readonly savedSnapshot = signal('');

  protected readonly active = computed(
    () => this.categories().find((category) => category.id === this.activeId()) ?? null,
  );
  protected readonly dirty = computed(() => this.snapshot(this.rows()) !== this.savedSnapshot());

  protected readonly ordinal = ordinal;
  protected readonly formatPointsChange = formatPointsChange;

  ngOnInit(): void {
    this.endpoint.categories().subscribe({
      next: ({data}) => {
        this.categories.set(data);
        const first = data[0]?.id;

        if (first === undefined) {
          this.loading.set(false);
          return;
        }

        this.select(first);
      },
      error: (err) => {
        this.loading.set(false);
        this.notify('error', err.error?.message ?? 'The ranking categories could not be loaded.');
      },
    });
  }

  protected select(categoryId: number): void {
    this.activeId.set(categoryId);
    this.loading.set(true);

    this.endpoint.board(categoryId).subscribe({
      next: ({data}) => this.apply(data.entries, data.unranked),
      error: (err) => {
        this.loading.set(false);
        this.notify('error', err.error?.message ?? 'That leaderboard could not be loaded.');
      },
    });
  }

  protected move(index: number, direction: -1 | 1): void {
    const rows = [...this.rows()];
    const target = index + direction;

    if (target < 0 || target >= rows.length) {
      return;
    }

    const moved = rows[index];

    if (!moved) {
      return;
    }

    rows[index] = rows[target] as DraftRow;
    rows[target] = moved;
    this.rows.set(rows);
  }

  protected setPoints(index: number, value: string): void {
    const points = Number.parseInt(value, 10);

    this.rows.update((rows) =>
      rows.map((row, position) =>
        position === index ? {...row, points: Number.isNaN(points) ? 0 : Math.max(0, points)} : row,
      ),
    );
  }

  protected add(player: UnrankedPlayer): void {
    this.rows.update((rows) => [
      ...rows,
      {
        player_id: player.player_id,
        player_name: player.player_name,
        club_name: player.club_name,
        initials: player.initials,
        points: 0,
        points_change: 0,
      },
    ]);
    this.unranked.update((list) => list.filter((candidate) => candidate.player_id !== player.player_id));
  }

  protected remove(index: number): void {
    const row = this.rows()[index];

    if (!row) {
      return;
    }

    this.rows.update((rows) => rows.filter((_, position) => position !== index));
    this.unranked.update((list) =>
      [
        ...list,
        {
          player_id: row.player_id,
          player_name: row.player_name,
          club_name: row.club_name,
          initials: row.initials,
        },
      ].sort((a, b) => a.player_name.localeCompare(b.player_name)),
    );
  }

  protected save(): void {
    const categoryId = this.activeId();

    if (categoryId === null) {
      return;
    }

    this.saving.set(true);

    this.endpoint
      .save(categoryId, {
        rows: this.rows().map((row, index) => ({
          player_id: row.player_id,
          rank: index + 1,
          points: row.points,
        })),
      })
      .subscribe({
        next: ({data}) => {
          this.saving.set(false);
          this.apply(data.entries, data.unranked);
          this.notify('success', `${data.category.name} saved. The public rankings now show it.`);
        },
        error: (err) => {
          this.saving.set(false);
          this.notify('error', err.error?.message ?? 'Those rankings could not be saved.');
        },
      });
  }

  protected discard(): void {
    const categoryId = this.activeId();

    if (categoryId !== null) {
      this.select(categoryId);
    }
  }

  private apply(entries: RankingEntryResource[], unranked: UnrankedPlayer[]): void {
    const rows: DraftRow[] = entries.map((entry) => ({
      player_id: entry.player_id,
      player_name: entry.player_name,
      club_name: entry.club_name,
      initials: entry.initials,
      points: entry.points,
      points_change: entry.points_change,
    }));

    this.rows.set(rows);
    this.unranked.set(unranked);
    this.savedSnapshot.set(this.snapshot(rows));
    this.loading.set(false);
  }

  private snapshot(rows: DraftRow[]): string {
    return JSON.stringify(rows.map((row) => [row.player_id, row.points]));
  }

  private notify(level: 'success' | 'error', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
