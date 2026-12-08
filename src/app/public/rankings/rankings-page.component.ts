import {Component, OnInit, inject, signal} from '@angular/core';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {
  RankingBoard,
  RankingCategory,
  formatPointsChange,
  ordinal,
} from '../../api/models/ranking.model';

/**
 * Public "/ranking" — M9's published leaderboards. It reads exactly what the
 * Content Manager saved: rank, points and the points movement per player. A
 * player with no row in the category is listed under "Unranked" rather than
 * being hidden, which is the plan's "—/Unranked, not a broken UI state" rule.
 */
@Component({
  selector: 'app-rankings-page',
  standalone: true,
  template: `
    <section class="rankings">
      <header class="head">
        <p class="eyebrow">Rankings</p>
        <h1>ABCIN World Rankings</h1>
        <p class="lede">
          The official national leaderboards, published by the ABCIN content team.
        </p>
      </header>

      <nav class="tabs" aria-label="Ranking categories">
        @for (category of categories(); track category.id) {
          <button
            type="button"
            class="tab"
            [class.is-active]="board()?.category?.id === category.id"
            [attr.data-category]="category.id"
            (click)="select(category.id)"
          >
            {{ category.name }}
          </button>
        }
      </nav>

      @if (board(); as current) {
        <p class="meta">
          {{ current.category.name }} · {{ current.category.period }} ·
          {{ current.entries.length }} ranked
        </p>

        <div class="table-wrap">
          <table class="board">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Player</th>
                <th scope="col">Club</th>
                <th scope="col">Points</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of current.entries; track entry.id) {
                <tr>
                  <td class="rank">{{ ordinal(entry.rank) }}</td>
                  <td>
                    <span class="who">
                      <span class="avatar" aria-hidden="true">{{ entry.initials }}</span>
                      <strong>{{ entry.player_name }}</strong>
                    </span>
                  </td>
                  <td class="club">{{ entry.club_name }}</td>
                  <td class="points">{{ formatPoints(entry.points) }}</td>
                  <td class="change" [class.is-down]="entry.points_change < 0">
                    {{ formatPointsChange(entry.points_change) }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="muted">No players are ranked in this category yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <section class="unranked">
          <h2>Unranked</h2>
          <p class="muted">Players who have not been ranked in this category yet.</p>
          <ul class="unranked__list">
            @for (player of current.unranked; track player.player_id) {
              <li>
                <span class="who">
                  <span class="avatar" aria-hidden="true">{{ player.initials }}</span>
                  <strong>{{ player.player_name }}</strong>
                  <small>{{ player.club_name }}</small>
                </span>
                <span class="badge">Unranked</span>
              </li>
            } @empty {
              <li class="muted">Every registered player holds a rank in this category.</li>
            }
          </ul>
        </section>
      } @else {
        <p class="muted">Loading the rankings…</p>
      }
    </section>
  `,
  styleUrl: './rankings-page.component.scss',
})
export class RankingsPageComponent implements OnInit {
  private readonly endpoint = inject(RankingEndpoint);

  protected readonly categories = signal<RankingCategory[]>([]);
  protected readonly board = signal<RankingBoard | null>(null);

  protected readonly ordinal = ordinal;
  protected readonly formatPointsChange = formatPointsChange;

  ngOnInit(): void {
    this.endpoint.categories().subscribe(({data}) => {
      this.categories.set(data);
      const first = data[0]?.id;

      if (first !== undefined) {
        this.select(first);
      }
    });
  }

  protected select(categoryId: number): void {
    this.endpoint.board(categoryId).subscribe(({data}) => this.board.set(data));
  }

  protected formatPoints(points: number): string {
    return points.toLocaleString('en-NG');
  }
}
