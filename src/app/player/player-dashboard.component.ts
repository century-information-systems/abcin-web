import {Component, HostListener, OnInit, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, catchError, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {PaymentEndpoint} from '../api/endpoints/payment.endpoint';
import {PlayerEndpoint} from '../api/endpoints/player.endpoint';
import {TransferWindowEndpoint} from '../api/endpoints/transfer-window.endpoint';
import {ClubMemberResource, ClubResource, MembershipType, duesPeriodLabel} from '../api/models/club.model';
import {PlayerResource} from '../api/models/player.model';
import {TransferWindowResource} from '../api/models/transfer-window.model';
import {DATE_LONG} from '../shared/date-formats';
import {FORM_IMPORTS, FORMAT_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../shared/validators/nigerian-phone.validator';
import {AuthActions} from '../store/auth/auth.actions';
import {NotificationActions} from '../store/notification/notification.actions';
import {selectUser} from '../store/auth/auth.reducer';

/**
 * Player dashboard. The player is resolved from the logged-in account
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
    <div class="player-dash">
      <!-- Player dashboard only: a top bar instead of the floating sidebar
           the other dashboards use, so the content runs full width. -->
      <header class="topbar">
        <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
          <img src="images/abcin-logo.png" alt="" width="52" height="52" />
          <span class="topbar__marks">
            <strong>ABCIN</strong>
            <em>Player portal</em>
          </span>
        </a>

        <nav class="topbar__quick" aria-label="Dashboard sections">
          <a href="#overview" (click)="scrollToSection($event, 'overview')">Overview</a>
          <a href="#clubs" (click)="scrollToSection($event, 'clubs')">My clubs</a>
          @if (payableMemberships().length > 0) {
            <a href="#dues" (click)="scrollToSection($event, 'dues')">Dues</a>
          }
          <a routerLink="/calendar">Calendar</a>
        </nav>

        <div class="topbar__account">
          <span class="topbar__who">{{ player()?.name ?? (loading() ? '' : 'Your account') }}</span>
          <button type="button" class="topbar__signout" (click)="logout()">Log out</button>
        </div>
      </header>

      <section class="dash player-dash__content" id="overview">
      @if (loadError()) {
        <section class="card card--error" role="alert">
          <h2>This dashboard could not load</h2>
          <p>{{ loadError() }}</p>
          <p>
            <button type="button" class="btn btn--primary btn--sm" [disabled]="loading()" (click)="load()">
              {{ loading() ? 'Trying again…' : 'Try again' }}
            </button>
          </p>
        </section>
      } @else {
        <!-- Everything below needs the player record; showing the shell without
             it means a "Pending" ID and four zeros that read as real data. -->

        @if (openTransferWindow(); as window) {
          <section class="card card--notice" role="status">
            <p>
              A club transfer window is open — <strong>{{ window.name }}</strong>, closing
              {{ window.closes_at | date: DATE_LONG }}.
              @if (canRequest()) {
                You can request an additional club until then.
              } @else {
                Both of your club slots are filled, so there's nothing left to request.
              }
            </p>
          </section>
        }

        <section class="club">
          <header class="hero">
            <div class="hero__identity">
              @if (loading() && !player()) {
                <span class="skeleton skeleton--circle" aria-hidden="true"></span>
                <div class="hero__copy">
                  <p class="eyebrow">Dashboard</p>
                  <span class="skeleton skeleton--title" aria-hidden="true"></span>
                  <span class="skeleton skeleton--pill" aria-hidden="true"></span>
                </div>
                <span class="sr-only" role="status">Loading your dashboard…</span>
              } @else {
                @if (player()?.photo_url) {
                  <img class="hero__logo" [src]="player()!.photo_url" alt="" />
                } @else {
                  <span class="hero__logo hero__logo--empty" aria-hidden="true">{{ initialsOf(player()?.name ?? 'Player') }}</span>
                }

                <div class="hero__copy">
                  <p class="eyebrow">Dashboard</p>
                  <h1>{{ player()?.name ?? 'Player Dashboard' }}</h1>
                  @if (player(); as player) {
                    <div class="hero__meta">
                      @if (player.player_code) {
                        <span class="tag">{{ player.player_code }}</span>
                      } @else {
                        <span class="hero__since">Player ID issues once ABCIN verifies your account</span>
                      }
                      <span class="pill" [attr.data-status]="player.status">{{ player.status }}</span>
                    </div>
                  }
                </div>
              }
            </div>

            <div class="hero__actions">
              <button type="button" class="btn btn--onDark" [disabled]="!player()" (click)="openProfileEdit()">
                Edit details
              </button>
              <button
                type="button"
                class="btn btn--primary"
                [disabled]="!player() || !canRequest()"
                [title]="canRequest() ? '' : requestBlockedReason()"
                (click)="openRequest()"
              >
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
                <dd>{{ player.date_of_birth ? (player.date_of_birth | date: DATE_LONG) : '—' }}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{{ player.phone ?? '—' }}</dd>
              </div>
              <div>
                <dt>NIN</dt>
                <dd>{{ player.nin ?? 'Not on file' }}</dd>
              </div>
            </dl>
          } @else if (loading()) {
            <dl class="info" aria-hidden="true">
              @for (field of [0, 1, 2, 3]; track field) {
                <div>
                  <dt><span class="skeleton skeleton--label"></span></dt>
                  <dd><span class="skeleton skeleton--value"></span></dd>
                </div>
              }
            </dl>
          }
        </section>

        <div class="stats">
          @if (loading() && !player()) {
            @for (tile of [0, 1, 2, 3]; track tile) {
              <div class="stat stat--skeleton" aria-hidden="true">
                <span class="skeleton skeleton--icon"></span>
                <span class="skeleton skeleton--label"></span>
                <span class="skeleton skeleton--value"></span>
              </div>
            }
          } @else {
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
            <em class="stat__note">Awaiting a decision</em>
          </article>

          <article class="stat">
            <span class="stat__icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none">
                <rect x="2.5" y="5" width="15" height="10.5" rx="2" stroke="currentColor" stroke-width="1.4" />
                <path d="M2.5 8.5h15" stroke="currentColor" stroke-width="1.4" />
                <circle cx="13.75" cy="12.4" r="1" fill="currentColor" />
              </svg>
            </span>
            <span class="stat__label">Dues due</span>
            <strong>{{ payableMemberships().length }}</strong>
            @if (payableMemberships().length) {
              <a class="stat__link" href="#dues" (click)="scrollToSection($event, 'dues')">Settle now</a>
            } @else {
              <em class="stat__note">Nothing outstanding</em>
            }
          </article>

          <article class="stat">
            <span class="stat__icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none">
                <rect x="2.75" y="4.25" width="14.5" height="11.5" rx="2" stroke="currentColor" stroke-width="1.4" />
                <circle cx="7.5" cy="9" r="1.75" stroke="currentColor" stroke-width="1.4" />
                <path d="M4.75 13.4c.5-1.2 1.55-1.9 2.75-1.9s2.25.7 2.75 1.9M12.25 8.25h3M12.25 11h2.25" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
              </svg>
            </span>
            <span class="stat__label">Player ID</span>
            <strong class="stat__code">{{ player()?.player_code ?? 'Pending' }}</strong>
            @if (player()?.player_code; as code) {
              <a class="stat__link" [routerLink]="['/players', code]">View public profile</a>
            } @else {
              <em class="stat__note">Issued once ABCIN verifies you</em>
            }
          </article>
          }
        </div>

        <section class="card" id="clubs">
          <div class="card__head">
            <h2>
              My clubs
              @if (!loading()) {
                <span class="count">{{ activeMembershipCount() }}</span>
              }
            </h2>
            <button
              type="button"
              class="btn btn--primary btn--sm"
              [disabled]="!player() || !canRequest()"
              [title]="canRequest() ? '' : requestBlockedReason()"
              (click)="openRequest()"
            >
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
          <section class="card" id="dues">
            <div class="card__head">
              <h2>Dues</h2>
            </div>

            @if (feeError()) {
              <em class="err" role="alert">{{ feeError() }}</em>
            }

            <div class="fees">
              @for (membership of payableMemberships(); track membership.id) {
                <div class="fees__row">
                  <div>
                    <strong>{{ membership.club?.name }}</strong>
                    <span class="muted-note">
                      <span class="cap">{{ membership.type }}</span> club · {{ membership.club!.dues_cadence }} ·
                      {{ duesPeriodLabel(membership.club!.dues_cadence) }}
                    </span>
                  </div>
                  <button [class.is-loading]="feeBusy()"
                    type="button"
                    class="btn btn--primary btn--sm"
                    [disabled]="feeBusy()"
                    (click)="payDues(membership)"
                  >
                    Pay {{ (membership.club!.dues_amount_kobo! / 100) | currency: 'NGN' : '₦' : '1.0-0' }}
                  </button>
                </div>
              }
            </div>
          </section>
        }
      }
      </section>
    </div>

    @if (profileDialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeProfileDialog()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title">
          <div class="modal__head">
            <h2 id="profile-dialog-title">Edit your details</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeProfileDialog()">×</button>
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()">
            <label class="avatar-upload">
              <span class="avatar-upload__label">Passport photo (optional)</span>
              <span class="avatar-upload__circle">
                @if (photoPreviewUrl() || player()?.photo_url) {
                  <img class="avatar-upload__img" [src]="photoPreviewUrl() ?? player()!.photo_url" alt="Passport photo" />
                } @else {
                  <span class="avatar-upload__placeholder" aria-hidden="true">{{ initialsOf(player()?.name ?? 'Player') }}</span>
                }
                <span class="avatar-upload__edit" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                </span>
                <input
                  class="avatar-upload__input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload a passport photo"
                  (change)="selectPhoto($event)"
                />
              </span>
            </label>

            <label>
              <span>Full name</span>
              <input type="text" formControlName="name" />
              @if (profileForm.controls.name.touched && profileForm.controls.name.invalid) {
                <em class="err">Your name is required.</em>
              }
            </label>

            <label>
              <span>Phone</span>
              <input type="tel" inputmode="tel" maxlength="14" formControlName="phone" placeholder="0803 000 0000" />
              @if (profileForm.controls.phone.touched && profileForm.controls.phone.hasError('phoneIncomplete')) {
                <em class="err">That phone number looks incomplete.</em>
              }
              @if (profileForm.controls.phone.touched && profileForm.controls.phone.hasError('phoneTooLong')) {
                <em class="err">That phone number has too many digits.</em>
              }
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
              </select>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeProfileDialog()">Cancel</button>
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">Save changes</button>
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
            <p class="muted-note">Primary is your main club; secondary is a second club you can also play for. You can request both at once.</p>

            @if (!canRequest()) {
              <p class="muted-note" role="note">{{ requestBlockedReason() }}</p>
            }

            <div class="field">
              <span>Primary club</span>
              @if (!canRequestPrimary()) {
                <select disabled>
                  <option>{{ hasPrimary() ? 'You already have a primary club' : 'Club transfers are closed right now' }}</option>
                </select>
              } @else {
                <select formControlName="primary_club_id">
                  <option value="">{{ clubsLoading() ? 'Loading clubs…' : 'No primary club' }}</option>
                  @for (club of clubs(); track club.id) {
                    <option [value]="club.id">{{ club.name }} ({{ club.club_code }})</option>
                  }
                </select>
              }
            </div>

            <div class="field">
              <span>Secondary club</span>
              @if (!canRequestSecondary()) {
                <select disabled>
                  <option>{{ hasSecondary() ? 'You already have a secondary club' : 'Club transfers are closed right now' }}</option>
                </select>
              } @else {
                <select formControlName="secondary_club_id">
                  <option value="">{{ clubsLoading() ? 'Loading clubs…' : 'No secondary club' }}</option>
                  @for (club of clubs(); track club.id) {
                    <option [value]="club.id">{{ club.name }} ({{ club.club_code }})</option>
                  }
                </select>
              }
            </div>

            @if (requestForm.touched && requestForm.hasError('atLeastOneClub')) {
              <em class="err">Choose at least one club.</em>
            }
            @if (requestForm.touched && requestForm.hasError('sameClubTwice')) {
              <em class="err">Pick two different clubs for primary and secondary.</em>
            }

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeRequestDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving() || !canRequest()">Send request</button>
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
  private readonly transferWindowEndpoint = inject(TransferWindowEndpoint);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly duesPeriodLabel = duesPeriodLabel;

  // Signals first, computed values after. Class fields initialise top-down, so
  // a computed declared above the signal it reads is a forward reference: TS
  // reports it as "used before its initialization" (TS2729) and only the fact
  // that computed() defers the read keeps it from throwing at runtime.
  protected readonly player = signal<PlayerResource | null>(null);
  protected readonly memberships = signal<ClubMemberResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly openTransferWindow = signal<TransferWindowResource | null>(null);
  protected readonly clubs = signal<ClubResource[]>([]);
  protected readonly clubsLoading = signal(false);
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoPreviewUrl = signal<string | null>(null);
  protected readonly profileDialogOpen = signal(false);
  protected readonly requestDialogOpen = signal(false);
  // One card per approved membership whose club has dues on; a club with
  // dues off (null/0 dues_amount_kobo) is simply never shown here.
  protected readonly feeBusy = signal(false);
  protected readonly feeError = signal('');
  protected readonly hasPrimary = computed(() =>
    this.memberships().some((m) => m.type === 'primary' && m.status !== 'rejected'),
  );
  protected readonly hasSecondary = computed(() =>
    this.memberships().some((m) => m.type === 'secondary' && m.status !== 'rejected'),
  );
  /**
   * Mirrors App\Services\Concerns\EnforcesMembershipRules: a type can only be
   * claimed once (assertTypeFree), and any further club — secondary included —
   * needs an open transfer window once the player already belongs to one.
   * Without this the dialog offered clubs the API then refused.
   */
  protected readonly hasAnyMembership = computed(() =>
    this.memberships().some((m) => m.status !== 'rejected'),
  );
  protected readonly canRequestPrimary = computed(
    () => !this.hasPrimary() && (!this.hasAnyMembership() || this.openTransferWindow() !== null),
  );
  protected readonly canRequestSecondary = computed(
    () => !this.hasSecondary() && (!this.hasAnyMembership() || this.openTransferWindow() !== null),
  );
  protected readonly canRequest = computed(
    () => this.canRequestPrimary() || this.canRequestSecondary(),
  );
  protected readonly requestBlockedReason = computed(() => {
    if (this.hasAnyMembership() && this.openTransferWindow() === null) {
      return 'Club transfers are closed right now — you can add a club when the next window opens.';
    }

    return 'You already hold a primary and a secondary club.';
  });

  protected readonly profileForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    phone: new FormControl('', {nonNullable: true, validators: [nigerianPhone()]}),
    gender: new FormControl<'' | 'male' | 'female'>('', {nonNullable: true}),
    category: new FormControl<'' | 'active' | 'veteran'>('', {nonNullable: true}),
  });

  // Lets a player pick a primary and a secondary club in the same step —
  // no category restricts this; Active and Veteran players both get both
  // slots. Whichever slot(s) already has a non-rejected membership is
  // disabled in the template rather than offered again.
  protected readonly requestForm = new FormGroup(
    {
      primary_club_id: new FormControl<number | ''>(''),
      secondary_club_id: new FormControl<number | ''>(''),
    },
    {
      validators: [
        (group) => {
          const primary = group.get('primary_club_id')!.value;
          const secondary = group.get('secondary_club_id')!.value;

          if (!primary && !secondary) {
            return {atLeastOneClub: true};
          }

          if (primary && secondary && primary === secondary) {
            return {sameClubTwice: true};
          }

          return null;
        },
      ],
    },
  );

  protected activeMembershipCount(): number {
    return this.memberships().filter((m) => m.status !== 'rejected').length;
  }

  protected pendingMembershipCount(): number {
    return this.memberships().filter((m) => m.status === 'pending').length;
  }

  protected payableMemberships(): ClubMemberResource[] {
    return this.memberships().filter(
      (m) => m.status === 'approved' && (m.club?.dues_amount_kobo ?? 0) > 0 && !m.dues_paid_current_period,
    );
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  /**
   * A plain `href="#id"` resolves against `<base href="/">` (index.html),
   * not the current route — clicking one would navigate to `/#id` and
   * reload the whole app instead of scrolling. Intercept and scroll instead.
   */
  protected scrollToSection(event: Event, id: string): void {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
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
    this.load();
  }

  /**
   * Kept out of ngOnInit so the error card's "Try again" button can re-run the
   * same requests without a full page reload.
   */
  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');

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
          this.loadError.set(err.error?.message ?? 'We could not reach the ABCIN server — check your connection and try again.');
        },
      });

    this.transferWindowEndpoint.current().subscribe({
      next: (status) => this.openTransferWindow.set(status.is_open ? status.current : null),
      error: () => this.openTransferWindow.set(null),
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

    this.photoFile.set(null);
    const previousUrl = this.photoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
    this.photoPreviewUrl.set(null);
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

  /** Escape closes whichever dialog is open — both are modal, no close button
   * is reachable by keyboard otherwise without tabbing to it. */
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.saving()) {
      return;
    }

    if (this.profileDialogOpen()) {
      this.closeProfileDialog();
    } else if (this.requestDialogOpen()) {
      this.closeRequestDialog();
    }
  }

  protected selectPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;

    const previousUrl = this.photoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    this.photoFile.set(file);
    this.photoPreviewUrl.set(file ? URL.createObjectURL(file) : null);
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
        phone: phone.trim() ? normalizeNigerianPhone(phone.trim()) : null,
        gender: gender || null,
        category: category || null,
        photo: this.photoFile(),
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
    if (!this.canRequest()) {
      return;
    }

    this.requestForm.reset({primary_club_id: '', secondary_club_id: ''});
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

    const {primary_club_id, secondary_club_id} = this.requestForm.getRawValue();
    // Each request is caught on its own: picking both at once shouldn't mean
    // a rejection on one (e.g. already a member there) silently drops the
    // other that would otherwise have gone through.
    const requestOne = (clubId: number, type: MembershipType) =>
      this.playerEndpoint
        .requestMembership(player.id, {club_id: clubId, type})
        .pipe(catchError(() => of(null)));

    const requests: Observable<ClubMemberResource | null>[] = [];

    if (primary_club_id) {
      requests.push(requestOne(primary_club_id, 'primary'));
    }

    if (secondary_club_id) {
      requests.push(requestOne(secondary_club_id, 'secondary'));
    }

    this.saving.set(true);

    forkJoin(requests).subscribe((results) => {
      const newMemberships = results.filter((m): m is ClubMemberResource => m !== null);
      const failures = results.length - newMemberships.length;

      this.memberships.update((memberships) => [...newMemberships, ...memberships]);
      this.saving.set(false);

      if (failures === 0) {
        this.closeRequestDialog();
        this.notify('success', newMemberships.length > 1 ? 'Both clubs requested.' : 'Membership requested.');

        return;
      }

      if (newMemberships.length > 0) {
        this.closeRequestDialog();
        this.notify('error', 'One request went through; the other could not be sent.');

        return;
      }

      this.notify('error', 'That request could not be sent.');
    });
  }

  /** Redirects to Paystack's hosted checkout — no dialog, no bank transfer. */
  protected payDues(membership: ClubMemberResource): void {
    const clubId = membership.club?.id;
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

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
