import {Component, HostListener, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {Observable, take} from 'rxjs';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {ClubResource, ClubStatus} from '../../api/models/club.model';
import {DATE_LONG} from '../date-formats';
import {FORMAT_IMPORTS} from '../shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * M3 Clubs Management — the Super Admin / Secretary queue behind GET /clubs.
 * Secretaries can read every club; only the Super Admin sees the
 * approve/suspend controls, matching ClubPolicy::changeStatus.
 */
@Component({
  selector: 'app-clubs-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Clubs Management</h1>
          <p class="lede">
            Every registered club, newest first. New registrations stay pending until they are
            approved.
          </p>
        </div>
        <span class="count">{{ meta().total }} clubs</span>
      </header>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search clubs"
          placeholder="Search by club name or club ID"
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
        <select aria-label="Filter by existing club" [value]="isExisting()" (change)="onIsExistingChange($event)">
          <option value="">New &amp; existing clubs</option>
          <option value="true">Existing clubs only</option>
          <option value="false">New registrations only</option>
        </select>
        <button type="button" class="btn btn--primary" (click)="submitSearch()">Search</button>
      </div>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Clubs could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          <table class="clubs">
            <thead>
              <tr>
                <th>Club</th>
                <th>Chairman</th>
                <th>Members</th>
                <th>Registered</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (club of clubs(); track club.id) {
                <tr>
                  <td>
                    <span class="club-name">{{ club.name }}</span>
                    @if (club.is_existing) {
                      <span class="tag" title="Was already a club before self-registration existed">Existing</span>
                    }
                    <span class="mono">{{ club.club_code }}</span>
                  </td>
                  <td>{{ club.chairman_name ?? '—' }}</td>
                  <td class="num">{{ club.members_count ?? 0 }}</td>
                  <td class="mono">{{ club.registration_date ? (club.registration_date | date: DATE_LONG) : '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="club.status">{{ club.status }}</span>
                  </td>
                  <td class="right actions">
                    <button type="button" class="ghost" (click)="view(club)">View</button>
                    @if (canChangeStatus()) {
                      @if (club.status === 'active') {
                        <button
                          type="button"
                          class="ghost ghost--danger"
                          [disabled]="actingId() === club.id"
                          (click)="suspend(club)"
                        >
                          Suspend
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="ghost"
                          [disabled]="actingId() === club.id"
                          (click)="approve(club)"
                        >
                          {{ club.status === 'suspended' ? 'Reinstate' : 'Approve' }}
                        </button>
                      }
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty">
                    @if (loading()) {
                      Loading clubs…
                    } @else {
                      No clubs match this filter.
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

      @if (detailOpen()) {
        @if (detail(); as club) {
          <div class="modal">
            <button
              type="button"
              class="modal__scrim"
              aria-label="Close dialog"
              (click)="closeDetail()"
            ></button>

            <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="club-detail-title">
              <div class="modal__head">
                <div>
                  <h2 id="club-detail-title">{{ club.name }}</h2>
                  <p class="modal__meta">
                    <span class="mono">{{ club.club_code }}</span>
                    <span class="pill" [attr.data-status]="club.status">{{ club.status }}</span>
                  </p>
                </div>
                <button type="button" class="modal__close" aria-label="Close" (click)="closeDetail()">
                  ×
                </button>
              </div>

              <dl class="detail">
                <div>
                  <dt>Address</dt>
                  <dd>{{ club.address }}</dd>
                </div>
                <div>
                  <dt>State</dt>
                  <dd>{{ club.state ?? '—' }}</dd>
                </div>
                <div>
                  <dt>Chairman</dt>
                  <dd>{{ club.chairman_name ?? '—' }}</dd>
                </div>
                <div>
                  <dt>Registered</dt>
                  <dd>{{ club.registration_date ? (club.registration_date | date: DATE_LONG) : '—' }}</dd>
                </div>
                <div>
                  <dt>Members</dt>
                  <dd>{{ club.members_count ?? 0 }}</dd>
                </div>
                <div>
                  <dt>CAC certificate</dt>
                  <dd>{{ club.has_cac_document ? 'On file' : 'Not uploaded' }}</dd>
                </div>
              </dl>

              <h3 class="detail__title">Officials</h3>

              @if (detailLoading()) {
                <p class="muted">Loading officials…</p>
              } @else if (club.officials?.length) {
                <table class="officials">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Phone</th>
                      <th>ID document</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (official of club.officials ?? []; track official.id) {
                      <tr>
                        <td>{{ official.name }}</td>
                        <td class="cap">{{ official.role }}</td>
                        <td>{{ official.phone ?? '—' }}</td>
                        <td>{{ official.has_id_document ? 'On file' : '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              } @else if (!detailError()) {
                <p class="muted">No officials recorded.</p>
              }

              <h3 class="detail__title">CAC certificate</h3>

              @if (club.has_cac_document) {
                <button type="button" class="btn btn--sm" [disabled]="cacLoading()" (click)="openCac(club)">
                  {{ cacLoading() ? 'Opening…' : 'View CAC certificate' }}
                </button>

                @if (cacError()) {
                  <em class="err" role="alert">{{ cacError() }}</em>
                }

                @if (cacUrl()) {
                  @if (isImage(cacUrl())) {
                    <img class="detail__cac" [src]="cacUrl()" alt="CAC certificate on file" />
                  } @else {
                    <a class="btn btn--sm" [href]="cacUrl()" [download]="club.club_code + '-cac.pdf'">
                      Download certificate (PDF)
                    </a>
                  }
                }
              }

              @if (detailError()) {
                <em class="err" role="alert">{{ detailError() }}</em>
              }

              <div class="modal__actions">
                <button type="button" class="btn" (click)="closeDetail()">Close</button>
              </div>
            </div>
          </div>
        }
      }
    </section>
  `,
  styleUrl: './clubs-management.component.scss',
})
export class ClubsManagementComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly clubs = signal<ClubResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly status = signal<ClubStatus | ''>('');
  protected readonly isExisting = signal<'' | 'true' | 'false'>('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly canChangeStatus = signal(false);

  // Read-only detail dialog (Super Admin and Secretary both get it).
  protected readonly detail = signal<ClubResource | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');
  protected readonly cacUrl = signal('');
  protected readonly cacLoading = signal(false);
  protected readonly cacError = signal('');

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
    this.status.set((event.target as HTMLSelectElement).value as ClubStatus | '');
    this.page = 1;
    this.load();
  }

  protected onIsExistingChange(event: Event): void {
    this.isExisting.set((event.target as HTMLSelectElement).value as '' | 'true' | 'false');
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected approve(club: ClubResource): void {
    this.updateStatus(club, this.clubEndpoint.approve(club.id), 'Club approved.');
  }

  protected suspend(club: ClubResource): void {
    this.updateStatus(club, this.clubEndpoint.suspend(club.id), 'Club suspended.');
  }

  /** Opens the club's read-only detail view; GET /clubs/{club} adds the officials. */
  protected view(club: ClubResource): void {
    this.detail.set(club);
    this.detailOpen.set(true);
    this.detailLoading.set(true);
    this.detailError.set('');
    this.cacUrl.set('');
    this.cacError.set('');

    this.clubEndpoint.details(club.id).subscribe({
      next: (full) => {
        this.detail.set(full);
        this.detailLoading.set(false);
      },
      error: (err) => {
        this.detailLoading.set(false);
        this.detailError.set(err.error?.message ?? 'The club details could not be loaded.');
      },
    });
  }

  protected closeDetail(): void {
    this.detailOpen.set(false);
    this.detail.set(null);
    this.cacUrl.set('');
    this.cacError.set('');
  }

  /** The certificate is private, so it is fetched on demand as a base64 data URL. */
  protected openCac(club: ClubResource): void {
    this.cacLoading.set(true);
    this.cacError.set('');

    this.clubEndpoint.cacDocument(club.id).subscribe({
      next: (dataUrl) => {
        this.cacUrl.set(dataUrl);
        this.cacLoading.set(false);
      },
      error: (err) => {
        this.cacLoading.set(false);
        this.cacError.set(err.error?.message ?? 'The certificate could not be opened.');
      },
    });
  }

  protected isImage(dataUrl: string): boolean {
    return dataUrl.startsWith('data:image/');
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.detailOpen()) {
      this.closeDetail();
    }
  }

  private updateStatus(club: ClubResource, request: Observable<ClubResource>, message: string): void {
    this.actingId.set(club.id);

    request.subscribe({
      next: (updated) => {
        this.clubs.update((clubs) => clubs.map((item) => (item.id === updated.id ? {...item, ...updated} : item)));
        this.actingId.set(null);
        this.notify('success', message);
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That club could not be updated.');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.clubEndpoint
      .list({
        search: this.search().trim(),
        status: this.status(),
        is_existing: this.isExisting() === '' ? '' : this.isExisting() === 'true',
        page: this.page,
      })
      .subscribe({
        next: ({data, meta}) => {
          this.clubs.set(data);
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
