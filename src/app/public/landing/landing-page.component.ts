import {Component, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {NewsArticleResource} from '../../api/models/news.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {RankingBoard, formatPointsChange, ordinal} from '../../api/models/ranking.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {
  FeaturedTournamentCard,
  FeaturedTournamentsComponent,
} from './featured-tournaments.component';
import {LatestStoriesComponent} from './latest-stories.component';
import {LiveMatchCard, LiveScoresComponent} from './live-scores.component';
import {RankingCard, WorldRankingsComponent} from './world-rankings.component';
import {TournamentsGridComponent} from './tournaments-grid.component';

@Component({
  standalone: true,
  selector: 'app-landing',
  imports: [
    ...NAV_IMPORTS,
    FeaturedTournamentsComponent,
    LatestStoriesComponent,
    LiveScoresComponent,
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
              <span>{{ activeTournamentIndex + 1 }} / {{ tournaments.length }}</span>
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

    <app-featured-tournaments [cards]="featuredTournaments" />

    <app-latest-stories id="news" [stories]="stories" />

    <app-live-scores [matches]="matchCards" />

    <app-world-rankings id="rankings" [cards]="rankingCards" />

    <app-tournaments-grid id="tournaments" [tournaments]="tournaments" />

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
  private readonly tournamentEndpoint = inject(TournamentEndpoint);

  protected stories: NewsArticleResource[] = [];
  protected tournaments: TournamentResource[] = [];
  protected activeTournamentIndex = 0;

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
    return this.tournaments[this.activeTournamentIndex] ?? this.tournaments[0];
  }

  ngOnInit(): void {
    this.newsEndpoint.list().subscribe((response) => {
      this.stories = response.data;
    });
    this.tournamentEndpoint.list().subscribe((response) => {
      this.tournaments = response.data;
      this.activeTournamentIndex = 0;
    });
    // M9 — the leaderboards are the Content Manager's numbers, not sample data.
    this.rankingEndpoint.boards().subscribe((response) => {
      this.rankingCards = response.data.map((board) => this.toRankingCard(board));
    });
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
    if (this.tournaments.length > 0) {
      this.activeTournamentIndex =
        (this.activeTournamentIndex - 1 + this.tournaments.length) % this.tournaments.length;
    }
  }

  protected showNextTournament(): void {
    if (this.tournaments.length > 0) {
      this.activeTournamentIndex = (this.activeTournamentIndex + 1) % this.tournaments.length;
    }
  }

  // The three-card strip under the hero. Like the live-scores sample data
  // below, these stand in until the tournaments endpoint carries event series,
  // poster art and result links (M10).
  protected readonly featuredTournaments: FeaturedTournamentCard[] = [
    {
      id: 'featured-african-youth',
      poster: 'federation',
      title: 'Repositioning Badminton For Sustainable Growth',
      titleTone: 'brand',
      series: 'ALL AFRICAN YOUTH GAME 2025',
      location: 'Luanda, Angola',
      dates: 'Thursday 11 - Monday 15 December 2025',
      cta: 'View results',
      link: '/tournaments',
    },
    {
      id: 'featured-masters',
      poster: 'crest',
      badge: 'Live',
      title: 'ABCIN Masters 2025',
      location: 'National Stadium MKO Abiola, Abuja',
      dates: 'Tuesday 7 - Sunday 12 January 2025',
      cta: 'Live scores',
      link: '/match-centre',
    },
    {
      id: 'featured-kumamoto',
      poster: 'bwf',
      title: 'Kumamoto Masters',
      series: 'Japan 2025',
      location: 'Kumamoto, Japan',
      dates: 'Tuesday 14 - Sunday 19 January 2025',
      cta: 'View draws',
      ctaTone: 'muted',
      link: '/tournaments',
    },
  ];

  // Live match cards still stand in — the match centre arrives with M10's
  // bracket engine.
  protected readonly matchCards: LiveMatchCard[] = [
    {id: 'live-1', state: 'live', status: 'Live - Men', competition: 'ABCIN Festival Cup', category: 'Doubles - Male - 10:00AM - 11:00AM', monogram: 'AFC'},
    {id: 'live-2', state: 'live', status: 'Live - Women', competition: 'African Youth Games', category: 'Singles - Female - 11:00AM - 12:00PM', monogram: 'AYG'},
    {id: 'more-1', state: 'more', status: 'Upcoming - Men', competition: 'ABCIN National Open', category: 'Doubles - Mixed - 2:00PM - 3:00PM', monogram: 'ANO'},
    {id: 'more-2', state: 'more', status: 'Upcoming - Women', competition: 'Lagos Junior Open', category: 'Singles - Female - 3:00PM - 4:00PM', monogram: 'LJO'},
    {id: 'last-1', state: 'last', status: 'Final - Men', competition: 'ABCIN Festival Cup', category: 'Doubles - Male - 08:00AM - 09:00AM', monogram: 'AFC'},
    {id: 'last-2', state: 'last', status: 'Final - Women', competition: 'African Youth Games', category: 'Singles - Female - 09:00AM - 10:00AM', monogram: 'AYG'},
  ];

  protected rankingCards: RankingCard[] = [];

  /**
   * One card per ranking category, led by its current number one. Opponent-level
   * movement needs the per-match history that arrives with M10's results, so
   * `moves` stays empty and the card hides that list until then.
   */
  private toRankingCard(board: RankingBoard): RankingCard {
    const leader = board.entries[0];

    return {
      id: `rank-${board.category.id}`,
      discipline: board.category.discipline,
      event: `${board.category.name} · ${board.category.period}`,
      name: leader?.player_name ?? 'Unranked',
      club: leader?.club_name ?? 'No player ranked yet',
      initials: leader?.initials ?? '—',
      worldRank: leader ? ordinal(leader.rank) : '—',
      worldDelta: '—',
      points: leader ? leader.points.toLocaleString('en-NG') : '—',
      pointsDelta: leader ? formatPointsChange(leader.points_change) : '—',
      moves: [],
    };
  }
}
