import {Component, computed, input, signal} from '@angular/core';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * One match card. Replace with the real match resource once M10 exposes
 * per-match competition details.
 */
export interface LiveMatchCard {
  id: string;
  state: 'more' | 'live' | 'last';
  status: string;
  competition: string;
  category: string;
  monogram: string;
  logoUrl?: string;
}

/**
 * "Live Scores" band. The tab filter lives here; the match list is an input so
 * the data source can be swapped without touching this component.
 */
@Component({
  selector: 'app-live-scores',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="live-scores">
      <h2 class="band-title">Live Scores</h2>

      <div class="chip-row" role="group" aria-label="Filter matches">
        @for (filter of filters; track filter.id) {
          <button
            type="button"
            class="chip"
            [class.is-active]="active() === filter.id"
            [attr.aria-pressed]="active() === filter.id"
            (click)="active.set(filter.id)"
          >{{ filter.label }}</button>
        }
      </div>

      <div class="match-grid">
        @for (match of visible(); track match.id) {
          <article class="match-card" [attr.data-state]="match.state">
            <span class="match-badge">{{ match.status }}</span>
            <div class="match-body">
              @if (match.logoUrl) {
                <img class="match-logo" [src]="match.logoUrl" [alt]="match.competition" loading="lazy" />
              } @else {
                <span class="match-logo match-logo--empty" aria-hidden="true">{{ match.monogram }}</span>
              }
              <p class="match-detail">
                {{ match.competition }}<br />{{ match.category }}
              </p>
            </div>
            <a class="match-cta" routerLink="/calendar">Add to calendar</a>
          </article>
        } @empty {
          <p class="band-empty">No matches in this view yet.</p>
        }
      </div>

      <a class="outline-cta" routerLink="/tournaments">Explore tournaments</a>
    </section>
  `,
  styleUrl: './live-scores.component.scss',
})
export class LiveScoresComponent {
  readonly matches = input.required<LiveMatchCard[]>();

  protected readonly filters = [
    {id: 'more', label: 'More matches'},
    {id: 'live', label: 'Live matches'},
    {id: 'last', label: 'Last matches'},
  ] as const;

  protected readonly active = signal<'more' | 'live' | 'last'>('live');

  protected readonly visible = computed(() =>
    this.matches().filter((match) => match.state === this.active()),
  );
}
