import {Component, inject, OnInit} from '@angular/core';
import {NewsArticleResource} from '../../api/models/news.model';
import {RankingResource} from '../../api/models/ranking.model';
import {TournamentResource} from '../../api/models/tournament.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

@Component({
  standalone: true,
  selector: 'app-landing',
  imports: [...NAV_IMPORTS],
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
        <div class="shuttlecock"></div>
        <div class="court-lines"></div>
      </div>
    </section>

    <section id="news" class="section">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Stay in the game</p>
          <h2>Latest Stories</h2>
        </div>
        <a routerLink="/news">All news <span>→</span></a>
      </div>

      <div class="news-grid">
        @for (story of stories; track story.slug; let featured = $first) {
          <article>
            <div class="story-image">
              @if (story.coverImageUrl; as coverImageUrl) {
                <img [src]="coverImageUrl" [alt]="story.title" loading="lazy" />
              }
              @if (featured) {
                <span class="eyebrow primary-action featured-badge">Featured</span>
              }
            </div>
            <div class="story-copy">
              <p>{{ story.publishedAt }} · {{ story.category }}</p>
              <h3>{{ story.title }}</h3>
              <a [routerLink]="['/news', story.slug]">Read story →</a>
            </div>
          </article>
        }
      </div>
    </section>

    <section class="scores">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Match centre</p>
          <h2>Live Scores</h2>
        </div>
      </div>

      <div class="matches">
        @for (match of matches; track match.title) {
          <article class="match-card">
            <div class="match-meta">
              <span [class.live]="match.live">{{ match.live ? 'Live' : match.status }}</span>
              <small>{{ match.time }}</small>
            </div>
            <h3>{{ match.title }}</h3>
            <div class="score-row">
              <strong>{{ match.home }}</strong>
              <span>{{ match.score }}</span>
              <strong>{{ match.away }}</strong>
            </div>
          </article>
        }
      </div>
    </section>

    <section id="rankings" class="rankings section">
      <div class="section-heading">
        <div>
          <p class="eyebrow">The best in Nigeria</p>
          <h2>ABCIN World Rankings</h2>
        </div>
        <span>Men's Singles</span>
      </div>

      <div class="ranking-table">
        <div class="table-header">
          <span>Rank</span><span>Player</span><span>Club</span><span>Points</span>
        </div>
        @for (player of rankings; track player.name) {
          <div class="table-row">
            <strong>{{ player.rank }}</strong>
            <div class="player-name"><span>{{ player.initials }}</span>{{ player.name }}</div>
            <span>{{ player.club }}</span>
            <strong>{{ player.points }}</strong>
          </div>
        }
      </div>
    </section>

    <section id="tournaments" class="tournaments section">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Compete</p>
          <h2>Upcoming Tournaments</h2>
        </div>
      </div>
      <div class="tournament-grid">
        @for (tournament of tournaments; track tournament.slug) {
          <article>
            <div class="tournament-date"><strong>{{ tournament.day }}</strong><span>{{ tournament.month }}</span></div>
            <div>
              <p>{{ tournament.location }}</p>
              <h3>{{ tournament.name }}</h3>
              <a [routerLink]="['/tournaments', tournament.slug]">View details →</a>
            </div>
          </article>
        }
      </div>
    </section>

    <section class="tv section" aria-labelledby="tv-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Watch and discover</p>
          <h2 id="tv-title">ABCIN TV</h2>
        </div>
      </div>
      <div class="tv-feature">
        <div class="tv-screen" aria-hidden="true">
          <span class="tv-mark">ABCIN TV</span>
        </div>
        <div class="tv-copy">
          <p class="eyebrow">Coming soon</p>
          <h3>Stories from the badminton court</h3>
          <p>
            Tournament highlights, player profiles, and stories from across Nigerian badminton
            will be featured here.
          </p>
          <span>Video programming is in preparation</span>
        </div>
      </div>
    </section>
  `,
  styleUrl: './landing-page.component.scss',
})
export class LandingPageComponent implements OnInit {
  private readonly newsEndpoint = inject(NewsEndpoint);
  private readonly rankingEndpoint = inject(RankingEndpoint);
  private readonly tournamentEndpoint = inject(TournamentEndpoint);

  protected stories: NewsArticleResource[] = [];
  protected rankings: RankingResource[] = [];
  protected tournaments: TournamentResource[] = [];
  protected activeTournamentIndex = 0;

  protected get featuredTournament(): TournamentResource | undefined {
    return this.tournaments[this.activeTournamentIndex] ?? this.tournaments[0];
  }

  ngOnInit(): void {
    this.newsEndpoint.list().subscribe((response) => {
      this.stories = response.data;
    });
    this.rankingEndpoint.list().subscribe((response) => (this.rankings = response.data));
    this.tournamentEndpoint.list().subscribe((response) => {
      this.tournaments = response.data;
      this.activeTournamentIndex = 0;
    });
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

  protected readonly matches = [
    {live: true, status: 'Live', time: 'Today · 14:30', title: 'National League · Quarter Final', home: 'Lagos Badminton Club', away: 'Abuja Racquets', score: '2 — 1'},
    {live: false, status: 'Upcoming', time: 'Today · 16:00', title: 'Men’s Singles · Round 16', home: 'T. Adeyemi', away: 'M. Bello', score: '—'},
  ];

}
