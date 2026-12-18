import {Component, computed, input} from '@angular/core';
import {TournamentResource, formatDateRange} from '../../api/models/tournament.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * "Upcoming Tournaments" band. Data comes in through an input so M10 is a
 * wiring change only.
 */
@Component({
  selector: 'app-tournaments-grid',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="tournaments">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Compete</p>
          <h2>Upcoming Tournaments</h2>
        </div>
        <a routerLink="/tournaments">View all tournaments <span>→</span></a>
      </div>

      <div class="tournament-grid">
        @for (tournament of visibleTournaments(); track tournament.slug) {
          <article>
            <div class="tournament-date">
              <strong>{{ formatRange(tournament.start_date, tournament.end_date) }}</strong>
            </div>
            <div>
              <p>{{ tournament.location }}</p>
              <h3>{{ tournament.name }}</h3>
              <a [routerLink]="['/tournaments', tournament.slug]">View details →</a>
            </div>
          </article>
        }
      </div>
    </section>
  `,
  styleUrl: './tournaments-grid.component.scss',
})
export class TournamentsGridComponent {
  readonly tournaments = input.required<TournamentResource[]>();

  /** The home page shows a preview only; the full list lives on /tournaments. */
  protected readonly visibleTournaments = computed(() => this.tournaments().slice(0, 4));

  protected readonly formatRange = formatDateRange;
}
