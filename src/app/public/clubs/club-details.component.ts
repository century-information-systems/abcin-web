import {Component, OnInit, inject, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {PublicClubResource} from '../../api/models/club.model';
import {PublicClubEndpoint} from '../../api/endpoints/public-club.endpoint';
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
    .detail__logo { flex: 0 0 auto; width: 84px; height: 84px; border-radius: 50%; object-fit: cover; background: #f3f4f6; }
    .detail__logo--empty { display: grid; place-items: center; color: var(--abcin-brand); font-weight: 800; font-size: 1.5rem; }

    .info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; margin: 2.5rem 0; }
    .info dt { color: #6b7280; font-size: .8rem; font-weight: 600; margin-bottom: .25rem; }
    .info dd { margin: 0; font-size: 1.05rem; font-weight: 700; }

    .excos h2 { font-size: 1.5rem; margin-bottom: 1.25rem; }
    .excos__grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
    .exco-card {
      display: flex;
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
      .info { grid-template-columns: 1fr 1fr; }
      .excos__grid { grid-template-columns: repeat(2, 1fr); }
    }
  `,
})
export class ClubDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly publicClubEndpoint = inject(PublicClubEndpoint);

  protected readonly DATE_LONG = DATE_LONG;

  // undefined = still loading, null = confirmed not found, else the club.
  protected readonly club = signal<PublicClubResource | null | undefined>(undefined);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('clubId'));

    if (!id) {
      this.club.set(null);

      return;
    }

    this.publicClubEndpoint.details(id).subscribe({
      next: (club) => this.club.set(club),
      error: () => this.club.set(null),
    });
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }
}
