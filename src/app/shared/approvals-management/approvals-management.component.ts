import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ActivatedRoute} from '@angular/router';
import {take} from 'rxjs';
import {ApprovalEndpoint} from '../../api/endpoints/approval.endpoint';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {ApprovalKind} from '../../api/models/approval.model';
import {ClubMemberResource, ClubResource} from '../../api/models/club.model';
import {PlayerResource} from '../../api/models/player.model';
import {Role} from '../../auth/role';
import {DATE_LONG} from '../date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../portal-header/portal-header.component';
import {FORMAT_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole, selectUser} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

function isMembership(row: ClubMemberResource | PlayerResource): row is ClubMemberResource {
  return 'club' in row || 'joined_at' in row;
}

/**
 * Approvals — shared by Super Admin, Secretary AND a Club itself (the
 * backend scopes the membership queue to the club's own requests when the
 * logged-in user has the club role — see ApprovalService::membershipQueue).
 * Two tabs over GET /approvals?kind=…: pending membership requests (a club
 * added someone, or a player asked to join one) — decided by the owning
 * club or Super Admin — and pending players (self-registered, needing a
 * NIN before ABCIN/Secretary/Technical can verify their identity).
 */
@Component({
  selector: 'app-approvals-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        [logoUrl]="role() === 'club' ? myClub()?.logo_url : null"
        [eyebrow]="headerEyebrow()"
        title="Approvals"
        [count]="meta().total"
        lede="Membership requests and new player registrations, waiting on an ABCIN decision."
        [details]="headerDetails()"
      >
        <select heroActions class="hero-select" aria-label="Queue" [value]="kind()" (change)="onKindChange($event)">
          <option value="membership">Membership requests</option>
          @if (canSeePlayerQueue()) {
            <option value="player">Player registrations</option>
          }
        </select>
      </app-portal-header>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>The queue could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      @if (readOnly()) {
        <section class="card card--error" role="alert">
          <p>
            Your club's
            @if (myClub()?.standing_reason === 'registration_unpaid') {
              registration fee hasn't been paid yet
            } @else {
              annual renewal is overdue
            }
            — you can view this queue but can't decide any requests until it's paid.
          </p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          @if (kind() === 'membership') {
            <table class="clubs">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Club</th>
                  <th>Type</th>
                  <th>Requested</th>
                  <th class="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (row of membershipRows(); track row.id) {
                  <tr>
                    <td>
                      <span class="club-name">{{ row.player.name }}</span>
                      <span class="mono">{{ row.player.player_code ?? '—' }}</span>
                    </td>
                    <td>{{ row.club?.name ?? '—' }}</td>
                    <td class="cap">{{ row.type }}</td>
                    <td class="mono">{{ row.joined_at ? (row.joined_at | date: DATE_LONG) : '—' }}</td>
                    <td class="right actions">
                      <button
                        type="button"
                        class="ghost"
                        [disabled]="actingId() === row.id || readOnly()"
                        (click)="approveMembership(row)"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        class="ghost ghost--danger"
                        [disabled]="actingId() === row.id || readOnly()"
                        (click)="openReject(row)"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="empty">
                      @if (loading()) {
                        Loading the queue…
                      } @else {
                        Nothing waiting — the queue is clear.
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <table class="clubs">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Category</th>
                  <th>Contact</th>
                  <th class="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (row of playerRows(); track row.id) {
                  <tr>
                    <td>
                      <span class="club-name">{{ row.name }}</span>
                    </td>
                    <td class="cap">{{ row.category ?? '—' }}</td>
                    <td>{{ row.email ?? row.phone ?? '—' }}</td>
                    <td class="right actions">
                      @if (!row.nin) {
                        <span class="read-only">No NIN</span>
                      } @else {
                        <button type="button" class="ghost" [disabled]="actingId() === row.id" (click)="verifyPlayer(row)">
                          Verify
                        </button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="empty">
                      @if (loading()) {
                        Loading the queue…
                      } @else {
                        Nothing waiting — the queue is clear.
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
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

    @if (rejectTarget(); as target) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeReject()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="reject-dialog-title">
          <div class="modal__head">
            <h2 id="reject-dialog-title">Reject membership request</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeReject()">×</button>
          </div>

          <p class="muted">
            {{ target.player.name }}'s request to join {{ target.club?.name ?? 'this club' }} as a
            {{ target.type }} member.
          </p>

          <div class="reject-form">
            <label>
              <span>Reason</span>
              <textarea
                rows="3"
                [value]="rejectReason()"
                (input)="onReasonInput($event)"
                placeholder="e.g. Could not verify identity documents"
              ></textarea>
              @if (rejectTouched() && !rejectReason().trim()) {
                <em class="err">A reason is required — the club will see this.</em>
              }
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeReject()">Cancel</button>
              <button [class.is-loading]="saving()" type="button" class="btn btn--primary" [disabled]="saving()" (click)="confirmReject()">
                Reject request
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './approvals-management.component.scss',
})
export class ApprovalsManagementComponent implements OnInit {
  private readonly approvalEndpoint = inject(ApprovalEndpoint);
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);

  protected readonly kind = signal<ApprovalKind>('membership');
  protected readonly role = signal<Role | null>(null);
  protected readonly DATE_LONG = DATE_LONG;
  protected readonly rows = signal<(ClubMemberResource | PlayerResource)[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly saving = signal(false);

  protected readonly rejectTarget = signal<ClubMemberResource | null>(null);
  protected readonly rejectReason = signal('');
  protected readonly rejectTouched = signal(false);
  // A club only ever decides its own membership queue — PlayerPolicy::viewAny
  // doesn't include the club role, so hide the tab rather than error on it.
  protected readonly canSeePlayerQueue = signal(true);

  // CR-8 — only populated when the logged-in account is a club (Super
  // Admin/Secretary/Technical never gate on their own "club standing").
  protected readonly myClub = signal<ClubResource | null>(null);
  protected readonly readOnly = computed(() => !(this.myClub()?.in_good_standing ?? true));

  protected readonly headerEyebrow = computed(() =>
    this.role() === 'club' ? (this.myClub()?.name ?? 'Your club') : 'Administration',
  );

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => [
    {
      label: 'Queue',
      value: this.kind() === 'membership' ? 'Membership requests' : 'Player registrations',
    },
    {label: 'Waiting', value: this.meta().total},
    {label: 'Page', value: `${this.meta().current_page} of ${this.meta().last_page}`},
    {
      label: this.role() === 'club' ? 'Standing' : 'Scope',
      value:
        this.role() === 'club'
          ? this.myClub()
            ? this.myClub()!.in_good_standing
              ? 'Good standing'
              : 'Action needed'
            : '—'
          : this.canSeePlayerQueue()
            ? 'All queues'
            : 'Club queue',
    },
  ]);

  private page = 1;

  protected membershipRows(): ClubMemberResource[] {
    return this.rows().filter(isMembership);
  }

  protected playerRows(): PlayerResource[] {
    return this.rows().filter((row): row is PlayerResource => !isMembership(row));
  }

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('kind') === 'player') this.kind.set('player');
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => {
        this.role.set(role);
        this.canSeePlayerQueue.set(role !== 'club');
      });

    this.store
      .select(selectUser)
      .pipe(take(1))
      .subscribe((user) => {
        if (user?.role === 'club' && user.club?.id) {
          this.clubEndpoint.details(user.club.id).subscribe((club) => this.myClub.set(club));
        }
      });

    this.load();
  }

  protected onKindChange(event: Event): void {
    this.kind.set((event.target as HTMLSelectElement).value as ApprovalKind);
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected approveMembership(row: ClubMemberResource): void {
    this.actingId.set(row.id);

    this.approvalEndpoint.approveMembership(row.id).subscribe({
      next: () => {
        this.removeRow(row.id);
        this.actingId.set(null);
        this.notify('success', 'Membership approved.');
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That request could not be approved.');
      },
    });
  }

  protected verifyPlayer(row: PlayerResource): void {
    this.actingId.set(row.id);

    this.approvalEndpoint.verifyPlayer(row.id).subscribe({
      next: () => {
        this.removeRow(row.id);
        this.actingId.set(null);
        this.notify('success', 'Player verified.');
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That player could not be verified.');
      },
    });
  }

  protected openReject(row: ClubMemberResource): void {
    this.rejectTarget.set(row);
    this.rejectReason.set('');
    this.rejectTouched.set(false);
  }

  protected closeReject(): void {
    this.rejectTarget.set(null);
  }

  protected onReasonInput(event: Event): void {
    this.rejectReason.set((event.target as HTMLTextAreaElement).value);
  }

  protected confirmReject(): void {
    this.rejectTouched.set(true);
    const target = this.rejectTarget();
    const reason = this.rejectReason().trim();

    if (!target || !reason) {
      return;
    }

    this.saving.set(true);

    this.approvalEndpoint.rejectMembership(target.id, reason).subscribe({
      next: () => {
        this.removeRow(target.id);
        this.saving.set(false);
        this.closeReject();
        this.notify('success', 'Membership rejected.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That request could not be rejected.');
      },
    });
  }

  /** A decided row leaves the pending queue immediately — no reload needed. */
  private removeRow(id: number): void {
    this.rows.update((rows) => rows.filter((row) => row.id !== id));
    this.meta.update((meta) => ({...meta, total: Math.max(0, meta.total - 1)}));
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.approvalEndpoint.queue({kind: this.kind(), page: this.page}).subscribe({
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

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
