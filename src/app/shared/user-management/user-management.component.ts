import {Component, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ROLE_LABELS, Role} from '../../auth/role';
import {UserEndpoint} from '../../api/endpoints/user.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {UserAccountResource, UserStatus} from '../../api/models/user.model';
import {PortalHeaderComponent} from '../portal-header/portal-header.component';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectUser} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

interface AccessRow {
  role: string;
  routes: string;
}

// The matrix below is documentation rendered in-app, generated from the
// actual *.routes.ts guards per role — not a permissions editor, since
// permissions here are enum+policy-driven in code, not dynamic.
const ACCESS_MATRIX: AccessRow[] = [
  {role: 'Super Admin', routes: 'Clubs, Players, Approvals, Payments, Transfer Windows, Coordinators, Reports, Audit Logs, Settings, Users & Access'},
  {role: 'Secretary', routes: 'Clubs, Players, Approvals'},
  {role: 'Financial Secretary', routes: 'Payments & Transactions'},
  {role: 'Technical', routes: 'Player Verification, Match Results, Rankings'},
  {role: 'Content Manager', routes: 'News & Content'},
  {role: 'Club', routes: 'Own club dashboard, Payments, Reports'},
  {role: 'Player', routes: 'Own player dashboard'},
  {role: 'Coordinator', routes: 'Clubs, Players, Approvals, Zonal Report — all scoped to its own zone'},
];

/**
 * User Management — Super Admin only (mirrors App\Policies\UserPolicy).
 * Distinct from Clubs/Players Management, which edit a club's or player's
 * own profile: this screen manages the login account itself (role,
 * status, forced password reset) for any account in the system.
 */
