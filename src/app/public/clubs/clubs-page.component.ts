import {Component, OnInit, inject, signal} from '@angular/core';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {PublicClubResource} from '../../api/models/club.model';
import {PublicClubEndpoint} from '../../api/endpoints/public-club.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 20, total: 0, last_page: 1};

/**
 * CR-11 — the public, logged-out-visible clubs directory. Active clubs
 * only; see PublicClubEndpoint/PublicClubResource for exactly what's shown.
 */
@Component({
  standalone: true,
  selector: 'app-clubs-page',
  imports: [...NAV_IMPORTS],
  template: `
    <section class="clubs-page">
      <p class="eyebrow">ABCIN Clubs</p>
      <h1>Clubs</h1>
      <p class="lede">Every active ABCIN-affiliated badminton club across Nigeria.</p>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search clubs"
          placeholder="Search by club name"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="submitSearch()"
        />
        <input
          type="text"
          aria-label="Filter by state"
          placeholder="State (e.g. Lagos)"
          [value]="state()"
          (input)="onStateInput($event)"
          (keydown.enter)="submitSearch()"
        />
        <button type="button" (click)="submitSearch()">Search</button>
      </div>

      @if (clubs().length) {
        <div class="clubs-grid">
          @for (club of clubs(); track club.id) {
            <a class="club-card" [routerLink]="['/clubs', club.id]">
              @if (club.logo_url) {
                <img class="club-card__logo" [src]="club.logo_url" alt="" />
              } @else {
                <span class="club-card__logo club-card__logo--empty" aria-hidden="true">{{ initialsOf(club.name) }}</span>
              }
              <div class="club-card__body">
                <strong>{{ club.name }}</strong>
                <span class="club-card__meta">{{ club.state ?? 'Nigeria' }} · {{ club.club_code }}</span>
                @if (club.members_count !== undefined) {
                  <span class="club-card__meta">{{ club.members_count }} members</span>
                }
              </div>
            </a>
          }
        </div>
      } @else {
        <p class="empty">
          @if (loading()) {
            Loading clubs…
          } @else {
            No clubs match that search.
          }
        </p>
      }

      @if (meta().last_page > 1) {
        <footer class="pager">
          <button type="button" [disabled]="meta().current_page <= 1" (click)="goToPage(meta().current_page - 1)">
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <button
            type="button"
            [disabled]="meta().current_page >= meta().last_page"
            (click)="goToPage(meta().current_page + 1)"
          >
            Next
          </button>
        </footer>
      }
    </section>
  `,
  styles: `
    .clubs-page { max-width: 1180px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: clamp(3rem, 7vw, 5rem); letter-spacing: -.05em; margin: 0 0 .25rem; }
    .lede { color: #6b7280; font-size: 1.05rem; margin: 0 0 2rem; }

    .toolbar { display: flex; gap: .75rem; margin-bottom: 2rem; flex-wrap: wrap; }
    .toolbar input {
      flex: 1 1 220px;
      padding: .7rem .9rem;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      font-size: .95rem;
    }
    .toolbar button {
      padding: .7rem 1.5rem;
      border: none;
      border-radius: 8px;
      background: var(--abcin-brand);
      color: white;
      font-weight: 700;
      cursor: pointer;
    }

    .clubs-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .club-card {
      display: flex;
      gap: 14px;
      align-items: center;
      padding: 18px;
      border-radius: 12px;
      background: white;
      box-shadow: 0 12px 36px rgb(17 24 39 / 8%);
      text-decoration: none;
      color: inherit;
      transition: transform .15s ease;
    }
    .club-card:hover { transform: translateY(-2px); }
    .club-card__logo {
      flex: 0 0 auto;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      object-fit: cover;
      background: #f3f4f6;
    }
    .club-card__logo--empty {
      display: grid;
      place-items: center;
      color: var(--abcin-brand);
      font-weight: 800;
    }
    .club-card__body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .club-card__body strong { font-size: 1.05rem; }
    .club-card__meta { color: #6b7280; font-size: .82rem; }

    .empty { color: #6b7280; padding: 3rem 0; text-align: center; }

    .pager { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-top: 2.5rem; }
    .pager button {
      padding: .5rem 1rem;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: white;
      cursor: pointer;
    }
    .pager button:disabled { opacity: .5; cursor: not-allowed; }

    @media (max-width: 900px) { .clubs-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 600px) { .clubs-grid { grid-template-columns: 1fr; } }
  `,
})
export class ClubsPageComponent implements OnInit {
  private readonly publicClubEndpoint = inject(PublicClubEndpoint);

  protected readonly clubs = signal<PublicClubResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly search = signal('');
  protected readonly state = signal('');

  private page = 1;

  ngOnInit(): void {
    this.load();
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected onStateInput(event: Event): void {
    this.state.set((event.target as HTMLInputElement).value);
  }

  protected submitSearch(): void {
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  private load(): void {
    this.loading.set(true);

    this.publicClubEndpoint
      .list({search: this.search().trim(), state: this.state().trim(), page: this.page})
      .subscribe({
        next: ({data, meta}) => {
          this.clubs.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
