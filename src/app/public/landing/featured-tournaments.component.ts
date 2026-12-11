import {Component, input} from '@angular/core';
import {NAV_IMPORTS} from '../../shared/shared-imports';

export interface FeaturedTournamentCard {
  id: string;
  /** Which poster treatment to draw in the card's image slot. */
  poster: 'federation' | 'crest' | 'bwf';
  badge?: string;
  title: string;
  titleTone?: 'brand' | 'ink';
  series?: string;
  location: string;
  dates: string;
  cta: string;
  ctaTone?: 'brand' | 'muted';
  link: string;
  imageUrl?: string | null;
}

/**
 * The three-card tournament strip that sits under the hero. Cards come in
 * through an input so the bracket/date wiring is a data change, not a
 * template change.
 */
@Component({
  selector: 'app-featured-tournaments',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="featured" aria-label="Featured tournaments">
      <div class="featured__rail">
        @for (card of cards(); track card.id) {
          <article class="tournament-card">
            <div class="tournament-card__poster" [attr.data-poster]="card.poster">
              @if (card.imageUrl) { <img class="tournament-card__banner" [src]="card.imageUrl" alt="" /> }
              @if (card.badge) {
                <span class="tournament-card__badge">{{ card.badge }}</span>
              }
              @if (!card.imageUrl) { @switch (card.poster) {
                @case ('crest') {
                  <img class="tournament-card__crest" src="images/abcin-logo.png" alt="" />
                }
                @case ('bwf') {
                  <span class="tournament-card__wordmark" aria-hidden="true">BWF</span>
                }
                @default {
                  <span class="tournament-card__roundel" aria-hidden="true">BFN</span>
                }
              } }
            </div>

            <div class="tournament-card__body">
              <h3
                class="tournament-card__title"
                [class.tournament-card__title--brand]="card.titleTone === 'brand'"
              >
                {{ card.title }}
              </h3>
              @if (card.series) {
                <p class="tournament-card__series">{{ card.series }}</p>
              }
              <p class="tournament-card__meta">{{ card.location }}</p>
              <p class="tournament-card__meta">{{ card.dates }}</p>
              <a
                class="tournament-card__cta"
                [class.tournament-card__cta--muted]="card.ctaTone === 'muted'"
                [routerLink]="card.link"
              >
                {{ card.cta }}
              </a>
            </div>
          </article>
        }
      </div>

      <div class="featured__footer">
        <a class="featured__all" routerLink="/tournaments">All tournaments</a>
      </div>
    </section>
  `,
  styleUrl: './featured-tournaments.component.scss',
})
export class FeaturedTournamentsComponent {
  readonly cards = input.required<FeaturedTournamentCard[]>();
}
