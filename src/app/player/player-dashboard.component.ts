import {Component, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {PaymentEndpoint} from '../api/endpoints/payment.endpoint';
import {PlayerEndpoint} from '../api/endpoints/player.endpoint';
import {ClubMemberResource, ClubResource, MembershipType} from '../api/models/club.model';
import {PlayerResource} from '../api/models/player.model';
import {FORM_IMPORTS, FORMAT_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';
import {AuthActions} from '../store/auth/auth.actions';
import {NotificationActions} from '../store/notification/notification.actions';
import {selectUser} from '../store/auth/auth.reducer';

/**
 * M4 Player dashboard. The player is resolved from the logged-in account
 * (POST /auth/login does not embed it, GET /auth/me does), same pattern as
 * the club dashboard. Leaving a club isn't wired yet — there's no endpoint
 * for a player to remove their own membership, only a club removing one of
 * its members (ClubEndpoint.removeMember) — so "My clubs" is read-only plus
 * requesting a new one.
 */
@Component({
  selector: 'app-player-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, ...FORMAT_IMPORTS],
  template: `
    <header class="topbar">
      <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
        <img src="images/abcin-logo.png" alt="" width="36" height="36" />
        <span class="topbar__marks">
          <strong>ABCIN</strong>
          <em>Player portal</em>
        </span>
      </a>

      <div class="topbar__account">
        <span class="topbar__who">{{ player()?.name ?? 'Your account' }}</span>
        <button type="button" class="topbar__signout" (click)="logout()">Log out</button>
      </div>
    </header>

    <section class="dash">
      @if (loadError()) {
        <section class="card card--error" role="alert">
          <h2>This dashboard could not load</h2>
          <p>{{ loadError() }}</p>
        </section>
      }

      <section class="club">
        <header class="hero">
          <div class="hero__copy">
            <p class="eyebrow">Dashboard</p>
            <h1>{{ player()?.name ?? 'Player Dashboard' }}</h1>
            @if (player(); as player) {
              <div class="hero__meta">
                @if (player.player_code) {
                  <span class="tag">{{ player.player_code }}</span>
                } @else {
                  <span class="hero__since">Player ID issues once ABCIN approves your account</span>
                }
                <span class="pill" [attr.data-status]="player.status">{{ player.status }}</span>
              </div>
            }
          </div>

          <div class="hero__actions">
            <button type="button" class="btn btn--onDark" [disabled]="!player()" (click)="openProfileEdit()">
              Edit details
            </button>
            <button type="button" class="btn btn--primary" [disabled]="!player()" (click)="openRequest()">
              Request a club
            </button>
          </div>
        </header>

        @if (player(); as player) {
          <dl class="info">
            <div>
              <dt>Category</dt>
              <dd class="cap">{{ player.category ?? '—' }}</dd>
            </div>
            <div>
              <dt>Date of birth</dt>
              <dd>{{ player.date_of_birth ?? '—' }}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{{ player.phone ?? '—' }}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd class="cap">{{ player.status }}</dd>
            </div>
          </dl>
        }
      </section>

      <div class="stats">
        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <path d="M5.5 2.75h9v7.5a4.5 4.5 0 0 1-9 0v-7.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              <path d="M10 14.75v2.5m-2.75 0h5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">My clubs</span>
          <strong>{{ activeMembershipCount() }}</strong>
          <em class="stat__note">Primary and secondary combined</em>
        </article>

        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-width="1.4" />
              <path d="M10 5.75V10l3 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <span class="stat__label">Pending requests</span>
          <strong>{{ pendingMembershipCount() }}</strong>
          <em class="stat__note">Awaiting ABCIN sign-off</em>
        </article>

        <article class="stat stat--muted">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <rect x="2.75" y="4.25" width="14.5" height="13" rx="2" stroke="currentColor" stroke-width="1.4" />
              <path d="M2.75 8.25h14.5M6.5 2.75v3M13.5 2.75v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Active events</span>
          <strong>—</strong>
          <em class="stat__note">Opens when events go live</em>
        </article>

        <article class="stat stat--muted">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <path d="M4.75 2.75h7l3.5 3.5v11h-10.5v-14.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              <path d="M11.5 2.75v3.5h3.5M7.25 11h5.5M7.25 13.75h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Upcoming tournaments</span>
          <strong>—</strong>
          <a class="stat__link" routerLink="/tournaments">View calendar</a>
        </article>
      </div>

      <section class="card">
        <div class="card__head">
          <h2>
            My clubs
            <span class="count">{{ memberships().length }}</span>
          </h2>
          <button type="button" class="btn btn--primary btn--sm" [disabled]="!player()" (click)="openRequest()">
            Request a club
          </button>
        </div>

        <div class="table-wrap">
          <table class="members">
            <thead>
              <tr>
                <th>Club</th>
                <th>Club ID</th>
                <th>Type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (membership of memberships(); track membership.id) {
                <tr>
                  <td>
                    <span class="avatar" aria-hidden="true">{{ initialsOf(membership.club?.name ?? '?') }}</span>
                    <span class="who">{{ membership.club?.name ?? 'Unknown club' }}</span>
                  </td>
                  <td class="mono">{{ membership.club?.club_code ?? '—' }}</td>
                  <td class="cap">{{ membership.type }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="membership.status">{{ membership.status }}</span>
                    @if (membership.status === 'rejected' && membership.rejection_reason) {
                      <p class="muted-note">{{ membership.rejection_reason }}</p>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="empty">
                    @if (loading()) {
                      Loading your clubs…
                    } @else {
                      You're not registered with a club yet — request one to get started.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
      @if (payableMemberships().length > 0) {
        <section class="card">
          <div class="card__head">
            <h2>Monthly dues</h2>
          </div>

          <div class="fees">
            @for (membership of payableMemberships(); track membership.id) {
              <div class="fees__row">
                <div>
                  <strong>{{ membership.club?.name }}</strong>
                  <span class="muted-note">{{ membership.type }} club</span>
                </div>
                <button
                  type="button"
                  class="btn btn--primary btn--sm"
                  [disabled]="feeBusy()"
                  (click)="openDuesDialog(membership)"
                >
                  Pay {{ (membership.club!.monthly_dues_kobo! / 100) | currency: 'NGN' : 'symbol' : '1.0-0' }}
                </button>
              </div>
            }
          </div>
        </section>
      }
    </section>

    @if (duesDialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeDuesDialog()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="dues-dialog-title">
          <div class="modal__head">
            <h2 id="dues-dialog-title">Pay {{ duesMembership()?.club?.name }} dues</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeDuesDialog()">×</button>
          </div>

          <p>
            Amount:
            <strong>{{ (duesMembership()?.club?.monthly_dues_kobo ?? 0) / 100 | currency: 'NGN' : 'symbol' : '1.0-0' }}</strong>
          </p>

          @if (feeError()) {
            <em class="err" role="alert">{{ feeError() }}</em>
          }

          <div class="modal__actions">
            <button type="button" class="btn" [disabled]="feeBusy()" (click)="payDuesWithBankTransfer()">
              Bank transfer
            </button>
            <button type="button" class="btn btn--primary" [disabled]="feeBusy()" (click)="payDuesWithPaystack()">
              Pay with Paystack
            </button>
          </div>
        </div>
      </div>
    }

    @if (profileDialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeProfileDialog()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title">
          <div class="modal__head">
            <h2 id="profile-dialog-title">Edit your details</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeProfileDialog()">×</button>
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()">
            <label>
              <span>Full name</span>
              <input type="text" formControlName="name" />
              @if (profileForm.controls.name.touched && profileForm.controls.name.invalid) {
                <em class="err">Your name is required.</em>
              }
            </label>

            <label>
              <span>Phone</span>
              <input type="tel" formControlName="phone" />
            </label>

            <label>
              <span>Gender</span>
              <select formControlName="gender">
                <option value="">Not set</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </label>

            <label>
              <span>Category</span>
              <select formControlName="category">
                <option value="">Not set</option>
                <option value="active">Active</option>
                <option value="veteran">Veteran</option>
                <option value="junior">Junior</option>
              </select>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeProfileDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">Save changes</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (requestDialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeRequestDialog()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="request-dialog-title">
          <div class="modal__head">
            <h2 id="request-dialog-title">Request a club</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeRequestDialog()">×</button>
          </div>

          <form [formGroup]="requestForm" (ngSubmit)="saveRequest()">
            <label>
              <span>Club</span>
              <select formControlName="club_id">
                <option value="" disabled>{{ clubsLoading() ? 'Loading clubs…' : 'Select a club' }}</option>
                @for (club of clubs(); track club.id) {
                  <option [value]="club.id">{{ club.name }} ({{ club.club_code }})</option>
                }
              </select>
              @if (requestForm.controls.club_id.touched && requestForm.controls.club_id.invalid) {
                <em class="err">Choose a club to request.</em>
              }
            </label>

            <label>
              <span>Membership type</span>
              <select formControlName="type">
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
              </select>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeRequestDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">Send request</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './player-dashboard.component.scss',
})
export class PlayerDashboardComponent implements OnInit {
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);

  // M7 — one card per approved membership whose club has dues on; a club
  // with dues off (null/0 monthly_dues_kobo) is simply never shown here.
  protected readonly duesDialogOpen = signal(false);
  protected readonly duesMembership = signal<ClubMemberResource | null>(null);
  protected readonly feeBusy = signal(false);
  protected readonly feeError = signal('');

  protected readonly player = signal<PlayerResource | null>(null);
  protected readonly memberships = signal<ClubMemberResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);

  protected readonly profileDialogOpen = signal(false);
  protected readonly requestDialogOpen = signal(false);
  protected readonly clubs = signal<ClubResource[]>([]);
  protected readonly clubsLoading = signal(false);

  protected readonly profileForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    phone: new FormControl('', {nonNullable: true}),
    gender: new FormControl<'' | 'male' | 'female'>('', {nonNullable: true}),
    category: new FormControl<'' | 'active' | 'veteran' | 'junior'>('', {nonNullable: true}),
  });

  protected readonly requestForm = new FormGroup({
    club_id: new FormControl<number | ''>('', {nonNullable: true, validators: [Validators.required]}),
    type: new FormControl<MembershipType>('primary', {nonNullable: true}),
  });

  protected activeMembershipCount(): number {
    return this.memberships().filter((m) => m.status !== 'rejected').length;
  }

  protected pendingMembershipCount(): number {
    return this.memberships().filter((m) => m.status === 'pending').length;
  }

  protected payableMemberships(): ClubMemberResource[] {
    return this.memberships().filter((m) => m.status === 'approved' && (m.club?.monthly_dues_kobo ?? 0) > 0);
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  ngOnInit(): void {
    this.loading.set(true);

    this.playerId$()
      .pipe(switchMap((playerId) => this.playerEndpoint.details(playerId)))
      .subscribe({
        next: (player) => {
          this.player.set(player);
          this.memberships.set(player.memberships ?? []);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(err.error?.message ?? 'Check your connection and reload the page.');
        },
      });
  }

  /**
   * The player id comes off the logged-in account; GET /auth/me is the one
   * endpoint that embeds it (login only returns the account itself) — same
   * pattern as the club dashboard's clubId$().
   */
  private playerId$(): Observable<number> {
    return this.store.select(selectUser).pipe(
      take(1),
      switchMap((user) => {
        if (user?.player?.id) {
          return of(user.player.id);
        }

        return this.authEndpoint.me().pipe(map(({user: account}) => account.player?.id ?? null));
      }),
      switchMap((playerId) =>
        playerId
          ? of(playerId)
          : throwError(() => ({error: {message: 'No player profile is linked to this account yet.'}})),
      ),
    );
  }

  protected openProfileEdit(): void {
    const player = this.player();
    if (!player) {
      return;
    }

    this.profileForm.setValue({
      name: player.name,
      phone: player.phone ?? '',
      gender: player.gender ?? '',
      category: player.category ?? '',
    });
    this.profileDialogOpen.set(true);
  }

  protected closeProfileDialog(): void {
    this.profileDialogOpen.set(false);
  }

  protected saveProfile(): void {
    const player = this.player();
    if (this.profileForm.invalid || !player) {
      this.profileForm.markAllAsTouched();

      return;
    }

    const {name, phone, gender, category} = this.profileForm.getRawValue();
    this.saving.set(true);

    this.playerEndpoint
      .update(player.id, {
        name: name.trim(),
        phone: phone.trim() || null,
        gender: gender || null,
        category: category || null,
      })
      .subscribe({
        next: (updated) => {
          this.player.set(updated);
          this.saving.set(false);
          this.closeProfileDialog();
          this.notify('success', 'Profile updated.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notify('error', err.error?.message ?? 'Your profile could not be updated.');
        },
      });
  }

  protected openRequest(): void {
    this.requestForm.reset({club_id: '', type: 'primary'});
    this.requestDialogOpen.set(true);

    if (this.clubs().length === 0) {
      this.clubsLoading.set(true);
      this.clubEndpoint.list({status: 'active', per_page: 100}).subscribe({
        next: ({data}) => {
          this.clubs.set(data);
          this.clubsLoading.set(false);
        },
        error: () => this.clubsLoading.set(false),
      });
    }
  }

  protected closeRequestDialog(): void {
    this.requestDialogOpen.set(false);
  }

  protected saveRequest(): void {
    const player = this.player();
    if (this.requestForm.invalid || !player) {
      this.requestForm.markAllAsTouched();

      return;
    }

    const {club_id, type} = this.requestForm.getRawValue();
    this.saving.set(true);

    this.playerEndpoint.requestMembership(player.id, {club_id: club_id as number, type}).subscribe({
      next: (membership) => {
        this.memberships.update((memberships) => [membership, ...memberships]);
        this.saving.set(false);
        this.closeRequestDialog();
        this.notify('success', 'Membership requested — awaiting ABCIN sign-off.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That request could not be sent.');
      },
    });
  }

  protected openDuesDialog(membership: ClubMemberResource): void {
    this.duesMembership.set(membership);
    this.feeError.set('');
    this.duesDialogOpen.set(true);
  }

  protected closeDuesDialog(): void {
    this.duesDialogOpen.set(false);
    this.duesMembership.set(null);
  }

  protected payDuesWithPaystack(): void {
    const clubId = this.duesMembership()?.club?.id;
    if (!clubId) {
      return;
    }

    this.feeBusy.set(true);
    this.feeError.set('');

    this.paymentEndpoint
      .initializePaystack('player_dues', `${window.location.origin}/payments/callback`, clubId)
      .subscribe({
        next: ({authorization_url}) => {
          window.location.href = authorization_url;
        },
        error: (err) => {
          this.feeBusy.set(false);
          this.feeError.set(err.error?.message ?? 'Could not start the payment. Try again.');
        },
      });
  }

  protected payDuesWithBankTransfer(): void {
    const clubId = this.duesMembership()?.club?.id;
    if (!clubId) {
      return;
    }

    this.feeBusy.set(true);
    this.feeError.set('');

    this.paymentEndpoint.createBankTransfer('player_dues', clubId).subscribe({
      next: () => {
        this.feeBusy.set(false);
        this.closeDuesDialog();
        this.notify('success', 'Recorded — pending confirmation once we receive your transfer.');
      },
      error: (err) => {
        this.feeBusy.set(false);
        this.feeError.set(err.error?.message ?? 'That could not be recorded. Try again.');
      },
    });
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
