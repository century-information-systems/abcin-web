import {Component, input} from '@angular/core';
import {TournamentResource, dayOf, monthOf} from '../../api/models/tournament.model';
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
      </div>

      <div class="tournament-grid">
        @for (tournament of tournaments(); track tournament.slug) {
          <article>
            <div class="tournament-date">
              <strong>{{ dayOf(tournament.start_date) }}</strong
              ><span>{{ monthOf(tournament.start_date) }}</span>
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

  protected readonly dayOf = dayOf;
  protected readonly monthOf = monthOf;
}
