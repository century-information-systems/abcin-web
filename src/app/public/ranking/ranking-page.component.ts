import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {RankingCategory, RankingResource} from '../../api/models/ranking.model';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 20, total: 0, last_page: 1};
const PER_PAGE_OPTIONS = [10, 20, 50];

/** Public leaderboard — GET /rankings, one category at a time (M9). */
@Component({
  standalone: true,
  selector: 'app-ranking-page',
  imports: [...NAV_IMPORTS, FormsModule],
  template: `
    <section class="hero">
      <p class="eyebrow">ABCIN Rankings</p>
      <h1>Player Rankings</h1>
      <p class="lede">Points are earned from recorded match results and totalled within each category.</p>
    </section>

    <section class="toolbar">
      <label class="toolbar__field">
        <span>Category</span>
        <select [ngModel]="category()" (ngModelChange)="selectCategory($event)">
          @for (option of categories; track option.id) {
            <option [value]="option.id">{{ option.label }}</option>
          }
        </select>
      </label>

      <label class="toolbar__field toolbar__field--search">
        <span>Search</span>
        <div class="toolbar__search">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="9" cy="9" r="6.5" stroke="currentColor" stroke-width="1.6" />
            <path d="m17 17-3.6-3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
          <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="Search player or club…" />
        </div>
      </label>

      <label class="toolbar__field toolbar__field--narrow">
        <span>Per page</span>
        <select [ngModel]="meta().per_page" (ngModelChange)="changePerPage($event)">
          @for (option of perPageOptions; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>
      </label>
    </section>

    <section class="ranking-page">
      <div class="tabs" role="group" aria-label="Category">
        @for (option of categories; track option.id) {
          <button
            type="button"
            class="tab"
            [class.is-active]="category() === option.id"
            [attr.aria-pressed]="category() === option.id"
            (click)="selectCategory(option.id)"
          >{{ option.label }}</button>
        }
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="rank-col">Rank</th>
              <th>Player</th>
              <th>Club</th>
              <th class="num">Points</th>
              <th class="num">Movement</th>
            </tr>
          </thead>
          <tbody>
            @for (row of filteredRows(); track row.player.id) {
              <tr>
                <td class="rank-col">
                  <span class="rank" [class.rank--first]="row.rank === 1">{{ row.rank }}</span>
                </td>
                <td>
                  <div class="player">
                    @if (row.player.photo_url) {
                      <img class="player__photo" [src]="row.player.photo_url" [alt]="row.player.name" />
                    } @else {
                      <span class="player__avatar" aria-hidden="true">{{ initialsOf(row.player.name) }}</span>
                    }
                    <span class="player__name">
                      {{ row.player.name }}
                      @if (row.player.player_code) {
                        <span class="code">{{ row.player.player_code }}</span>
                      }
                    </span>
                  </div>
                </td>
                <td>{{ row.player.club ?? 'Unattached' }}</td>
                <td class="num points">{{ row.points }}</td>
                <td class="num" [class.up]="(row.delta ?? 0) > 0" [class.down]="(row.delta ?? 0) < 0">
                  {{ deltaLabel(row.delta) }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty">
                  @if (loading()) {
                    Loading rankings…
                  } @else if (search()) {
                    No players match “{{ search() }}” on this page.
                  } @else {
                    No rankings recorded yet for this category.
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <footer class="pager">
        <button type="button" [disabled]="loading() || meta().current_page <= 1" (click)="goToPage(meta().current_page - 1)">
          Previous
        </button>
        <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
        <button type="button" [disabled]="loading() || meta().current_page >= meta().last_page" (click)="goToPage(meta().current_page + 1)">
          Next
        </button>
      </footer>
    </section>
  `,
  styles: `
    :host { display: block; }

    .hero {
      padding: clamp(40px, 7vw, 72px) 24px;
      background:
        linear-gradient(rgb(23 35 59 / 82%), rgb(23 35 59 / 88%)),
        url('/images/news/all-stars-single-final-2025.jpg') center 35% / cover;
      color: #fff;
      text-align: center;
    }
    .hero .eyebrow { color: #80d89d; font-size: .75rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
    .hero h1 { margin: 10px 0 8px; font-size: clamp(2.2rem, 5vw, 3.4rem); letter-spacing: -.03em; }
    .hero .lede { max-width: 56ch; margin: 0 auto; color: #c7d0dd; }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      align-items: end;
      max-width: 1040px;
      margin: 0 auto;
      padding: 20px 24px;
      border-bottom: 1px solid #e5e7eb;
      background: #fafafa;
    }
    .toolbar__field { display: flex; flex-direction: column; gap: 6px; font-size: .72rem; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: .04em; }
    .toolbar__field--search { flex: 1 1 260px; }
    .toolbar__field--narrow { min-width: 90px; }
    .toolbar__field select {
      padding: 9px 12px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; font: inherit; font-size: .85rem; color: #111827; text-transform: none;
    }
    .toolbar__search { display: flex; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #9ca3af; }
    .toolbar__search input { flex: 1; border: 0; padding: 9px 0; font: inherit; font-size: .85rem; color: #111827; text-transform: none; background: transparent; }
    .toolbar__search input:focus { outline: none; }
    .toolbar__search svg { flex-shrink: 0; width: 16px; height: 16px; }

    .ranking-page { max-width: 1040px; margin: auto; min-height: 400px; padding: 32px 24px 72px; }
    .tabs { display: flex; gap: 8px; margin: 0 0 28px; }
    .tab { padding: 9px 20px; border: 1px solid #d1d5db; border-radius: 999px; background: #fff; color: #374151; font: inherit; font-size: .72rem; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
    .tab.is-active { border-color: var(--abcin-brand, #16a34a); background: var(--abcin-brand, #16a34a); color: #fff; }
    .error { padding: 14px; border-radius: 8px; background: #fef2f2; color: #b91c1c; font-size: .85rem; }

    .table-wrap { overflow-x: auto; border: 1px solid #e5e7eb; border-radius: 12px; }
    table { width: 100%; min-width: 620px; border-collapse: collapse; }
    th { padding: 12px 18px; border-bottom: 1px solid #e5e7eb; background: #fafafa; color: #6b7280; font-size: .64rem; font-weight: 800; letter-spacing: .08em; text-align: left; text-transform: uppercase; white-space: nowrap; }
    td { padding: 14px 18px; border-bottom: 1px solid #f3f4f6; font-size: .9rem; vertical-align: middle; }
    .rank-col { width: 64px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .rank { font-size: 1.3rem; font-weight: 800; font-style: italic; color: #374151; }
    .rank--first { color: var(--abcin-brand, #16a34a); font-size: 1.6rem; }
    .points { font-weight: 800; color: #111827; }

    .player { display: flex; align-items: center; gap: 10px; }
    .player__photo { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
    .player__avatar { display: inline-grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: #dcfce7; color: #166534; font-size: .64rem; font-weight: 800; }
    .player__name { font-weight: 600; }
    .code { margin-left: 8px; color: #9ca3af; font-size: .72rem; font-weight: 400; }

    .up { color: #16a34a; }
    .down { color: #dc2626; }
    .empty { padding: 48px; color: #6b7280; text-align: center; }
    .pager { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 20px; color: #6b7280; font-size: .8rem; }
    .pager button { padding: 8px 16px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; cursor: pointer; }
    .pager button:disabled { color: #c7cbd1; cursor: not-allowed; }

    @media (max-width: 640px) {
      .toolbar { flex-direction: column; align-items: stretch; }
    }
  `,
})
export class RankingPageComponent implements OnInit {
  private readonly rankingEndpoint = inject(RankingEndpoint);

