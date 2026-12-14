import {Component, ElementRef, OnDestroy, OnInit, computed, inject, signal, viewChild} from '@angular/core';
import {forkJoin} from 'rxjs';
import {NewsArticleResource} from '../../api/models/news.model';
import {RankingResource} from '../../api/models/ranking.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {TournamentV2} from '../../api/models/tournament-v2.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {GalleryEndpoint} from '../../api/endpoints/gallery.endpoint';
import {GalleryPhotoResource} from '../../api/models/gallery.model';
import {LeaderEndpoint} from '../../api/endpoints/leader.endpoint';
import {LeaderGroup, LeaderResource} from '../../api/models/leader.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {formatLongDateRange} from '../../shared/date-formats';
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

    <section class="leadership" aria-labelledby="leadership-title">
      <header class="leadership__head">
        <div>
          <p class="eyebrow">Who we are</p>
          <h2 id="leadership-title">Our Leadership</h2>
        </div>
        <a class="leadership__all" routerLink="/leadership">Meet the full team</a>
      </header>

      @if (leaders().length) {
        <div class="leadership__viewport">
          <button type="button" class="leadership__nav leadership__nav--prev" aria-label="Slide leadership back" (click)="scrollLeaders(-1)">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 15 7 10l5.5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>

          <!-- Snap-scrolling rail: drag/wheel on touch, arrows on desktop. -->
          <ul class="leadership__track" #leaderTrack>
            @for (leader of leaders(); track leader.id) {
              <li class="leader-card">
                <div class="leader-card__photo">
                  @if (leader.photo_url) {
                    <img [src]="leader.photo_url" [alt]="leader.name" loading="lazy" />
                  } @else {
                    <span aria-hidden="true">{{ leader.name.slice(0, 1) }}</span>
                  }
                </div>
                <p class="leader-card__name">{{ leader.name }}</p>
                <p class="leader-card__role">{{ leader.position || groupLabel(leader.group) }}</p>
                <span class="leader-card__group">{{ groupLabel(leader.group) }}</span>
              </li>
            }
          </ul>

          <button type="button" class="leadership__nav leadership__nav--next" aria-label="Slide leadership forward" (click)="scrollLeaders(1)">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7.5 5 13 10l-5.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      }
    </section>

    <section class="highlights" aria-labelledby="highlights-title">
      <span class="highlights__badge">
        <img src="images/abcin-logo.png" alt="" width="56" height="56" />
      </span>
      <h2 id="highlights-title">Gallery Highlights</h2>

      <!-- Decorative: the bento track is duplicated for a seamless loop, so
           it reads to assistive tech as one image band and the CTA below
           carries the real destination. -->
      @if (galleryTrack().length) {
        <div class="gallery-marquee" aria-hidden="true">
          <div class="gallery-marquee__track">
            @for (photo of galleryTrack(); track $index) {
              <figure
                class="gallery-marquee__tile"
                [class.gallery-marquee__tile--tall]="isTallTile($index)"
                [class.gallery-marquee__tile--wide]="isWideTile($index)"
              >
                <img [src]="photo.imageUrl" alt="" loading="lazy" />
              </figure>
            }
          </div>
        </div>
      }

      <a class="highlights__cta" routerLink="/gallery">Explore the gallery</a>
    </section>
  `,
  styleUrl: './landing-page.component.scss',
})
export class LandingPageComponent implements OnInit, OnDestroy {
  private readonly newsEndpoint = inject(NewsEndpoint);
  private readonly rankingEndpoint = inject(RankingEndpoint);
  private readonly tournamentEndpoint = inject(TournamentV2Endpoint);
  private readonly galleryEndpoint = inject(GalleryEndpoint);
  private readonly leaderEndpoint = inject(LeaderEndpoint);
  private readonly leaderTrack = viewChild<ElementRef<HTMLElement>>('leaderTrack');

  // `stories` is a signal, not a plain field: this app runs zoneless, so a
  // plain field mutated from an async HTTP subscribe never triggers a
  // re-render — only a signal write does.
  protected readonly stories = signal<NewsArticleResource[]>([]);
  // Top of each category, combined — world-rankings.component.ts filters
  // client-side by card.player.category, same shape GET /rankings returns.
  protected readonly rankingCards = signal<RankingResource[]>([]);
  // Published gallery photos; the band duplicates the list so the marquee
  // loops seamlessly (translateX(-50%) lands on an identical frame).
  // Excos followed by the Board of Trustees — the two bodies a visitor
  // expects to meet first; past chairmen stay on the leadership page.
  protected readonly leaders = signal<LeaderResource[]>([]);
  protected readonly galleryPhotos = signal<GalleryPhotoResource[]>([]);
  protected readonly galleryTrack = computed(() => {
    const photos = this.galleryPhotos();
    return photos.length ? [...photos, ...photos] : [];
  });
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
    this.tournamentEndpoint.publicList().subscribe({
      next: (events) => {
        const published = events.filter((event) => event.status === 'published');
        this.liveTournaments.set(published);
        this.tournaments.set(published.map((event) => ({
          id: event.id, slug: event.slug, name: event.name, prize_pool: event.prize_pool_kobo,
          location: [event.venue, event.state].filter(Boolean).join(', '), start_date: event.start_date,
          end_date: event.end_date, registration_deadline: event.registration_closes_at.slice(0, 10),
          status: 'published', format: event.events[0]?.format ?? 'single_elim',
          categories: event.events.map((item) => item.name),
        })));
        this.activeTournamentIndex.set(0);
      },
      error: () => {
        this.liveTournaments.set([]);
        this.tournaments.set([]);
      },
    });
    forkJoin({
      active: this.rankingEndpoint.list({category: 'active', per_page: 4}),
      veteran: this.rankingEndpoint.list({category: 'veteran', per_page: 4}),
    }).subscribe(({active, veteran}) => this.rankingCards.set([...active.data, ...veteran.data]));
    // Twelve photos is enough for a two-row bento track at any width; the
    // endpoint already falls back to the bundled photos while the gallery
    // is still empty.
    this.galleryEndpoint.list({limit: 12}).subscribe((response) => this.galleryPhotos.set(response.data));
    forkJoin({
      exco: this.leaderEndpoint.list('exco'),
      bot: this.leaderEndpoint.list('bot'),
    }).subscribe(({exco, bot}) => this.leaders.set([...exco, ...bot]));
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

  protected groupLabel(group: LeaderGroup): string {
    switch (group) {
      case 'exco':
        return 'Executive Committee';
      case 'bot':
        return 'Board of Trustees';
      default:
        return 'Past Chairman';
    }
  }

  /** Slides the leadership rail by ~80% of its visible width. */
  protected scrollLeaders(direction: -1 | 1): void {
    const rail = this.leaderTrack()?.nativeElement;

    if (!rail) {
      return;
    }

    rail.scrollBy({left: direction * Math.round(rail.clientWidth * 0.8), behavior: 'smooth'});
  }

  /** Bento rhythm for the marquee: every fifth tile is tall, the one after next is wide. */
  protected isTallTile(index: number): boolean {
    return index % 5 === 0;
  }

  protected isWideTile(index: number): boolean {
    return index % 5 === 2;
  }

  protected showPreviousTournament(): void {
    if (this.tournaments().length > 0) {
      this.activeTournamentIndex.update((index) => (index - 1 + this.tournaments().length) % this.tournaments().length);
    }
  }

  protected showNextTournament(): void {
    if (this.tournaments().length > 0) {
      this.activeTournamentIndex.update((index) => (index + 1) % this.tournaments().length);
    }
  }

  // The three-card strip under the hero, built from real published
  // tournaments now that M10 is wired up (previously a hardcoded stand-in).
  protected readonly featuredTournaments = (): FeaturedTournamentCard[] => this.liveTournaments().slice(0, 3).map((event) => ({
    id: String(event.id), poster: 'crest', imageUrl: event.banner_url, title: event.name,
    location: [event.venue, event.state].filter(Boolean).join(', '),
    dates: formatLongDateRange(event.start_date, event.end_date), cta: 'View tournament',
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
