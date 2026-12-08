import {Component, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {NewsArticleResource} from '../../api/models/news.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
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
        <h1>Where champions<br />come to play</h1>
        <p class="hero-text">
          Follow the latest news, track player rankings, and discover the tournaments
          shaping the future of Nigerian badminton.
        </p>
        @if (featuredTournament; as featured) {
          <a class="primary-action" [routerLink]="['/tournaments', featured.slug]">View tournament</a>
          <div class="hero-carousel" role="group" aria-label="Featured tournament">
            <p aria-live="polite">{{ featured.name }} · {{ featured.location }}</p>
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

    <app-latest-stories id="news" [stories]="stories()" />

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
  private readonly tournamentEndpoint = inject(TournamentEndpoint);

  // `stories` is a signal, not a plain field: this app runs zoneless, so a
  // plain field mutated from an async HTTP subscribe never triggers a
  // re-render — only a signal write does. `tournaments`/`activeTournamentIndex`
  // don't need this yet since TournamentEndpoint is still a synchronous mock
  // (M10 will need the same fix once it becomes a real HTTP call).
  protected readonly stories = signal<NewsArticleResource[]>([]);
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
    this.newsEndpoint.list().subscribe((response) => this.stories.set(response.data));
    this.tournamentEndpoint.list().subscribe((response) => {
      this.tournaments = response.data;
      this.activeTournamentIndex = 0;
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

  // The three-card strip under the hero. Like the live-scores and rankings
  // sample data below, these stand in until the tournaments endpoint carries
  // event series, poster art and result links.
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

  // Sample cards until the match and ranking endpoints expose these fields.
  // Logo and photo slots stay empty so the templates render initials tiles;
  // drop real assets in and they take over via the *Url fields.
  protected readonly matchCards: LiveMatchCard[] = [
    {id: 'live-1', state: 'live', status: 'Live - Men', competition: 'ABCIN Festival Cup', category: 'Doubles - Male - 10:00AM - 11:00AM', monogram: 'AFC'},
    {id: 'live-2', state: 'live', status: 'Live - Women', competition: 'African Youth Games', category: 'Singles - Female - 11:00AM - 12:00PM', monogram: 'AYG'},
    {id: 'more-1', state: 'more', status: 'Upcoming - Men', competition: 'ABCIN National Open', category: 'Doubles - Mixed - 2:00PM - 3:00PM', monogram: 'ANO'},
    {id: 'more-2', state: 'more', status: 'Upcoming - Women', competition: 'Lagos Junior Open', category: 'Singles - Female - 3:00PM - 4:00PM', monogram: 'LJO'},
    {id: 'last-1', state: 'last', status: 'Final - Men', competition: 'ABCIN Festival Cup', category: 'Doubles - Male - 08:00AM - 09:00AM', monogram: 'AFC'},
    {id: 'last-2', state: 'last', status: 'Final - Women', competition: 'African Youth Games', category: 'Singles - Female - 09:00AM - 10:00AM', monogram: 'AYG'},
  ];

  protected readonly rankingCards: RankingCard[] = [
    {
      id: 'rank-1',
      discipline: 'badminton',
      event: 'Olympic Paris 2024',
      name: 'Aiseli Sheu',
      club: 'All Stars Badminton Club',
      initials: 'AS',
      worldRank: '1st',
      worldDelta: '+1',
      points: '02',
      pointsDelta: '+2',
      moves: [
        {opponent: 'Nikolai Osipov', delta: 1},
        {opponent: 'Mathias Boe', delta: 2},
        {opponent: 'Lin Tsu', delta: 1},
        {opponent: 'Yongxian Zhang', delta: 1},
        {opponent: 'Rong Lanbao', delta: 1},
        {opponent: 'Yuki Lin', delta: 1},
        {opponent: 'Koki Watanabe', delta: 1},
        {opponent: 'Ratchanok Intanon', delta: 1},
        {opponent: 'Hendra Setiawan', delta: 1},
      ],
    },
    {
      id: 'rank-2',
      discipline: 'badminton',
      event: 'Olympic Paris 2024',
      name: 'Meriem Ennes Bolaji',
      club: 'Compass Badminton Club',
      initials: 'MB',
      worldRank: '1st',
      worldDelta: '+1',
      points: '03',
      pointsDelta: '+1',
      moves: [
        {opponent: 'Marcus Gideon', delta: 1},
        {opponent: 'Viktor Axelsen', delta: 1},
        {opponent: 'Chen Ching', delta: 1},
        {opponent: 'Lee Zii Jia', delta: 1},
        {opponent: 'Kento Momota', delta: 1},
        {opponent: 'Jonatan Christie', delta: 1},
        {opponent: 'Shi Yuqi', delta: 1},
        {opponent: 'Anthony Ginting', delta: 1},
        {opponent: 'Kiran George', delta: 1},
      ],
    },
    {
      id: 'rank-3',
      discipline: 'para',
      event: 'Para Badminton Worlds 2024',
      name: 'Chinwe Okafor',
      club: 'Abuja Para Badminton Club',
      initials: 'CO',
      worldRank: '1st',
      worldDelta: '+2',
      points: '04',
      pointsDelta: '+3',
      moves: [
        {opponent: 'Daiki Kajiwara', delta: 2},
        {opponent: 'Cheah Liek Hou', delta: 1},
        {opponent: 'Qu Zimo', delta: 1},
        {opponent: 'Suhas Yathiraj', delta: 1},
        {opponent: 'Lucas Mazur', delta: 1},
        {opponent: 'Pramod Bhagat', delta: -1},
      ],
    },
    {
      id: 'rank-4',
      discipline: 'para',
      event: 'Para Badminton Worlds 2024',
      name: 'Tunde Bakare',
      club: 'Lagos Para Badminton Club',
      initials: 'TB',
      worldRank: '2nd',
      worldDelta: '+1',
      points: '05',
      pointsDelta: '+2',
      moves: [
        {opponent: 'Fredy Setiawan', delta: 1},
        {opponent: 'Hikmat Ramdani', delta: 1},
        {opponent: 'Maudy Jaenal', delta: 1},
        {opponent: 'Khalid Anwar', delta: -1},
      ],
    },
  ];
}