  protected readonly categories: {id: RankingCategory; label: string}[] = [
    {id: 'active', label: 'Active'},
    {id: 'veteran', label: 'Veteran'},
  ];

  protected readonly perPageOptions = PER_PAGE_OPTIONS;

  protected readonly category = signal<RankingCategory>('active');
  protected readonly rows = signal<RankingResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  // Filters the page already on screen — rankings are re-fetched per
  // category/page, so this never needs a round trip of its own.
  protected readonly search = signal('');

  protected readonly filteredRows = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) {
      return this.rows();
    }

    return this.rows().filter(
      (row) => row.player.name.toLowerCase().includes(term) || (row.player.club ?? '').toLowerCase().includes(term),
    );
  });

  private page = 1;
  private perPage = EMPTY_META.per_page;

  ngOnInit(): void {
    this.load();
  }

  protected selectCategory(category: RankingCategory): void {
    this.category.set(category);
    this.page = 1;
    this.load();
  }

  protected changePerPage(perPage: number): void {
    this.perPage = Number(perPage);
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

  protected deltaLabel(delta: number | null): string {
    if (delta === null) {
      return '—';
    }

    if (delta === 0) {
      return 'No change';
    }

    return delta > 0 ? `▲ ${delta}` : `▼ ${Math.abs(delta)}`;
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.rankingEndpoint.list({category: this.category(), page: this.page, per_page: this.perPage}).subscribe({
      next: ({data, meta}) => {
        this.rows.set(data);
        this.meta.set(meta);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message ?? 'Check your connection and reload the page.');
      },
    });
  }
}
