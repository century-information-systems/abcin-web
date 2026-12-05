import {Component, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {Observable, take} from 'rxjs';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {MemberCategory} from '../../api/models/club.model';
import {PlayerResource, PlayerStatus} from '../../api/models/player.model';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * M4 Players Management — the Super Admin / Secretary listing behind
 * GET /players. Deliberately its own screen rather than a privileged mode of
 * the public /players page: that page is a directory for visitors, this one
 * is a moderation tool (search by status/category, approve, suspend) and the
 * two have almost nothing in common besides both showing players.
 */
@Component({
  selector: 'app-players-management',
  standalone: true,
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Players Management</h1>
          <p class="lede">
            Every registered player, newest first. New registrations stay pending until ABCIN
            approves them and issues a player ID.
          </p>
        </div>
        <span class="count">{{ meta().total }} players</span>
      </header>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search players"
          placeholder="Search by name or player ID"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="submitSearch()"
        />
        <select aria-label="Filter by status" [value]="status()" (change)="onStatusChange($event)">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select aria-label="Filter by category" [value]="category()" (change)="onCategoryChange($event)">
          <option value="">All categories</option>
          <option value="active">Active</option>
          <option value="veteran">Veteran</option>
          <option value="junior">Junior</option>
        </select>
        <button type="button" class="btn btn--primary" (click)="submitSearch()">Search</button>
      </div>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Players could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          <table class="clubs">
            <thead>
              <tr>
                <th>Player</th>
                <th>Player ID</th>
                <th>Category</th>
                <th>Contact</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (player of players(); track player.id) {
                <tr>
                  <td>
                    <span class="club-name">{{ player.name }}</span>
                  </td>
                  <td class="mono">{{ player.player_code ?? '—' }}</td>
                  <td class="cap">{{ player.category ?? '—' }}</td>
                  <td>{{ player.email ?? player.phone ?? '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="player.status">{{ player.status }}</span>
                  </td>
                  <td class="right actions">
                    @if (canChangeStatus()) {
                      @if (player.status === 'suspended') {
                        <button
                          type="button"
                          class="ghost"
                          [disabled]="actingId() === player.id"
                          (click)="approve(player)"
                        >
                          Reinstate
                        </button>
                      } @else if (player.status === 'pending') {
                        <button
                          type="button"
                          class="ghost"
                          [disabled]="actingId() === player.id"
                          (click)="approve(player)"
                        >
                          Approve
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="ghost ghost--danger"
                          [disabled]="actingId() === player.id"
                          (click)="suspend(player)"
                        >
                          Suspend
                        </button>
                      }
                    } @else if (player.status === 'pending') {
                      <button
                        type="button"
                        class="ghost"
                        [disabled]="actingId() === player.id"
                        (click)="approve(player)"
                      >
                        Approve
                      </button>
                    } @else {
                      <span class="read-only">—</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty">
                    @if (loading()) {
                      Loading players…
                    } @else {
                      No players match this filter.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <footer class="pager">
          <button
            type="button"
            class="btn btn--sm"
            [disabled]="loading() || meta().current_page <= 1"
            (click)="goToPage(meta().current_page - 1)"
          >
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <button
            type="button"
            class="btn btn--sm"
            [disabled]="loading() || meta().current_page >= meta().last_page"
            (click)="goToPage(meta().current_page + 1)"
          >
            Next
          </button>
        </footer>
      </section>
    </section>
  `,
  styleUrl: './players-management.component.scss',
})
export class PlayersManagementComponent implements OnInit {
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly store = inject(Store);

  protected readonly players = signal<PlayerResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly status = signal<PlayerStatus | ''>('');
  protected readonly category = signal<MemberCategory | ''>('');
  protected readonly actingId = signal<number | null>(null);
  // Secretary can approve (per PlayerPolicy); only Super Admin can suspend.
  protected readonly canChangeStatus = signal(false);

  private page = 1;

  ngOnInit(): void {
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => this.canChangeStatus.set(role === 'super_admin'));

    this.load();
  }

  protected submitSearch(): void {
    this.page = 1;
    this.load();
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as PlayerStatus | '');
    this.page = 1;
    this.load();
  }

  protected onCategoryChange(event: Event): void {
    this.category.set((event.target as HTMLSelectElement).value as MemberCategory | '');
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected approve(player: PlayerResource): void {
    this.updateStatus(player, this.playerEndpoint.approve(player.id), 'Player approved.');
  }

  protected suspend(player: PlayerResource): void {
    this.updateStatus(player, this.playerEndpoint.suspend(player.id), 'Player suspended.');
  }

  private updateStatus(player: PlayerResource, request: Observable<PlayerResource>, message: string): void {
    this.actingId.set(player.id);

    request.subscribe({
      next: (updated) => {
        this.players.update((players) => players.map((item) => (item.id === updated.id ? {...item, ...updated} : item)));
        this.actingId.set(null);
        this.notify('success', message);
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That player could not be updated.');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.playerEndpoint
      .list({search: this.search().trim(), status: this.status(), category: this.category(), page: this.page})
      .subscribe({
        next: ({data, meta}) => {
          this.players.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.error?.message ?? 'Check your connection and reload the page.');
        },
      });
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
