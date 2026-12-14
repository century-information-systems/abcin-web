import {Component, OnInit, inject, signal} from '@angular/core';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {PublicPlayerResource, PLAYER_ZONES} from '../../api/models/public-player.model';
import {PublicPlayerEndpoint} from '../../api/endpoints/public-player.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 24, total: 0, last_page: 1};

/**
 * Public players directory. Verified (active) players only — the API
 * decides that; this page just lists what /public/players returns and
 * links each card to the player's profile.
 */
@Component({
  standalone: true,
  selector: 'app-players-page',
  imports: [...NAV_IMPORTS],
  template: `
    <section class="players-page">
      <p class="eyebrow">ABCIN Players</p>
      <h1>Players</h1>
      <p class="lede">Every verified ABCIN player, with their club and competitive record.</p>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search players"
          placeholder="Search by name or player code"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="submitSearch()"
        />

        <select aria-label="Filter by category" [value]="category()" (change)="onCategoryChange($event)">
          <option value="">All categories</option>
          <option value="active">Active</option>
          <option value="veteran">Veteran</option>
        </select>

        <select aria-label="Filter by zone" [value]="zone()" (change)="onZoneChange($event)">
          <option value="">All zones</option>
          @for (option of zones; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>

        <button type="button" (click)="submitSearch()">Search</button>
      </div>

      @if (players().length) {
        <div class="players-grid">
          @for (player of players(); track player.player_code) {
            <a class="player-pill" [routerLink]="['/players', player.player_code]">
              <span class="player-pill__avatars">
                @if (player.photo_url) {
                  <img class="player-pill__avatar" [src]="player.photo_url" [alt]="player.name" loading="lazy" />
                } @else {
                  <span class="player-pill__avatar player-pill__avatar--empty" aria-hidden="true">{{ initialsOf(player.name) }}</span>
                }
                @if (player.club?.logo_url) {
                  <img
                    class="player-pill__club-logo"
                    [src]="player.club!.logo_url!"
                    [alt]="player.club!.name + ' logo'"
                    loading="lazy"
                  />
                } @else if (player.club) {
                  <span class="player-pill__club-logo player-pill__club-logo--empty" aria-hidden="true">
                    {{ initialsOf(player.club!.name) }}
                  </span>
                }
              </span>

              <span class="player-pill__body">
                <strong>{{ player.name }}</strong>
                <span class="player-pill__meta">{{ player.club?.name ?? 'No club yet' }}</span>
                <span class="player-pill__meta">{{ player.player_code }} · {{ player.category }}</span>
              </span>
            </a>
          }
        </div>
      } @else {
        <p class="empty">
          @if (loading()) {
            Loading players…
          } @else {
            No verified players match that search yet.
          }
        </p>
      }

      @if (meta().last_page > 1) {
        <footer class="pager">
          <button type="button" [disabled]="meta().current_page <= 1" (click)="goToPage(meta().current_page - 1)">
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }} · {{ meta().total }} players</span>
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
    .players-page { max-width: 1180px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: clamp(3rem, 7vw, 5rem); letter-spacing: -.05em; margin: 0 0 .25rem; }
    .lede { color: #6b7280; font-size: 1.05rem; margin: 0 0 2rem; }

    .toolbar { display: flex; gap: .75rem; margin-bottom: 2rem; flex-wrap: wrap; }
    .toolbar input,
    .toolbar select {
      flex: 1 1 200px;
      padding: .7rem .9rem;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: white;
      font-size: .95rem;
      font-family: inherit;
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

    .players-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 14px;
    }
    .player-pill {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 16px;
      border: 1px solid #e5e7eb;
      border-radius: 999px;
      background: white;
      color: inherit;
      text-decoration: none;
      transition: box-shadow .15s ease, border-color .15s ease, transform .15s ease;
    }
    .player-pill:hover {
      border-color: #bbf7d0;
      box-shadow: 0 8px 20px rgb(17 24 39 / 8%);
      transform: translateY(-1px);
    }
    .player-pill__avatars { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .player-pill__avatar {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      object-fit: cover;
      background: #eef1f4;
      flex-shrink: 0;
    }
    .player-pill__avatar--empty {
      display: grid;
      place-items: center;
      color: var(--abcin-brand);
      font-size: 1.05rem;
      font-weight: 900;
    }
    .player-pill__club-logo {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      object-fit: contain;
      background: white;
      border: 1px solid #e5e7eb;
      padding: 2px;
      flex-shrink: 0;
    }
    .player-pill__club-logo--empty {
      display: grid;
      place-items: center;
      color: #4b5563;
      font-size: .55rem;
      font-weight: 800;
    }
    .player-pill__body { display: grid; gap: 1px; min-width: 0; }
    .player-pill__body strong {
      font-size: .95rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .player-pill__meta {
      color: #6b7280;
      font-size: .76rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media (max-width: 560px) { .players-grid { grid-template-columns: 1fr; } }

    .empty { color: #6b7280; padding: 2rem 0; }

    .pager { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-top: 2.5rem; color: #6b7280; }
    .pager button {
      padding: .5rem 1.1rem;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: white;
      font-weight: 600;
      cursor: pointer;
    }
    .pager button:disabled { opacity: .4; cursor: not-allowed; }

  `,
})
export class PlayersPageComponent implements OnInit {
  private readonly publicPlayerEndpoint = inject(PublicPlayerEndpoint);

  protected readonly zones = PLAYER_ZONES;

  protected readonly players = signal<PublicPlayerResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly search = signal('');
  protected readonly category = signal('');
  protected readonly zone = signal('');

  ngOnInit(): void {
    this.load(1);
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected onCategoryChange(event: Event): void {
    this.category.set((event.target as HTMLSelectElement).value);
    this.load(1);
  }

  protected onZoneChange(event: Event): void {
    this.zone.set((event.target as HTMLSelectElement).value);
    this.load(1);
  }

  protected submitSearch(): void {
    this.load(1);
  }

  protected goToPage(page: number): void {
    this.load(page);
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  private load(page: number): void {
    this.loading.set(true);

    this.publicPlayerEndpoint
      .list({
        search: this.search() || undefined,
        category: this.category() || undefined,
        zone: this.zone() || undefined,
        page,
      })
      .subscribe({
        next: ({data, meta}) => {
          this.players.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: () => {
          this.players.set([]);
          this.loading.set(false);
        },
      });
  }
}
