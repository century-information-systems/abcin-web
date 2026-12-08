import {Component, computed, input, signal} from '@angular/core';

/**
 * One leaderboard card. Extend the ranking resource rather than this interface
 * when M9 exposes rank movement and recent results.
 */
export interface RankingCard {
  id: string;
  discipline: 'badminton' | 'para';
  event: string;
  name: string;
  club: string;
  initials: string;
  photoUrl?: string;
  worldRank: string;
  worldDelta: string;
  points: string;
  pointsDelta: string;
  moves: {opponent: string; delta: number}[];
}

/**
 * "ABCIN World Rankings" band. Discipline selection lives here; the cards are
 * an input so M9 is a wiring change only.
 */
@Component({
  selector: 'app-world-rankings',
  standalone: true,
  template: `
    <section class="rankings-board">
      <h2 class="band-title band-title--dark">ABCIN World Rankings</h2>

      <div class="chip-row" role="group" aria-label="Discipline">
        @for (option of disciplines; track option.id) {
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
        @for (card of visible(); track card.id) {
          <article class="rank-card">
            <p class="rank-event">{{ card.event }}</p>

            <div class="rank-who">
              @if (card.photoUrl) {
                <img class="rank-avatar" [src]="card.photoUrl" [alt]="card.name" loading="lazy" />
              } @else {
                <span class="rank-avatar rank-avatar--empty" aria-hidden="true">{{ card.initials }}</span>
              }
              <div class="rank-identity">
                <h3>{{ card.name }}</h3>
                <p>{{ card.club }}</p>
              </div>
              <span class="rank-flag" role="img" aria-label="Nigeria"></span>
            </div>

            <div class="rank-stats">
              <div>
                <strong>{{ card.worldRank }}</strong>
                <small>{{ card.worldDelta }}</small>
              </div>
              <div>
                <strong>{{ card.points }}</strong>
                <small>{{ card.pointsDelta }}</small>
              </div>
            </div>

            @if (card.moves.length > 0) {
              <ul class="rank-moves">
                @for (move of card.moves; track move.opponent) {
                  <li>
                    <span>{{ move.opponent }}</span>
                    <strong [class.is-down]="move.delta < 0">
                      {{ move.delta > 0 ? '+' : '' }}{{ move.delta }}
                    </strong>
                  </li>
                }
              </ul>
            }
          </article>
        } @empty {
          <p class="band-empty">No rankings for this discipline yet.</p>
        }
      </div>
    </section>
  `,
  styleUrl: './world-rankings.component.scss',
})
export class WorldRankingsComponent {
  readonly cards = input.required<RankingCard[]>();

  protected readonly disciplines = [
    {id: 'badminton', label: 'Badminton'},
    {id: 'para', label: 'Para badminton'},
  ] as const;

  protected readonly active = signal<'badminton' | 'para'>('badminton');

  protected readonly visible = computed(() =>
    this.cards().filter((card) => card.discipline === this.active()),
  );
}
