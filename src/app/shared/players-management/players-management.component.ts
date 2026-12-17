import {Component, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, take} from 'rxjs';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {StateEndpoint} from '../../api/endpoints/state.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {MemberCategory} from '../../api/models/club.model';
import {ListPlayersParams, PlayerResource, PlayerStatus, PlayerSummary} from '../../api/models/player.model';
import {DATE_LONG} from '../date-formats';
import {downloadCsv} from '../download-csv';
import {PortalHeaderComponent, PortalHeaderDetail} from '../portal-header/portal-header.component';
import {FORM_IMPORTS, FORMAT_IMPORTS} from '../shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../validators/nigerian-phone.validator';
import {passwordsMatch} from '../validators/password-match.validator';
import {RosterImportComponent} from '../roster-import/roster-import.component';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * Players Management — the Super Admin / Secretary / Financial Secretary /
 * Technical listing behind GET /players. Deliberately its own screen rather
 * than a privileged mode of the public /players page: that page is a
 * directory for visitors, this one is a moderation tool (search by
 * status/category, verify identity, suspend) and the two have almost
 * nothing in common besides both showing players.
 */
@Component({
  selector: 'app-players-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS, ...FORM_IMPORTS, RosterImportComponent, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Players Management"
        lede="Every registered player, newest first. A player needs a NIN on file before their identity can be verified and ABCIN issues a player ID."
        [details]="headerDetails()"
      >
        <span heroMeta class="count">{{ meta().total }} players</span>
        <button heroActions [class.is-loading]="exporting()" type="button" class="btn" [disabled]="exporting()" (click)="exportCsv()">
          {{ exporting() ? 'Exporting…' : 'Export CSV' }}
        </button>
        @if (canImport()) {
          <button heroActions type="button" class="btn" (click)="downloadSampleRoster()">Download sample</button>
        }
        @if (canImport()) {
          <app-roster-import heroActions (imported)="load()" />
        }
      </app-portal-header>

      <p class="sr-only" role="status">
        {{ loading() ? 'Loading players…' : meta().total + ' players loaded.' }}
      </p>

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
        </select>
        <select aria-label="Filter by club state" [value]="clubState()" (change)="onClubStateChange($event)">
          <option value="">All states</option>
          @for (state of states(); track state) {
            <option [value]="state">{{ state }}</option>
          }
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
              @if (loading()) {
                @for (i of [1, 2, 3, 4, 5]; track i) {
                  <tr class="row--skeleton" aria-hidden="true">
                    <td><span class="skeleton skeleton--title"></span></td>
                    <td><span class="skeleton skeleton--text" style="width: 4em"></span></td>
                    <td><span class="skeleton skeleton--text" style="width: 3em"></span></td>
                    <td><span class="skeleton skeleton--text"></span></td>
                    <td><span class="skeleton skeleton--pill"></span></td>
                    <td class="right"><span class="skeleton skeleton--text" style="width: 4em"></span></td>
                  </tr>
                }
              } @else {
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
                    <button type="button" class="ghost" (click)="view(player)">View</button>
                    @if (canVerify() && player.status === 'pending') {
                      <button type="button" class="ghost" [disabled]="actingId() === player.id" (click)="verify(player)">
                        Verify
                      </button>
                    }
                    @if (canChangeStatus()) {
                      @if (player.status === 'suspended') {
                        <button type="button" class="ghost" [disabled]="actingId() === player.id" (click)="verify(player)">
                          Reinstate
                        </button>
                      } @else if (player.status === 'active') {
                        <button
                          type="button"
                          class="ghost ghost--danger"
                          [disabled]="actingId() === player.id"
                          (click)="suspend(player)"
                        >
                          Suspend
                        </button>
                      }
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty">No players match this filter.</td>
                </tr>
              }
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

    @if (detailOpen()) {
      @if (detail(); as player) {
        <div class="modal">
          <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeDetail()"></button>

          <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="player-detail-title">
            <div class="modal__head modal__head--player">
              @if (player.photo_url) {
                <img class="detail__photo" [src]="player.photo_url" [alt]="player.name" />
              } @else {
                <span class="detail__photo detail__photo--empty" aria-hidden="true">{{ initialsOf(player.name) }}</span>
              }
              <div class="detail__ident">
                <h2 id="player-detail-title">{{ player.name }}</h2>
                <p class="modal__meta">
                  <span class="mono">{{ player.player_code ?? 'No player ID yet' }}</span>
                  <span class="pill" [attr.data-status]="player.status">{{ player.status }}</span>
                </p>
              </div>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeDetail()">×</button>
            </div>

            <!-- Identity check gets its own band: it is the thing an admin is
                 on this screen to decide, and it was previously a footnote
                 tucked under the NIN that rendered nothing in the common case. -->
            <div class="idcheck" [attr.data-state]="ninState(player).tone">
              <span class="idcheck__dot" aria-hidden="true"></span>
              <div>
                <strong>{{ ninState(player).title }}</strong>
                <span>{{ ninState(player).detail }}</span>
              </div>
            </div>

            <dl class="detail">
              <div>
                <dt>NIN</dt>
                <dd>
                  @if (player.nin) {
                    <span class="mono">{{ ninShown() ? player.nin : maskNin(player.nin) }}</span>
                    <button type="button" class="linkish" (click)="ninShown.set(!ninShown())">
                      {{ ninShown() ? 'Hide' : 'Show' }}
                    </button>
                  } @else {
                    Not on file
                  }
                </dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd class="cap">{{ player.category ?? '—' }}</dd>
              </div>
              <div>
                <dt>Gender</dt>
                <dd class="cap">{{ player.gender || 'Not recorded' }}</dd>
              </div>
              <div>
                <dt>Date of birth</dt>
                <dd>{{ player.date_of_birth ? (player.date_of_birth | date: DATE_LONG) : 'Not recorded' }}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd class="break">{{ player.email ?? '—' }}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd class="mono">{{ player.phone ?? '—' }}</dd>
              </div>
              <div>
                <dt>Verified</dt>
                <dd>{{ player.verified_at ? (player.verified_at | date: DATE_LONG) : 'Not yet' }}</dd>
              </div>
              @if (canManageAccount()) {
                <div>
                  <dt>Login account</dt>
                  <dd class="break">
                    @if (player.has_login) {
                      {{ player.account_email ?? player.account_phone ?? 'Linked' }}
                      @if (player.must_change_password) {
                        <span class="pill" data-status="pending">must change password</span>
                      }
                    } @else {
                      No login account yet
                    }
                  </dd>
                </div>
              }
            </dl>

            <!-- Which club a player belongs to is the first thing asked about
                 them, and it was not on this screen at all. -->
            <section class="clubs-of">
              <h3>Clubs</h3>
              @if (detailLoading()) {
                <p class="muted">Loading membership…</p>
              } @else if (player.memberships?.length) {
                <ul>
                  @for (membership of player.memberships; track membership.id) {
                    <li>
                      <strong>{{ membership.club?.name ?? 'Unknown club' }}</strong>
                      <span class="pill" [attr.data-status]="membership.status">{{ membership.status }}</span>
                      <span class="cap muted">{{ membership.type }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="muted">Not a member of any club yet.</p>
              }
            </section>

            @if (canVerify() && player.status === 'pending') {
              @if (!player.nin) {
                <p class="muted">This player has no NIN on file yet — they must add one before they can be verified.</p>
              } @else {
                <button type="button" class="btn btn--primary" [disabled]="actingId() === player.id" (click)="verify(player)">
                  Verify identity
                </button>
              }
              @if (verifyError()) {
                <p class="field-error" role="alert">{{ verifyError() }}</p>
              }
            }

            <div class="modal__actions">
              @if (canManageAccount()) {
                <button type="button" class="btn" (click)="openAccount(player)">Edit login account</button>
              }
              <button type="button" class="btn" (click)="closeDetail()">Close</button>
            </div>
          </div>
        </div>
      }
    }

    @if (accountDialogOpen()) {
      @if (accountTarget(); as player) {
        <div class="modal">
          <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeAccount()"></button>

          <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="player-account-title">
            <div class="modal__head">
              <div>
                <h2 id="player-account-title">Edit login account</h2>
                <p class="modal__meta">{{ player.name }}</p>
              </div>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeAccount()">×</button>
            </div>

            <form [formGroup]="accountForm" (ngSubmit)="submitAccount(player)">
              <label>
                <span>Email</span>
                <input type="email" formControlName="email" placeholder="player@example.com" />
              </label>

              <label>
                <span>Phone</span>
                <input type="tel" inputmode="tel" maxlength="14" formControlName="phone" placeholder="0803 000 0000" />
                @if (accountForm.controls.phone.touched && accountForm.controls.phone.hasError('phoneIncomplete')) {
                  <em class="err">That phone number looks incomplete.</em>
                }
                @if (accountForm.controls.phone.touched && accountForm.controls.phone.hasError('phoneTooLong')) {
                  <em class="err">That phone number has too many digits.</em>
                }
              </label>

              <label>
                <span>New password (leave blank to keep the current one)</span>
                <input type="password" formControlName="password" placeholder="At least 8 characters" />
              </label>

              <label>
                <span>Confirm new password</span>
                <input type="password" formControlName="password_confirmation" />
              </label>

              @if (accountForm.hasError('passwordMismatch') && accountForm.controls.password_confirmation.touched) {
                <em class="err">Passwords do not match.</em>
              }

              @if (accountError()) {
                <p class="field-error">{{ accountError() }}</p>
              }

              <div class="modal__actions">
                <button type="button" class="btn" (click)="closeAccount()">Cancel</button>
                <button [class.is-loading]="accountSaving()" type="submit" class="btn btn--primary" [disabled]="accountSaving()">
                  {{ accountSaving() ? 'Saving…' : 'Save account' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    }
  `,
  styleUrl: './players-management.component.scss',
})
export class PlayersManagementComponent implements OnInit {
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly stateEndpoint = inject(StateEndpoint);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly players = signal<PlayerResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly status = signal<PlayerStatus | ''>('');
  protected readonly category = signal<MemberCategory | ''>('');
  protected readonly clubState = signal('');
  protected readonly states = signal<string[]>([]);
  protected readonly actingId = signal<number | null>(null);
  protected readonly summary = signal<PlayerSummary>({total: 0, active: 0, pending: 0, suspended: 0});
  protected readonly summaryLoading = signal(true);
  protected readonly exporting = signal(false);
  // Only Super Admin can suspend/reinstate; verify is also open to Secretary/Technical.
  protected readonly canChangeStatus = signal(false);
  protected readonly canVerify = signal(false);
  // Only Super Admin/Secretary can bulk-import — mirrors PlayerPolicy::import.
  protected readonly canImport = signal(false);
  protected readonly detailOpen = signal(false);
  protected readonly detail = signal<PlayerResource | null>(null);
  protected readonly verifyError = signal('');

  // Editing another person's login (email/phone/password) — Super Admin
  // only, mirrors PlayerPolicy::manageAccount.
  protected readonly canManageAccount = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly ninShown = signal(false);
  protected readonly accountDialogOpen = signal(false);
  protected readonly accountTarget = signal<PlayerResource | null>(null);
  protected readonly accountSaving = signal(false);
  protected readonly accountError = signal('');
  protected readonly accountForm = new FormGroup(
    {
      email: new FormControl('', {nonNullable: true, validators: [Validators.email]}),
      // This posts to PATCH /players/{player}/account, which validates the
      // number with App\Rules\NigerianPhone — catch it here rather than on a 422.
      phone: new FormControl('', {nonNullable: true, validators: [nigerianPhone()]}),
      password: new FormControl('', {nonNullable: true}),
      password_confirmation: new FormControl('', {nonNullable: true}),
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  private page = 1;

  protected headerDetails(): PortalHeaderDetail[] {
    const summary = this.summary();
    const loading = this.summaryLoading();
    return [
      {label: 'Total players', value: loading ? '…' : summary.total},
      {label: 'Active', value: loading ? '…' : summary.active},
      {label: 'Pending', value: loading ? '…' : summary.pending},
      {label: 'Suspended', value: loading ? '…' : summary.suspended},
    ];
  }

  ngOnInit(): void {
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => {
        this.canChangeStatus.set(role === 'super_admin');
        this.canVerify.set(role === 'super_admin' || role === 'secretary' || role === 'technical' || role === 'coordinator');
        this.canImport.set(role === 'super_admin' || role === 'secretary');
        this.canManageAccount.set(role === 'super_admin');
      });

    this.load();
    this.stateEndpoint.list().subscribe((states) => this.states.set(states));
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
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

  protected onClubStateChange(event: Event): void {
    this.clubState.set((event.target as HTMLSelectElement).value);
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected view(player: PlayerResource): void {
    this.verifyError.set('');
    this.ninShown.set(false);
    // Open on the list row so the panel paints immediately, then fill in the
    // parts only GET /players/{id} carries: memberships.club and the linked
    // login account. Without this the drawer could only ever say "Linked"
    // and had no idea which club the player belonged to.
    this.detail.set(player);
    this.detailOpen.set(true);
    this.detailLoading.set(true);
    this.playerEndpoint.details(player.id).subscribe({
      next: (fresh) => {
        this.detailLoading.set(false);
        if (this.detail()?.id === fresh.id) {
          this.detail.set(fresh);
        }
      },
      error: () => this.detailLoading.set(false),
    });
  }

  /**
   * What the identity check currently says, as one sentence an admin can act
   * on. `sandbox` is its own state on purpose: it means the lookup ran against
   * a test key that answers every NIN with the same fixture, so the result
   * proves nothing about this person.
   */
  protected ninState(player: PlayerResource): {tone: string; title: string; detail: string} {
    if (!player.nin) {
      return {
        tone: 'none',
        title: 'No NIN on file',
        detail: 'The player must supply a NIN before their identity can be checked.',
      };
    }

    switch (player.nin_verification_status) {
      case 'verified':
        return {tone: 'ok', title: 'Identity confirmed against NIMC', detail: this.checkedOn(player)};
      case 'sandbox':
        return {
          tone: 'warn',
          title: 'Checked against a test key',
          detail: 'The sandbox answers every NIN with the same fixture — this confirms nothing about this player.',
        };
      case 'mismatch':
        return {
          tone: 'bad',
          title: 'NIN belongs to someone else',
          detail: 'NIMC returned a different name. Correct the profile or the NIN before verifying.',
        };
      case 'failed':
        return {tone: 'bad', title: 'Identity check could not complete', detail: 'Try again — the lookup never returned an answer.'};
      default:
        return {
          tone: 'none',
          title: 'Identity not checked yet',
          detail: 'Verifying this player will check their NIN against NIMC.',
        };
    }
  }

  private checkedOn(player: PlayerResource): string {
    return player.nin_verified_at
      ? `Checked on ${new Date(player.nin_verified_at).toLocaleDateString('en-NG', {day: 'numeric', month: 'long', year: 'numeric'})}.`
      : 'Checked against the national register.';
  }

  /** A national identity number — shown masked until an admin asks for it. */
  protected maskNin(nin: string): string {
    return nin.length <= 4 ? nin : `${'•'.repeat(nin.length - 4)}${nin.slice(-4)}`;
  }

  protected closeDetail(): void {
    this.verifyError.set('');
    this.detailOpen.set(false);
    this.detail.set(null);
  }

  /** Re-fetches the player so account_email/account_phone (loaded only on GET /players/{id}) are current. */
  protected openAccount(player: PlayerResource): void {
    this.playerEndpoint.details(player.id).subscribe((fresh) => {
      this.accountTarget.set(fresh);
      this.accountError.set('');
      this.accountForm.reset({
        email: fresh.account_email ?? '',
        phone: fresh.account_phone ?? '',
        password: '',
        password_confirmation: '',
      });
      this.accountDialogOpen.set(true);
    });
  }

  protected closeAccount(): void {
    this.accountDialogOpen.set(false);
    this.accountTarget.set(null);
  }

  protected submitAccount(player: PlayerResource): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();

      return;
    }

    const {email, phone, password, password_confirmation} = this.accountForm.getRawValue();
    this.accountSaving.set(true);
    this.accountError.set('');

    this.playerEndpoint
      .updateAccount(player.id, {
        email: email.trim() || null,
        // The +234 form the API stores — a login phone saved any other way
        // stops matching what AuthService looks up at sign-in.
        phone: phone.trim() ? normalizeNigerianPhone(phone.trim()) : null,
        ...(password ? {password, password_confirmation} : {}),
      })
      .subscribe({
        next: (updated) => {
          this.accountSaving.set(false);
          this.players.update((players) => players.map((item) => (item.id === updated.id ? {...item, ...updated} : item)));
          if (this.detail()?.id === updated.id) {
            this.detail.set(updated);
          }
          this.closeAccount();
          this.notify('success', 'Login account updated.');
        },
        error: (err) => {
          this.accountSaving.set(false);
          this.accountError.set(err.error?.message ?? 'Could not update this account.');
        },
      });
  }

  /** Admin import uses the sheet's own club columns to place each player. */
  protected downloadSampleRoster(): void {
    downloadCsv('players-sample.csv', ['name', 'primary_club', 'secondary_club', 'phone', 'category'], [
      ['Ada Lovelace', 'Lagos Badminton Club', '', '08011112222', 'active'],
      ['Chidi Okafor', 'Gombe Badminton Club', 'Team Plateau BC', '08033334444', 'veteran'],
    ]);
  }

  protected verify(player: PlayerResource): void {
    this.verifyError.set('');
    this.updateStatus(player, this.playerEndpoint.verify(player.id), 'Player verified.');
  }

  protected suspend(player: PlayerResource): void {
    this.updateStatus(player, this.playerEndpoint.suspend(player.id), 'Player suspended.');
  }

  private updateStatus(player: PlayerResource, request: Observable<PlayerResource>, message: string): void {
    this.actingId.set(player.id);

    request.subscribe({
      next: (updated) => {
        this.players.update((players) => players.map((item) => (item.id === updated.id ? {...item, ...updated} : item)));
        if (this.detail()?.id === updated.id) {
          this.detail.set(updated);
        }
        this.actingId.set(null);
        this.verifyError.set('');
        this.notify('success', message);
      },
      error: (err) => {
        this.actingId.set(null);
        const text = err.error?.message ?? 'That player could not be updated.';
        // With the drawer open the admin is looking right at the button, so
        // show the NIMC reason inline instead of only in a transient toast.
        if (this.detailOpen() && this.detail()?.id === player.id) {
          this.verifyError.set(text);
        } else {
          this.notify('error', text);
        }
      },
    });
  }

  private currentFilters(): ListPlayersParams {
    return {
      search: this.search().trim(),
      status: this.status(),
      category: this.category(),
      club_state: this.clubState(),
    };
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.playerEndpoint
      .list({...this.currentFilters(), page: this.page})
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

    this.loadSummary();
  }

  private loadSummary(): void {
    this.summaryLoading.set(true);

    this.playerEndpoint.summary(this.currentFilters()).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.summaryLoading.set(false);
      },
      error: () => this.summaryLoading.set(false),
    });
  }

  protected exportCsv(): void {
    this.exporting.set(true);

    this.playerEndpoint.export(this.currentFilters()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `players-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.exporting.set(false);
        this.notify('error', err.error?.message ?? 'That export could not be built.');
      },
    });
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
