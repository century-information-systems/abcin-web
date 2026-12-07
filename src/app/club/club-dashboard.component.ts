import {Component, ElementRef, HostListener, OnInit, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {PaymentEndpoint} from '../api/endpoints/payment.endpoint';
import {ClubMemberResource, ClubResource, ClubStats, MemberCategory} from '../api/models/club.model';
import {PaymentType} from '../api/models/payment.model';
import {FORM_IMPORTS, FORMAT_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';
import {NotificationActions} from '../store/notification/notification.actions';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';

/**
 * M3 Club dashboard. The club is resolved from the logged-in account
 * (POST /auth/login does not embed it, GET /auth/me does), then the details,
 * stat tiles and roster all come from the club endpoints.
 */
@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, ...FORMAT_IMPORTS],
  template: `
    <header class="topbar">
      <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
        <img src="images/abcin-logo.png" alt="" width="36" height="36" />
        <span class="topbar__marks">
          <strong>ABCIN</strong>
          <em>Club portal</em>
        </span>
      </a>

      <div class="topbar__account">
        <span class="topbar__who">{{ club()?.name ?? 'Your club' }}</span>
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
            <h1>{{ club()?.name ?? 'Club Dashboard' }}</h1>
            @if (club(); as club) {
              <div class="hero__meta">
                <span class="tag">{{ club.club_code }}</span>
                <span class="pill" [attr.data-status]="club.status">{{ club.status }}</span>
                @if (club.registration_date) {
                  <span class="hero__since">Registered {{ club.registration_date }}</span>
                }
              </div>
            }
          </div>

          <div class="hero__actions">
            <button type="button" class="btn btn--onDark" [disabled]="!club()" (click)="openClubEdit()">
              Edit details
            </button>
            <button type="button" class="btn btn--primary" [disabled]="!club()" (click)="openAdd()">
              Add member
            </button>
          </div>
        </header>

        @if (club(); as club) {
          <dl class="info">
            <div>
              <dt>Chairman</dt>
              <dd>{{ club.chairman_name ?? '—' }}</dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>{{ club.address }}</dd>
            </div>
            <div>
              <dt>Club ID</dt>
              <dd class="mono">{{ club.club_code }}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd class="cap">{{ club.status }}</dd>
            </div>
          </dl>
        }
      </section>

      <div class="stats">
        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <circle cx="7.5" cy="6.5" r="2.75" stroke="currentColor" stroke-width="1.4" />
              <path d="M2.75 16c0-2.4 2.13-4 4.75-4s4.75 1.6 4.75 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
              <path d="M13.5 4.4a2.6 2.6 0 0 1 0 4.95M15 15.6c0-1.9-.8-3.2-2-3.95" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Total players</span>
          <strong>{{ stats()?.total_players ?? '—' }}</strong>
          <a class="stat__link" routerLink="/players">View all</a>
        </article>

        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <path d="M5.5 2.75h9v7.5a4.5 4.5 0 0 1-9 0v-7.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              <path d="M10 14.75v2.5m-2.75 0h5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Pending approvals</span>
          <strong>{{ stats()?.pending_approvals ?? '—' }}</strong>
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
          <h2>Fees &amp; Payments</h2>
        </div>

        @if (club(); as club) {
          <div class="fees">
            @if (!club.registration_fee_paid) {
              <div class="fees__row">
                <div>
                  <strong>Registration fee</strong>
                  <span class="muted-note">One-time, required before ABCIN can activate your club.</span>
                </div>
                <button type="button" class="btn btn--primary btn--sm" [disabled]="feeBusy()" (click)="openFeeDialog('club_registration')">
                  Pay {{ registrationFeeKobo / 100 | currency: 'NGN' : 'symbol' : '1.0-0' }}
                </button>
              </div>
            } @else {
              <div class="fees__row">
                <div>
                  <strong>Annual renewal</strong>
                  <span class="muted-note">
                    @if (club.renewal_due_at) {
                      Due {{ club.renewal_due_at }}
                    } @else {
                      Not due yet
                    }
                  </span>
                </div>
                <button type="button" class="btn btn--sm" [disabled]="feeBusy()" (click)="openFeeDialog('club_renewal')">
                  Pay {{ renewalFeeKobo / 100 | currency: 'NGN' : 'symbol' : '1.0-0' }}
                </button>
              </div>
            }
          </div>
        }
      </section>

      <section class="card">
        <div class="card__head">
          <h2>
            Club members
            <span class="count">{{ members().length }}</span>
          </h2>
          <button
            type="button"
            class="btn btn--primary btn--sm"
            [disabled]="!club()"
            (click)="openAdd()"
          >
            Add member
          </button>
        </div>

        <div class="table-wrap">
          <table class="members">
            <thead>
              <tr>
                <th>Player</th>
                <th>Player ID</th>
                <th>Category</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (member of members(); track member.id) {
                <tr>
                  <td>
                    <span class="avatar" aria-hidden="true">{{ initialsOf(member.player.name) }}</span>
                    <span class="who">{{ member.player.name }}</span>
                  </td>
                  <td class="mono">{{ member.player.player_code ?? '—' }}</td>
                  <td class="cap">{{ member.player.category ?? '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td class="right">
                    <button type="button" class="ghost" (click)="openEdit(member)">Edit</button>
                    <button type="button" class="ghost ghost--danger" (click)="removeMember(member)">
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">
                    @if (loading()) {
                      Loading members…
                    } @else {
                      No members yet — add the first player to get started.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>

    @if (dialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="member-dialog-title">
          <div class="modal__head">
            <h2 id="member-dialog-title">
              {{ editingId() ? 'Edit member' : 'Add member' }}
            </h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="memberForm" (ngSubmit)="save()">
            <label>
              <span>Full name</span>
              <input #nameInput type="text" formControlName="name" placeholder="e.g. Ada Obi" />
              @if (memberForm.controls.name.touched && memberForm.controls.name.invalid) {
                <em class="err">A player name is required.</em>
              }
            </label>

            <label>
              <span>Email</span>
              <input type="email" formControlName="email" placeholder="e.g. ada.obi@example.com" />
              @if (memberForm.controls.email.touched && memberForm.controls.email.invalid) {
                <em class="err">Enter a valid email address.</em>
              }
              <small class="hint">
                If this player signs up on their own later with this email, they'll be linked to
                this roster entry instead of starting a duplicate one.
              </small>
            </label>

            <label>
              <span>Phone</span>
              <input type="tel" formControlName="phone" placeholder="e.g. +234..." />
            </label>

            <label>
              <span>Category</span>
              <select formControlName="category">
                <option value="active">Active</option>
                <option value="veteran">Veteran</option>
                <option value="junior">Junior</option>
              </select>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ editingId() ? 'Save changes' : 'Add member' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (clubDialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeClubDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="club-dialog-title">
          <div class="modal__head">
            <h2 id="club-dialog-title">Edit club information</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeClubDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="clubForm" (ngSubmit)="saveClub()">
            <label>
              <span>Club name</span>
              <input type="text" formControlName="name" />
              @if (clubForm.controls.name.touched && clubForm.controls.name.invalid) {
                <em class="err">A club name is required.</em>
              }
            </label>

            <label>
              <span>Address</span>
              <input type="text" formControlName="address" placeholder="Street, city, state" />
              @if (clubForm.controls.address.touched && clubForm.controls.address.invalid) {
                <em class="err">A club address is required.</em>
              }
            </label>

            <label>
              <span>Chairman</span>
              <input type="text" formControlName="chairman_name" placeholder="e.g. Adeleke Okonkwo" />
            </label>

            <label>
              <span>Monthly dues (₦)</span>
              <input type="number" min="0" step="1" formControlName="monthly_dues" placeholder="Leave blank to turn dues off" />
              <small class="hint">What each of your players pays you per month. Leave blank or 0 to turn dues off.</small>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeClubDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">Save changes</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (feeDialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeFeeDialog()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="fee-dialog-title">
          <div class="modal__head">
            <h2 id="fee-dialog-title">
              {{ payingFeeType() === 'club_registration' ? 'Pay registration fee' : 'Pay annual renewal' }}
            </h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeFeeDialog()">×</button>
          </div>

          <p>
            Amount:
            <strong>{{ (payingFeeType() === 'club_registration' ? registrationFeeKobo : renewalFeeKobo) / 100 | currency: 'NGN' : 'symbol' : '1.0-0' }}</strong>
          </p>

          @if (feeError()) {
            <em class="err" role="alert">{{ feeError() }}</em>
          }

          <div class="modal__actions">
            <button type="button" class="btn" [disabled]="feeBusy()" (click)="payWithBankTransfer()">
              Bank transfer
            </button>
            <button type="button" class="btn btn--primary" [disabled]="feeBusy()" (click)="payWithPaystack()">
              Pay with Paystack
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './club-dashboard.component.scss',
})
export class ClubDashboardComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  // M7 — fixed club->ABCIN fees. Must match config/payments.php on abcin-api;
  // there's no dedicated "fees config" endpoint yet, so these are a stand-in.
  protected readonly registrationFeeKobo = 6000000; // ₦60,000
  protected readonly renewalFeeKobo = 5000000; // ₦50,000

  protected readonly feeDialogOpen = signal(false);
  protected readonly payingFeeType = signal<PaymentType | null>(null);
  protected readonly feeBusy = signal(false);
  protected readonly feeError = signal('');

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly stats = signal<ClubStats | null>(null);
  protected readonly members = signal<ClubMemberResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly clubDialogOpen = signal(false);

  protected readonly memberForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    email: new FormControl('', {nonNullable: true, validators: [Validators.email]}),
    phone: new FormControl('', {nonNullable: true}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
  });

  protected readonly clubForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    address: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    chairman_name: new FormControl('', {nonNullable: true}),
    // Naira in the UI; converted to kobo on submit. Empty means "off".
    monthly_dues: new FormControl<number | null>(null, {validators: [Validators.min(0)]}),
  });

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

    this.clubId$()
      .pipe(
        switchMap((clubId) =>
          forkJoin({
            club: this.clubEndpoint.details(clubId),
            stats: this.clubEndpoint.stats(clubId),
            members: this.clubEndpoint.members(clubId),
          }),
        ),
      )
      .subscribe({
        next: ({club, stats, members}) => {
          this.club.set(club);
          this.stats.set(stats);
          this.members.set(members);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(
            err.error?.message ?? 'Check your connection and reload the page.',
          );
        },
      });
  }

  /**
   * The club id comes off the logged-in account; GET /auth/me is the one
   * endpoint that embeds it (login only returns the account itself).
   */
  private clubId$(): Observable<number> {
    return this.store.select(selectUser).pipe(
      take(1),
      switchMap((user) => {
        if (user?.club?.id) {
          return of(user.club.id);
        }

        return this.authEndpoint
          .me()
          .pipe(map(({user: account}) => account.club?.id ?? null));
      }),
      switchMap((clubId) =>
        clubId
          ? of(clubId)
          : throwError(() => ({error: {message: 'No club is linked to this account yet.'}})),
      ),
    );
  }

  @HostListener('document:keydown.escape')
  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.memberForm.reset({name: '', category: 'active'});
    this.clubDialogOpen.set(false);
  }

  protected openAdd(): void {
    this.editingId.set(null);
    this.memberForm.reset({name: '', email: '', phone: '', category: 'active'});
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openEdit(member: ClubMemberResource): void {
    this.editingId.set(member.id);
    this.memberForm.setValue({
      name: member.player.name,
      email: member.player.email ?? '',
      phone: member.player.phone ?? '',
      category: member.player.category ?? 'active',
    });
    this.dialogOpen.set(true);
    this.focusName();
  }

  private focusName(): void {
    setTimeout(() => this.nameInput()?.nativeElement.focus());
  }

  protected save(): void {
    const club = this.club();
    if (this.memberForm.invalid || !club) {
      this.memberForm.markAllAsTouched();

      return;
    }

    const {name, email, phone, category} = this.memberForm.getRawValue();
    const dto = {
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      category,
    };
    const editingId = this.editingId();

    this.saving.set(true);

    const request = editingId
      ? this.clubEndpoint.updateMember(club.id, editingId, dto)
      : this.clubEndpoint.addMember(club.id, dto);

    request.subscribe({
      next: (member) => {
        this.members.update((members) =>
          editingId
            ? members.map((item) => (item.id === member.id ? member : item))
            : [member, ...members],
        );
        this.saving.set(false);
        this.closeDialog();
        this.refreshStats();
        this.notify('success', editingId ? 'Member updated.' : 'Member added.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That member could not be saved.');
      },
    });
  }

  protected removeMember(member: ClubMemberResource): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.removeMember(club.id, member.id).subscribe({
      next: () => {
        this.members.update((members) => members.filter((item) => item.id !== member.id));
        this.refreshStats();
        this.notify('success', 'Member removed.');
      },
      error: (err) => this.notify('error', err.error?.message ?? 'That member could not be removed.'),
    });
  }

  protected openClubEdit(): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubForm.setValue({
      name: club.name,
      address: club.address,
      chairman_name: club.chairman_name ?? '',
      monthly_dues: club.monthly_dues_kobo ? club.monthly_dues_kobo / 100 : null,
    });
    this.clubDialogOpen.set(true);
  }

  protected closeClubDialog(): void {
    this.clubDialogOpen.set(false);
  }

  protected saveClub(): void {
    const club = this.club();
    if (this.clubForm.invalid || !club) {
      this.clubForm.markAllAsTouched();

      return;
    }

    const {name, address, chairman_name, monthly_dues} = this.clubForm.getRawValue();
    this.saving.set(true);

    this.clubEndpoint
      .update(club.id, {
        name: name.trim(),
        address: address.trim(),
        chairman_name: chairman_name.trim(),
        monthly_dues_kobo: Math.round((monthly_dues ?? 0) * 100),
      })
      .subscribe({
        next: (updated) => {
          this.club.set(updated);
          this.saving.set(false);
          this.closeClubDialog();
          this.notify('success', 'Club updated.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notify('error', err.error?.message ?? 'The club could not be updated.');
        },
      });
  }

  protected openFeeDialog(type: PaymentType): void {
    this.payingFeeType.set(type);
    this.feeError.set('');
    this.feeDialogOpen.set(true);
  }

  protected closeFeeDialog(): void {
    this.feeDialogOpen.set(false);
    this.payingFeeType.set(null);
  }

  protected payWithPaystack(): void {
    const type = this.payingFeeType();
    if (!type) {
      return;
    }

    this.feeBusy.set(true);
    this.feeError.set('');

    this.paymentEndpoint
      .initializePaystack(type, `${window.location.origin}/payments/callback`)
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

  protected payWithBankTransfer(): void {
    const type = this.payingFeeType();
    if (!type) {
      return;
    }

    this.feeBusy.set(true);
    this.feeError.set('');

    this.paymentEndpoint.createBankTransfer(type).subscribe({
      next: () => {
        this.feeBusy.set(false);
        this.closeFeeDialog();
        this.notify('success', 'Recorded — pending confirmation once we receive your transfer.');
      },
      error: (err) => {
        this.feeBusy.set(false);
        this.feeError.set(err.error?.message ?? 'That could not be recorded. Try again.');
      },
    });
  }

  /** Totals and pending approvals move with every roster change. */
  private refreshStats(): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.stats(club.id).subscribe((stats) => this.stats.set(stats));
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
