import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {PublicClubResource} from '../../api/models/club.model';
import {PublicClubEndpoint} from '../../api/endpoints/public-club.endpoint';
import {PublicPlayerEndpoint} from '../../api/endpoints/public-player.endpoint';
import {PublicPlayerResource} from '../../api/models/public-player.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {DATE_LONG} from '../../shared/date-formats';

/** CR-11/CR-12 — a club's public profile, including its publicly-shown excos. */
@Component({
  standalone: true,
  selector: 'app-club-details',
  imports: [...NAV_IMPORTS, DatePipe],
  template: `
    @if (club(); as club) {
      <article class="detail">
        <a routerLink="/clubs">← All clubs</a>

        <header class="detail__head">
          @if (club.logo_url) {
            <img class="detail__logo" [src]="club.logo_url" alt="" />
          } @else {
            <span class="detail__logo detail__logo--empty" aria-hidden="true">{{ initialsOf(club.name) }}</span>
          }
          <div>
            <p class="eyebrow">{{ club.state ?? 'Nigeria' }} · {{ club.club_code }}</p>
            <h1>{{ club.name }}</h1>
          </div>
        </header>

        <dl class="info">
          <div>
            <dt>Chairman</dt>
            <dd>{{ club.chairman_name ?? '—' }}</dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd>{{ club.registration_date ? (club.registration_date | date: DATE_LONG) : '—' }}</dd>
          </div>
          @if (club.members_count !== undefined) {
            <div>
              <dt>Members</dt>
              <dd>{{ club.members_count }}</dd>
            </div>
          }
        </dl>

        @if (statGroups().length) {
          <section class="stats">
            <h2>Who plays here</h2>
            @for (group of statGroups(); track group.title) {
              <div class="stats__group">
                <h3>{{ group.title }}</h3>
                <div class="stats__grid">
                  @for (row of group.rows; track row.label) {
                    <div class="stat">
                      <strong>{{ row.count }}</strong>
                      <span>{{ row.label }}</span>
                    </div>
                  }
                </div>
              </div>
            }
          </section>
        }

        @if (roster().length) {
          <section class="roster">
            <h2>Players</h2>
            <div class="roster__strip">
              @for (player of roster(); track player.player_code) {
                <a class="roster__player" [routerLink]="['/players', player.player_code]">
                  @if (player.photo_url) {
                    <img [src]="player.photo_url" [alt]="player.name" loading="lazy" />
                  } @else {
                    <span class="roster__blank" aria-hidden="true">{{ initialsOf(player.name) }}</span>
                  }
                  <span class="roster__name">{{ player.name }}</span>
                </a>
              }
            </div>
            @if (rosterTotal() > roster().length) {
              <a class="roster__more" [routerLink]="['/players']" [queryParams]="{club: club.club_code}">
                See all {{ rosterTotal() }} players →
              </a>
            }
          </section>
        }

        @if (club.excos.length) {
          <section class="excos">
            <h2>Club Executives</h2>
            <div class="excos__grid">
              @for (exco of club.excos; track exco.id) {
                <div class="exco-card">
                  @if (exco.photo_url) {
                    <img class="exco-card__photo" [src]="exco.photo_url" alt="" />
                  } @else {
                    <span class="exco-card__photo exco-card__photo--empty" aria-hidden="true">{{ initialsOf(exco.name) }}</span>
                  }
                  <strong>{{ exco.name }}</strong>
                  <span class="exco-card__role">{{ exco.title || exco.role }}</span>
                </div>
              }
            </div>
          </section>
        }
      </article>
    } @else if (club() === null) {
      <article class="detail">
        <a routerLink="/clubs">← All clubs</a>
        <h1>Club not found</h1>
        <p>That club may not be active, or the link may be incorrect.</p>
      </article>
    }
  `,
  styles: `
    .detail { max-width: 920px; min-height: 600px; margin: auto; padding: 72px 24px; }
    a { color: var(--abcin-brand); font-weight: 800; text-decoration: none; }
    .eyebrow { color: var(--abcin-brand); text-transform: uppercase; font-weight: 800; font-size: .75rem; margin: 0; }
    h1 { font-size: clamp(2.5rem, 6vw, 4rem); letter-spacing: -.05em; margin: .25rem 0 0; }

    .detail__head { display: flex; gap: 20px; align-items: center; margin-top: 48px; }
    .detail__logo { flex: 0 0 auto; width: 132px; height: 132px; border-radius: 50%; object-fit: contain; background: #fff; border: 3px solid #dcfce7; padding: 6px; }
    .detail__logo--empty { display: grid; place-items: center; color: var(--abcin-brand); font-weight: 800; font-size: 2.2rem; }

    .info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; margin: 2.5rem 0; }
    .info dt { color: #6b7280; font-size: .8rem; font-weight: 600; margin-bottom: .25rem; }
    .info dd { margin: 0; font-size: 1.05rem; font-weight: 700; }

    /* Category and gender sit side by side so the section uses the page
       width instead of leaving a long empty column beside two tiles. */
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px 28px; margin: 0 0 2.75rem; }
    .stats h2 { grid-column: 1 / -1; margin: 0; font-size: 1.5rem; }
    .roster h2, .excos h2 { font-size: 1.5rem; margin-bottom: 1.25rem; }
    .stats__group h3 { margin: 0 0 .55rem; color: #6b7280; font-size: .72rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
    .stats__grid { display: flex; flex-wrap: wrap; gap: 12px; }
    .stat {
      display: grid;
      flex: 1 1 140px;
      max-width: 210px;
      gap: 2px;
      padding: 14px 16px;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      background: #fff;
    }
    .stat strong { font-size: 1.5rem; line-height: 1.1; }
    .stat span { color: #6b7280; font-size: .78rem; }

    .roster { margin: 0 0 2.75rem; }
    /* A horizontal strip rather than a grid: it is a taste of the roster,
       with the full searchable list one tap away. */
    .roster__strip {
      display: flex;
      gap: 14px;
      overflow-x: auto;
      padding-bottom: 8px;
      scroll-snap-type: x proximity;
    }
    .roster__player {
      display: flex;
      flex: 0 0 96px;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: inherit;
      font-weight: 500;
      text-align: center;
      text-decoration: none;
      scroll-snap-align: start;
    }
    .roster__player img, .roster__blank {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      object-fit: cover;
      background: #f3f4f6;
    }
    .roster__blank { display: grid; place-items: center; color: var(--abcin-brand); font-weight: 800; }
    .roster__name {
      width: 100%;
      overflow: hidden;
      font-size: .76rem;
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .roster__player:hover .roster__name { color: var(--abcin-brand); text-decoration: underline; }
    .roster__more { display: inline-block; margin-top: 12px; font-size: .86rem; }

    .excos h2 { font-size: 1.5rem; margin-bottom: 1.25rem; }
    .excos__grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
    .exco-card {
      display: flex;
      flex: 0 1 218px;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 16px;
      border-radius: 12px;
      background: white;
      box-shadow: 0 12px 36px rgb(17 24 39 / 8%);
      text-align: center;
    }
    .exco-card__photo { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; background: #f3f4f6; }
    .exco-card__photo--empty { display: grid; place-items: center; color: var(--abcin-brand); font-weight: 800; }
    .exco-card__role { color: #6b7280; font-size: .82rem; text-transform: capitalize; }

    @media (max-width: 760px) {
      .detail { padding: 48px 18px; }
      .detail__head { gap: 14px; margin-top: 32px; }
      .detail__logo, .detail__logo--empty { width: 96px; height: 96px; }
      .detail__logo--empty { font-size: 1.7rem; }
      .info { grid-template-columns: 1fr 1fr; }
      .exco-card { flex-basis: calc(50% - 8px); }
    }
  `,
})
export class ClubDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly publicClubEndpoint = inject(PublicClubEndpoint);
  private readonly publicPlayerEndpoint = inject(PublicPlayerEndpoint);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly roster = signal<PublicPlayerResource[]>([]);
  protected readonly rosterTotal = signal(0);

  // undefined = still loading, null = confirmed not found, else the club.
  protected readonly club = signal<PublicClubResource | null | undefined>(undefined);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('clubId'));

    if (!id) {
      this.club.set(null);

      return;
    }

    this.publicClubEndpoint.details(id).subscribe({
      next: (club) => {
        this.club.set(club);
        this.loadRoster(club.club_code);
      },
      error: () => this.club.set(null),
    });
  }

  /**
   * A taste of the roster, from the directory endpoint that already serves
   * the public players page. Failing quietly is right here: the club's own
   * details have already rendered, and an empty strip just hides itself.
   */
  private loadRoster(clubCode: string): void {
    this.publicPlayerEndpoint.list({club: clubCode, per_page: 12}).subscribe({
      next: ({data, meta}) => {
        this.roster.set(data);
        this.rosterTotal.set(meta.total);
      },
      error: () => this.roster.set([]),
    });
  }

  /**
   * Category and gender counts, kept as two labelled groups so a missing
   * category and a missing gender never collapse into duplicate tiles.
   * Buckets of zero are dropped — "0 veterans" is noise, not information.
   */
  protected readonly statGroups = computed(() => {
    const stats = this.club()?.member_stats;
    if (!stats) return [];

    const toRows = (buckets: Record<string, number>) =>
      Object.entries(buckets)
        .filter(([, count]) => count > 0)
        .map(([label, count]) => ({
          label: label === 'Not recorded' ? label : label.charAt(0).toUpperCase() + label.slice(1),
          count,
        }));

    return [
      {title: 'Category', rows: toRows(stats.by_category)},
      {title: 'Gender', rows: toRows(stats.by_gender)},
    ].filter((group) => group.rows.length);
  });

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }
}