@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Users & Access"
        lede="Every login account in the system, and what each role can reach."
      >
        <span heroMeta class="count">{{ meta().total }} accounts</span>
      </app-portal-header>

      <div class="tabs">
        <button type="button" class="tab" [class.tab--active]="view() === 'accounts'" (click)="view.set('accounts')">
          Accounts
        </button>
        <button type="button" class="tab" [class.tab--active]="view() === 'access'" (click)="view.set('access')">
          Roles & Access
        </button>
      </div>

      @if (view() === 'accounts') {
        <div class="toolbar">
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search by name, email, or phone"
            [value]="search()"
            (input)="onSearchInput($event)"
            (keydown.enter)="submitSearch()"
          />
          <select aria-label="Filter by role" [value]="role()" (change)="onRoleChange($event)">
            <option value="">All roles</option>
            @for (r of roles; track r) {
              <option [value]="r">{{ roleLabels[r] }}</option>
            }
          </select>
          <select aria-label="Filter by status" [value]="status()" (change)="onStatusChange($event)">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        @if (error()) {
          <section class="card card--error" role="alert">
            <h2>Users could not be loaded</h2>
            <p>{{ error() }}</p>
          </section>
        }

        <section class="card">
          <div class="table-wrap">
            <table class="users">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Linked to</th>
                  <th>Status</th>
                  <th class="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (account of accounts(); track account.id) {
                  <tr>
                    <td>
                      <span class="user-name">{{ account.name }}</span>
                      @if (account.must_change_password) {
                        <span class="pill pill--warn">Must change password</span>
                      }
                    </td>
                    <td>{{ account.email ?? account.phone ?? '—' }}</td>
                    <td>
                      @if (isSelf(account)) {
                        {{ account.role ? roleLabels[account.role] : '—' }}
                      } @else {
                        <select
                          aria-label="Change role"
                          [disabled]="actingId() === account.id"
                          (change)="changeRole(account, $event)"
                        >
                          @for (r of roles; track r) {
                            <option [value]="r" [selected]="r === account.role">{{ roleLabels[r] }}</option>
                          }
                        </select>
                      }
                    </td>
                    <td>
                      {{ account.club?.name ?? account.player?.name ?? (account.coordinator ? account.coordinator.zone + ' zone' : '—') }}
                    </td>
                    <td>
                      <span class="pill" [attr.data-status]="account.status">{{ account.status }}</span>
                    </td>
                    <td class="right actions">
                      @if (!isSelf(account)) {
                        @if (account.status === 'suspended') {
                          <button type="button" class="ghost" [disabled]="actingId() === account.id" (click)="reactivate(account)">
                            Reactivate
                          </button>
                        } @else {
                          <button
                            type="button"
                            class="ghost ghost--danger"
                            [disabled]="actingId() === account.id"
                            (click)="suspend(account)"
                          >
                            Suspend
                          </button>
                        }
                        <button type="button" class="ghost" [disabled]="actingId() === account.id" (click)="forcePasswordReset(account)">
                          Force password reset
                        </button>
                      } @else {
                        <span class="read-only">This is you</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="empty">
                      @if (loading()) {
                        Loading accounts…
                      } @else {
                        No accounts match this filter.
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
      } @else {
        <section class="card">
          <p class="muted">
            Read-only reference — permissions are enforced in code (policies and route guards), not configurable here.
          </p>
          <div class="table-wrap">
            <table class="users">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Can reach</th>
                </tr>
              </thead>
              <tbody>
                @for (row of accessMatrix; track row.role) {
                  <tr>
                    <td><span class="user-name">{{ row.role }}</span></td>
                    <td>{{ row.routes }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </section>
  `,
  styleUrl: './user-management.component.scss',
})
export class UserManagementComponent implements OnInit {
  private readonly userEndpoint = inject(UserEndpoint);
  private readonly store = inject(Store);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roles = Object.keys(ROLE_LABELS) as Role[];
  protected readonly accessMatrix = ACCESS_MATRIX;

  protected readonly view = signal<'accounts' | 'access'>('accounts');
  protected readonly accounts = signal<UserAccountResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly role = signal<Role | ''>('');
  protected readonly status = signal<UserStatus | ''>('');
  protected readonly actingId = signal<number | null>(null);

  private readonly currentUser = this.store.selectSignal(selectUser);
  private page = 1;

  ngOnInit(): void {
    this.load();
  }

  protected isSelf(account: UserAccountResource): boolean {
    return this.currentUser()?.id === account.id;
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected submitSearch(): void {
    this.page = 1;
    this.load();
  }

  protected onRoleChange(event: Event): void {
    this.role.set((event.target as HTMLSelectElement).value as Role | '');
    this.page = 1;
    this.load();
  }

  protected onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as UserStatus | '');
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected changeRole(account: UserAccountResource, event: Event): void {
    const role = (event.target as HTMLSelectElement).value as Role;

    if (role === account.role) {
      return;
    }

    this.actingId.set(account.id);

    this.userEndpoint.updateRole(account.id, role).subscribe({
      next: (updated) => {
        this.actingId.set(null);
        this.accounts.set(this.accounts().map((a) => (a.id === updated.id ? updated : a)));
        this.notify('success', `${updated.name}'s role is now ${updated.role ? this.roleLabels[updated.role] : updated.role}.`);
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That role could not be changed.');
      },
    });
  }

  protected suspend(account: UserAccountResource): void {
    this.act(account, this.userEndpoint.suspend(account.id), `${account.name} was suspended.`);
  }

  protected reactivate(account: UserAccountResource): void {
    this.act(account, this.userEndpoint.reactivate(account.id), `${account.name} was reactivated.`);
  }

  protected forcePasswordReset(account: UserAccountResource): void {
    this.act(
      account,
      this.userEndpoint.forcePasswordReset(account.id),
      `${account.name} must set a new password on their next login.`,
    );
  }

  private act(
    account: UserAccountResource,
    request: ReturnType<UserEndpoint['suspend']>,
    message: string,
  ): void {
    this.actingId.set(account.id);

    request.subscribe({
      next: (updated) => {
        this.actingId.set(null);
        this.accounts.set(this.accounts().map((a) => (a.id === updated.id ? updated : a)));
        this.notify('success', message);
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That action could not be completed.');
      },
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.userEndpoint
      .list({search: this.search().trim(), role: this.role(), status: this.status(), page: this.page})
      .subscribe({
        next: ({data, meta}) => {
          this.accounts.set(data);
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
