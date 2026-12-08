import {Component, OnInit, inject, signal} from '@angular/core';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  TournamentResource,
  formatDateRange,
  formatDay,
  formatLabel,
} from '../../api/models/tournament.model';
import {formatNaira} from '../../api/models/payment.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * Public "/tournaments" — the "All Events" list M2 stubbed. Only published
 * tournaments come back from the endpoint, so a draft is never linkable.
 */
@Component({
  selector: 'app-tournaments-page',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="events">
      <header class="head">
        <p class="eyebrow">Compete</p>
        <h1>Tournaments</h1>
        <p class="lede">Every published ABCIN event, with its categories and prize pool.</p>
      </header>

      @if (loading()) {
        <p class="muted">Loading the calendar…</p>
      } @else {
        <ul class="list">
          @for (event of tournaments(); track event.id) {
            <li class="event" [attr.data-tournament]="event.id">
              <div class="event__date">
                <strong>{{ formatDay(event.start_date) }}</strong>
                <small>{{ formatDateRange(event.start_date, event.end_date) }}</small>
              </div>

              <div class="event__body">
                <p class="event__meta">{{ formatLabel(event.format) }} · {{ event.location }}</p>
                <h2>
                  <a [routerLink]="['/tournaments', event.slug]">{{ event.name }}</a>
                </h2>
                <ul class="chips">
                  @for (category of event.categories; track category) {
                    <li>{{ category }}</li>
                  }
                </ul>
              </div>

              <div class="event__side">
                <p class="prize">{{ formatNaira(event.prize_pool) }}</p>
                <small>Reg. closes {{ formatDay(event.registration_deadline) }}</small>
                <a class="action" [routerLink]="['/tournaments', event.slug]">Enter</a>
              </div>
            </li>
          } @empty {
            <li class="muted">No tournaments are open yet — check back soon.</li>
          }
        </ul>
      }
    </section>
  `,
  styleUrl: './tournaments-page.component.scss',
})
export class TournamentsPageComponent implements OnInit {
  private readonly endpoint = inject(TournamentEndpoint);

  protected readonly tournaments = signal<TournamentResource[]>([]);
  protected readonly loading = signal(true);

  protected readonly formatDateRange = formatDateRange;
  protected readonly formatDay = formatDay;
  protected readonly formatLabel = formatLabel;
  protected readonly formatNaira = formatNaira;

  ngOnInit(): void {
    this.endpoint.list().subscribe(({data}) => {
      this.tournaments.set(
        [...data].sort((a, b) => a.start_date.localeCompare(b.start_date)),
      );
      this.loading.set(false);
    });
  }
}
