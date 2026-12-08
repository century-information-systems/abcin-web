import {Component, computed, input, signal} from '@angular/core';
import {RankingCategory, RankingResource} from '../../api/models/ranking.model';

/**
 * "ABCIN World Rankings" band. Category selection (Active/Veteran) lives
 * here; the cards are an input straight off GET /rankings (M9).
 */
@Component({
  selector: 'app-world-rankings',
  standalone: true,
  template: `
    <section class="rankings-board">
      <h2 class="band-title band-title--dark">ABCIN World Rankings</h2>

      <div class="chip-row" role="group" aria-label="Category">
        @for (option of categories; track option.id) {
          <button
            type="button"
            class="chip chip--dark"
            [class.is-active]="active() === option.id"
            [attr.aria-pressed]="active() === option.id"
            (click)="active.set(option.id)"
          >{{ option.label }}</button>
        }
      </div>

      <div class="rank-grid">
        @for (card of visible(); track card.player.id) {
          <article class="rank-card">
            <div class="rank-who">
              @if (card.player.photo_url) {
                <img class="rank-avatar" [src]="card.player.photo_url" [alt]="card.player.name" loading="lazy" />
              } @else {
                <span class="rank-avatar rank-avatar--empty" aria-hidden="true">{{ initialsOf(card.player.name) }}</span>
              }
              <div class="rank-identity">
                <h3>{{ card.player.name }}</h3>
                <p>{{ card.player.club ?? 'Unattached' }}</p>
              </div>
              <span class="rank-flag" role="img" aria-label="Nigeria"></span>
            </div>

            <div class="rank-stats">
              <div>
                <strong>#{{ card.rank }}</strong>
                <small>{{ deltaLabel(card.delta) }}</small>
              </div>
              <div>
                <strong>{{ card.points }}</strong>
                <small>points</small>
              </div>
            </div>

            <ul class="rank-moves">
              @for (move of card.recent_moves; track $index) {
                <li>
                  <span>{{ move.opponent }}</span>
                  <strong [class.is-down]="move.result === 'loss'">
                    {{ move.result === 'win' ? '+' : '-' }}{{ move.points }}
                  </strong>
                </li>
              } @empty {
                <li><span>No matches recorded yet</span></li>
              }
            </ul>
          </article>
        } @empty {
          <p class="band-empty">No rankings for this category yet.</p>
        }
      </div>
    </section>
  `,
  styleUrl: './world-rankings.component.scss',
})
export class WorldRankingsComponent {
  readonly cards = input.required<RankingResource[]>();

  protected readonly categories: {id: RankingCategory; label: string}[] = [
    {id: 'active', label: 'Active'},
    {id: 'veteran', label: 'Veteran'},
  ];

  protected readonly active = signal<RankingCategory>('active');

  protected readonly visible = computed(() =>
    this.cards().filter((card) => card.player.category === this.active()),
  );

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected deltaLabel(delta: number | null): string {
    if (delta === null) {
      return 'New';
    }

    if (delta === 0) {
      return 'No change';
    }

    return delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`;
  }
}
