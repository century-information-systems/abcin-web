import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentV2, TournamentWinner} from '../../api/models/tournament-v2.model';

interface ShowcaseEntry {
  winner: TournamentWinner;
  tournament: TournamentV2;
  year: string;
}

/**
 * Recent champions, pulled off the public tournament list, which already
 * carries its winners. Three components on the landing page want that same
 * list, so TournamentV2Endpoint.publicList() shares one in-flight request
 * between them rather than this one adding a third round trip.
 *
 * Renders nothing at all when no winners have been recorded. A section
 * reading "no champions yet" on the home page would be worse than no
 * section, and ABCIN's archive starts out empty.
 */
@Component({
  selector: 'app-winners-showcase',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (entries().length) {
      <section class="winners" aria-labelledby="winners-title">
        <header>
          <p class="eyebrow">Roll of honour</p>
          <h2 id="winners-title">Champions</h2>
        </header>

        <div class="grid">
          @for (entry of entries(); track entry.winner.id) {
            <a class="card" [routerLink]="['/tournaments', entry.tournament.slug]">
              @if (entry.winner.photo_url) {
                <img [src]="entry.winner.photo_url" [alt]="entry.winner.player_name" loading="lazy" />
              } @else {
                <span class="card__blank" aria-hidden="true">{{ initialsOf(entry.winner.player_name) }}</span>
              }
              <div class="card__body">
                <strong>
                  {{ entry.winner.player_name }}@if (entry.winner.partner_name) {
                    <span> &amp; {{ entry.winner.partner_name }}</span>
                  }
                </strong>
                @if (entry.winner.club_name) {
                  <span class="card__club">{{ entry.winner.club_name }}</span>
                }
                <span class="card__event">
                  {{ entry.tournament.name }}
                  @if (entry.winner.event?.name) {
                    <span> · {{ entry.winner.event!.name }}</span>
                  }
                </span>
                <span class="card__year">{{ entry.year }}</span>
              </div>
            </a>
          }
        </div>
      </section>
    }
  `,
  styles: [
    `
      .winners {
        max-width: 1180px;
        margin: 0 auto;
        padding: 72px 24px;
      }
      header {
        margin-bottom: 2rem;
      }
      .eyebrow {
        margin: 0 0 0.5rem;
        color: var(--abcin-brand, #137d40);
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      h2 {
        margin: 0;
        font-size: clamp(1.9rem, 4vw, 2.8rem);
        letter-spacing: -0.03em;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(0, 240px));
        justify-content: center;
        gap: 20px;
      }
      .card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 22px 18px;
        border: 1px solid #e5e7eb;
        border-radius: 18px;
        background: #fff;
        box-shadow: 0 14px 34px rgb(17 24 39 / 7%);
        color: inherit;
        text-align: center;
        text-decoration: none;
        transition:
          transform 0.15s ease,
          border-color 0.15s ease;
      }
      .card:hover {
        border-color: #bbf7d0;
        transform: translateY(-2px);
      }
      .card:focus-visible {
        outline: 2px solid var(--abcin-brand, #137d40);
        outline-offset: 2px;
      }
      .card img,
      .card__blank {
        width: 116px;
        height: 116px;
        margin-bottom: 0.5rem;
        border: 3px solid #dcfce7;
        border-radius: 50%;
        background: #f3f4f6;
        object-fit: cover;
      }
      .card__blank {
        display: grid;
        place-items: center;
        color: var(--abcin-brand, #137d40);
        font-size: 1.5rem;
        font-weight: 800;
      }
      .card__body {
        display: grid;
        gap: 3px;
      }
      .card strong {
        font-size: 1rem;
        line-height: 1.3;
      }
      .card__club {
        color: var(--abcin-brand, #137d40);
        font-size: 0.8rem;
        font-weight: 700;
      }
      .card__event {
        color: #4b5563;
        font-size: 0.82rem;
        line-height: 1.45;
      }
      .card__year {
        color: #6b7280;
        font-size: 0.76rem;
      }
      @media (max-width: 640px) {
        .winners {
          padding: 56px 18px;
        }
      }
    `,
  ],
})
export class WinnersShowcaseComponent implements OnInit {
  private readonly api = inject(TournamentV2Endpoint);
  private readonly tournaments = signal<TournamentV2[]>([]);

  /** Newest tournaments first, capped so the home page stays a summary. */
  protected readonly entries = computed<ShowcaseEntry[]>(() =>
    this.tournaments()
      .filter((tournament) => (tournament.winners?.length ?? 0) > 0)
      .sort((a, b) => b.start_date.localeCompare(a.start_date))
      .flatMap((tournament) =>
        (tournament.winners ?? []).map((winner) => ({
          winner,
          tournament,
          year: tournament.start_date.slice(0, 4),
        })),
      )
      .slice(0, 8),
  );

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  ngOnInit(): void {
    this.api.publicList().subscribe((data) => this.tournaments.set(data));
  }
}
