import {Component, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {forkJoin} from 'rxjs';
import {NewsArticleResource} from '../../api/models/news.model';
import {RankingResource} from '../../api/models/ranking.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentV2} from '../../api/models/tournament-v2.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {
  FeaturedTournamentCard,
  FeaturedTournamentsComponent,
} from './featured-tournaments.component';
import {LatestStoriesComponent} from './latest-stories.component';
import {WorldRankingsComponent} from './world-rankings.component';
import {TournamentsGridComponent} from './tournaments-grid.component';

@Component({
  standalone: true,
  selector: 'app-landing',
  imports: [
    ...NAV_IMPORTS,
    FeaturedTournamentsComponent,
    LatestStoriesComponent,
    WorldRankingsComponent,
    TournamentsGridComponent,
  ],
  template: `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">The home of badminton in Nigeria</p>
        <h1>Where <span class="hero-accent">champions</span><br />come to play</h1>
        <p class="hero-text">
          Follow the latest news, track player rankings, and discover the tournaments
          shaping the future of Nigerian badminton.
        </p>
        @if (featuredTournament; as featured) {
          <a class="primary-action" [routerLink]="['/tournaments', featured.slug]">View tournament</a>
          <div class="hero-carousel" role="group" aria-label="Featured tournament">
            <div class="carousel-meta">
              <span class="carousel-label">Next up</span>
              <p aria-live="polite">{{ featured.name }} · {{ featured.location }}</p>
            </div>
            <div class="carousel-controls">
              <button type="button" aria-label="Previous tournament" (click)="showPreviousTournament()">←</button>
              <span>{{ activeTournamentIndex() + 1 }} / {{ tournaments().length }}</span>
              <button type="button" aria-label="Next tournament" (click)="showNextTournament()">→</button>
            </div>
          </div>
        } @else {
          <a class="primary-action" routerLink="/news">Read the latest news</a>
        }
      </div>
      <div class="hero-court" aria-hidden="true">
        <div class="hero-slides">
          @for (slide of heroSlides; track slide; let i = $index) {
            <img class="hero-slide" [class.is-active]="i === currentSlide()" [src]="slide" alt="" />
          }
        </div>
      </div>
    </section>

    <app-featured-tournaments [cards]="featuredTournaments()" />

    <app-latest-stories id="news" [stories]="stories()" />

    <app-world-rankings id="rankings" [cards]="rankingCards()" />

    <app-tournaments-grid id="tournaments" [tournaments]="tournaments()" />

    <section class="affiliations" aria-labelledby="affiliations-title">
      <h2 id="affiliations-title">Our Affiliations</h2>
      <ul class="affiliations__list">
        @for (affiliation of affiliations; track affiliation.name) {
          <li class="affiliations__item">
            <span class="affiliations__mark">{{ affiliation.short }}</span>
            <span class="affiliations__name">{{ affiliation.name }}</span>
          </li>
        }
      </ul>
    </section>

    <section class="highlights" aria-labelledby="highlights-title">
      <span class="highlights__badge">
        <img src="images/abcin-logo.png" alt="" width="56" height="56" />
      </span>
      <h2 id="highlights-title">All Video Highlights</h2>
      <a class="highlights__cta" routerLink="/highlights">View all</a>
    </section>
  `,
  styleUrl: './landing-page.component.scss',
})
export class LandingPageComponent implements OnInit, OnDestroy {
  private readonly newsEndpoint = inject(NewsEndpoint);
  private readonly rankingEndpoint = inject(RankingEndpoint);
  private readonly tournamentEndpoint = inject(TournamentV2Endpoint);

  // `stories` is a signal, not a plain field: this app runs zoneless, so a
  // plain field mutated from an async HTTP subscribe never triggers a
  // re-render — only a signal write does. `tournaments`/`activeTournamentIndex`
  // don't need this yet since TournamentEndpoint is still a synchronous mock
  // (M10 will need the same fix once it becomes a real HTTP call).
  protected readonly stories = signal<NewsArticleResource[]>([]);
  // Top of each category, combined — world-rankings.component.ts filters
  // client-side by card.player.category, same shape GET /rankings returns.
  protected readonly rankingCards = signal<RankingResource[]>([]);
  protected readonly tournaments = signal<TournamentResource[]>([]);
  protected readonly activeTournamentIndex = signal(0);
  private readonly liveTournaments = signal<TournamentV2[]>([]);

  // Decorative slideshow of ABCIN event photography. The panel is aria-hidden,
  // so the slides carry no alt text — they fade in and out for atmosphere only.
  protected readonly heroSlides = [
    '/images/hero/plateau-governors-cup-arena.jpg',
    '/images/hero/lamido-fombina-runners-up.jpg',
    '/images/hero/plateau-2026-first-position.jpg',
    '/images/hero/festival-final-celebration.jpg',
  ];
  protected readonly currentSlide = signal(0);

  private slideTimer?: ReturnType<typeof setInterval>;

  protected get featuredTournament(): TournamentResource | undefined {
    return this.tournaments()[this.activeTournamentIndex()] ?? this.tournaments()[0];
  }

  ngOnInit(): void {
    this.newsEndpoint.list().subscribe((response) => this.stories.set(response.data));
    this.tournamentEndpoint.publicList().subscribe({next: events => {
      const published = events.filter(event => event.status === 'published');
      this.liveTournaments.set(published);
      this.tournaments.set(published.map(event => ({
        id: event.id, slug: event.slug, name: event.name, prize_pool: event.prize_pool_kobo,
        location: [event.venue, event.state].filter(Boolean).join(', '), start_date: event.start_date,
        end_date: event.end_date, registration_deadline: event.registration_closes_at.slice(0, 10),
        status: 'published', format: event.events[0]?.format ?? 'single_elim',
        categories: event.events.map(item => item.name),
      })));
      this.activeTournamentIndex.set(0);
    }, error: () => {
      this.liveTournaments.set([]); this.tournaments.set([]);
    }});
    forkJoin({
      active: this.rankingEndpoint.list({category: 'active', per_page: 4}),
      veteran: this.rankingEndpoint.list({category: 'veteran', per_page: 4}),
    }).subscribe(({active, veteran}) => this.rankingCards.set([...active.data, ...veteran.data]));
    this.startSlideshow();
  }

  ngOnDestroy(): void {
    if (this.slideTimer) {
      clearInterval(this.slideTimer);
    }
  }

  // Advance the hero photo every few seconds; reduced-motion users keep the
  // first frame instead of a looping fade.
  private startSlideshow(): void {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || this.heroSlides.length < 2) {
      return;
    }

    this.slideTimer = setInterval(() => {
      this.currentSlide.update((index) => (index + 1) % this.heroSlides.length);
    }, 6000);
  }

  protected showPreviousTournament(): void {
    if (this.tournaments().length > 0) {
      this.activeTournamentIndex.update(index => (index - 1 + this.tournaments().length) % this.tournaments().length);
    }
  }

  protected showNextTournament(): void {
    if (this.tournaments().length > 0) {
      this.activeTournamentIndex.update(index => (index + 1) % this.tournaments().length);
    }
  }

  protected readonly featuredTournaments = () : FeaturedTournamentCard[] => this.liveTournaments().slice(0, 3).map(event => ({
    id: String(event.id), poster: 'crest', imageUrl: event.banner_url, title: event.name,
    location: [event.venue, event.state].filter(Boolean).join(', '),
    dates: `${event.start_date} to ${event.end_date}`, cta: 'View tournament',
    link: `/tournaments/${event.slug}`,
  }));

  // CR-14 — static for now; swap `short` for real logos once the client
  // supplies them (text wordmarks in the meantime, same as the featured
  // tournaments strip's own placeholder posters above).
  protected readonly affiliations: {short: string; name: string}[] = [
    {short: 'BFN', name: 'Badminton Federation of Nigeria'},
    {short: 'BWF', name: 'Badminton World Federation'},
    {short: 'BCA', name: 'Badminton Confederation of Africa'},
  ];
}
