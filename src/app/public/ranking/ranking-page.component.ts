import {Component, OnInit, inject, signal} from '@angular/core';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {RankingCategory, RankingResource} from '../../api/models/ranking.model';
import {RankingEndpoint} from '../../api/endpoints/ranking.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 20, total: 0, last_page: 1};

/** Public leaderboard — GET /rankings, one category at a time (M9). */
@Component({
  standalone: true,
  selector: 'app-ranking-page',
  imports: [...NAV_IMPORTS],
  template: `
    <section class="ranking-page">
      <p class="eyebrow">ABCIN Rankings</p>
      <h1>Player Rankings</h1>
      <p class="lede">Points are earned from recorded match results and totalled within each category.</p>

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
              <th>Rank</th>
              <th>Player</th>
              <th>Club</th>
              <th class="num">Points</th>
              <th class="num">Movement</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.player.id) {
              <tr>
                <td class="rank">#{{ row.rank }}</td>
                <td>
                  <span class="avatar" aria-hidden="true">{{ initialsOf(row.player.name) }}</span>
                  {{ row.player.name }}
                  @if (row.player.player_code) {
                    <span class="code">{{ row.player.player_code }}</span>
                  }
                </td>
                <td>{{ row.player.club ?? 'Unattached' }}</td>
                <td class="num">{{ row.points }}</td>
                <td class="num" [class.up]="(row.delta ?? 0) > 0" [class.down]="(row.delta ?? 0) < 0">
                  {{ deltaLabel(row.delta) }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty">
                  @if (loading()) {
                    Loading rankings…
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
    .ranking-page { max-width: 1040px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { margin: 0 0 8px; font-size: clamp(2.4rem, 6vw, 3.6rem); letter-spacing: -.03em; }
    .lede { max-width: 56ch; color: #6b7280; }
    .tabs { display: flex; gap: 8px; margin: 28px 0; }
    .tab { padding: 9px 20px; border: 1px solid #d1d5db; border-radius: 999px; background: #fff; color: #374151; font: inherit; font-size: .72rem; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
    .tab.is-active { border-color: var(--abcin-brand); background: var(--abcin-brand); color: #fff; }
    .error { padding: 14px; border-radius: 8px; background: #fef2f2; color: #b91c1c; font-size: .85rem; }
    .table-wrap { overflow-x: auto; border: 1px solid #e5e7eb; border-radius: 12px; }
    table { width: 100%; min-width: 560px; border-collapse: collapse; }
    th { padding: 12px 18px; border-bottom: 1px solid #e5e7eb; background: #fafafa; color: #6b7280; font-size: .64rem; font-weight: 800; letter-spacing: .08em; text-align: left; text-transform: uppercase; white-space: nowrap; }
    td { padding: 14px 18px; border-bottom: 1px solid #f3f4f6; font-size: .9rem; vertical-align: middle; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .rank { font-weight: 800; }
    .avatar { display: inline-grid; place-items: center; width: 28px; height: 28px; margin-right: 10px; border-radius: 50%; background: #dcfce7; color: #166534; font-size: .64rem; font-weight: 800; }
    .code { margin-left: 8px; color: #9ca3af; font-size: .72rem; }
    .up { color: #16a34a; }
    .down { color: #dc2626; }
    .empty { padding: 48px; color: #6b7280; text-align: center; }
    .pager { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 20px; color: #6b7280; font-size: .8rem; }
    .pager button { padding: 8px 16px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; cursor: pointer; }
    .pager button:disabled { color: #c7cbd1; cursor: not-allowed; }
  `,
})
export class RankingPageComponent implements OnInit {
  private readonly rankingEndpoint = inject(RankingEndpoint);

  protected readonly categories: {id: RankingCategory; label: string}[] = [
    {id: 'active', label: 'Active'},
    {id: 'veteran', label: 'Veteran'},
  ];

  protected readonly category = signal<RankingCategory>('active');
  protected readonly rows = signal<RankingResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  private page = 1;

  ngOnInit(): void {
    this.load();
  }

  protected selectCategory(category: RankingCategory): void {
    this.category.set(category);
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

    this.rankingEndpoint.list({category: this.category(), page: this.page}).subscribe({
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
