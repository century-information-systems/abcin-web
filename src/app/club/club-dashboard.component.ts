import {Component, ElementRef, HostListener, OnInit, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {
  ClubMemberResource,
  ClubOfficialResource,
  ClubResource,
  ClubStats,
  Gender,
  MemberCategory,
  MembershipType,
  OFFICIAL_ROLES,
  OfficialRole,
  SaveClubMemberDto,
  SaveOfficialDto,
} from '../api/models/club.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';
import {NotificationsBellComponent} from '../shared/notifications-bell/notifications-bell.component';
import {NotificationActions} from '../store/notification/notification.actions';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';

/** Mirrors UploadRules::DOCUMENT_MAX_KB on the API (office ID documents). */
const OFFICIAL_ID_MAX_BYTES = 5 * 1024 * 1024;

/**
 * M3 Club dashboard. The club is resolved from the logged-in account
 * (POST /auth/login does not embed it, GET /auth/me does), then the details,
 * stat tiles and roster all come from the club endpoints.
 */
@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, NotificationsBellComponent],
  template: `
    <header class="topbar">
      <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
        <img src="images/abcin-logo.png" alt="" width="36" height="36" />
        <span class="topbar__marks">
          <strong>ABCIN</strong>
          <em>Club portal</em>
        </span>
      </a>

      <nav class="topbar__nav" aria-label="Club portal">
        <a
          routerLink="/club"
          routerLinkActive="is-active"
          [routerLinkActiveOptions]="{exact: true}"
          >Dashboard</a
        >
        <a routerLink="/club/members" routerLinkActive="is-active">Members</a>
        <a routerLink="/club/officials" routerLinkActive="is-active">Officials</a>
        <a routerLink="/club/dues" routerLinkActive="is-active">Dues</a>
      </nav>

      <div class="topbar__account">
        <app-notifications-bell />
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
          <a class="stat__link" routerLink="/club/members">View all</a>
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
          <h2>
            Club officials
            <span class="count">{{ officials().length }}</span>
          </h2>
          <div class="card__actions">
            <a class="btn btn--sm" routerLink="/club/officials">Manage officials</a>
            <button
              type="button"
              class="btn btn--primary btn--sm"
              [disabled]="!club()"
              (click)="openAddOfficial()"
            >
              Add official
            </button>
          </div>
        </div>

        <ul class="officials">
          @for (official of officials(); track official.id) {
            <li class="official">
              <span class="avatar" aria-hidden="true">{{ initialsOf(official.name) }}</span>

              <div class="official__body">
                <p class="official__name">{{ official.name }}</p>
                <p class="official__meta">
                  <span class="pill" [attr.data-role]="official.role">
                    {{ roleLabel(official.role) }}
                  </span>
                  @if (official.phone) {
                    <span class="official__phone">{{ official.phone }}</span>
                  }
                </p>
                @if (official.address) {
                  <p class="official__address">{{ official.address }}</p>
                }
              </div>

              <div class="official__actions">
                @if (official.has_id_document) {
                  <button type="button" class="ghost" (click)="downloadOfficialId(official)">
                    ID
                  </button>
                }
                <button type="button" class="ghost" (click)="openEditOfficial(official)">Edit</button>
                <button
                  type="button"
                  class="ghost ghost--danger"
                  [disabled]="official.role === 'chairman'"
                  [attr.title]="
                    official.role === 'chairman'
                      ? 'The chairman cannot be removed — change the role instead.'
                      : null
                  "
                  (click)="removeOfficial(official)"
                >
                  Remove
                </button>
              </div>
            </li>
          } @empty {
            <li class="empty">
              @if (loading()) {
                Loading officials…
              } @else {
                No officials on record yet.
              }
            </li>
          }
        </ul>
      </section>

      <section class="card">
        <div class="card__head">
          <h2>
            Club members
            <span class="count">{{ members().length }}</span>
          </h2>
          <div class="card__actions">
            <a class="btn btn--sm" routerLink="/club/members">Manage members</a>
            <button
              type="button"
              class="btn btn--primary btn--sm"
              [disabled]="!club()"
              (click)="openAdd()"
            >
              Add member
            </button>
          </div>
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
                    <button type="button" class="member" (click)="openMember(member)">
                      <span class="avatar" aria-hidden="true">{{ initialsOf(member.player.name) }}</span>
                      <span class="who">{{ member.player.name }}</span>
                    </button>
                  </td>
                  <td class="mono">{{ member.player.player_code ?? '—' }}</td>
                  <td class="cap">{{ member.player.category ?? '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td class="right">
                    <button type="button" class="ghost" (click)="openMember(member)">View</button>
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

    @if (selectedMember(); as member) {
      <div class="drawer">
        <button
          type="button"
          class="drawer__scrim"
          aria-label="Close profile"
          (click)="closeMember()"
        ></button>

        <aside
          class="drawer__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-profile-title"
        >
          <header class="drawer__head">
            <span class="avatar avatar--lg" aria-hidden="true">
              {{ initialsOf(member.player.name) }}
            </span>

            <div class="drawer__id">
              <h2 id="member-profile-title">{{ member.player.name }}</h2>
              <p class="drawer__sub">
                <span class="pill" [attr.data-type]="member.type">{{ member.type }}</span>
                <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
              </p>
            </div>

            <button type="button" class="modal__close" aria-label="Close" (click)="closeMember()">
              ×
            </button>
          </header>

          <dl class="profile">
            <div>
              <dt>Player ID</dt>
              <dd class="mono">{{ member.player.player_code ?? '—' }}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd class="cap">{{ member.player.category ?? '—' }}</dd>
            </div>
            <div>
              <dt>Gender</dt>
              <dd class="cap">{{ member.player.gender ?? '—' }}</dd>
            </div>
            <div>
              <dt>Date of birth</dt>
              <dd>{{ formatDate(member.player.date_of_birth) }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ member.player.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{{ member.player.phone ?? '—' }}</dd>
            </div>
            <div>
              <dt>Joined</dt>
              <dd>{{ formatDate(member.joined_at) }}</dd>
            </div>
            <div>
              <dt>Approved</dt>
              <dd>{{ formatDate(member.approved_at) }}</dd>
            </div>
          </dl>

          <div class="drawer__actions">
            <button type="button" class="btn" (click)="openEdit(member)">Edit member</button>
            <button type="button" class="btn btn--danger" (click)="removeMember(member)">
              Remove
            </button>
          </div>
        </aside>
      </div>
    }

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

            <div class="field-row">
              <label>
                <span>Email</span>
                <input type="email" formControlName="email" placeholder="player@example.com" />
                @if (memberForm.controls.email.touched && memberForm.controls.email.invalid) {
                  <em class="err">Enter a valid email address.</em>
                }
              </label>

              <label>
                <span>Phone</span>
                <input type="tel" formControlName="phone" placeholder="+2348012345678" />
              </label>
            </div>

            <div class="field-row">
              <label>
                <span>Gender</span>
                <select formControlName="gender">
                  <option value="">Not set</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>

              <label>
                <span>Date of birth</span>
                <input type="date" formControlName="date_of_birth" />
              </label>
            </div>

            <div class="field-row">
              <label>
                <span>Category</span>
                <select formControlName="category">
                  <option value="active">Active</option>
                  <option value="veteran">Veteran</option>
                  <option value="junior">Junior</option>
                </select>
              </label>

              <label>
                <span>Membership</span>
                <select formControlName="type">
                  <option value="primary">Primary club</option>
                  <option value="secondary">Secondary club</option>
                </select>
              </label>
            </div>

            <p class="hint">
              A player can hold one primary and one secondary club. Adding someone who
              already plays elsewhere reuses their existing player record.
            </p>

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

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeClubDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">Save changes</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (officialDialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeOfficialDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="official-dialog-title">
          <div class="modal__head">
            <h2 id="official-dialog-title">
              {{ editingOfficialId() ? 'Edit official' : 'Add official' }}
            </h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeOfficialDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="officialForm" (ngSubmit)="saveOfficial()">
            <label>
              <span>Full name</span>
              <input
                #officialNameInput
                type="text"
                formControlName="name"
                placeholder="e.g. Ngozi Eze"
              />
              @if (officialForm.controls.name.touched && officialForm.controls.name.invalid) {
                <em class="err">An official's name is required.</em>
              }
            </label>

            <label>
              <span>Role</span>
              <select formControlName="role">
                @for (role of roles; track role.value) {
                  <option [value]="role.value">{{ role.label }}</option>
                }
              </select>
              @if (editingChairman()) {
                <em class="hint">
                  A club keeps one chairman — add the new chairman first, then change this role.
                </em>
              }
            </label>

            <div class="field-row">
              <label>
                <span>Phone</span>
                <input type="tel" formControlName="phone" placeholder="+2348012345678" />
              </label>

              <label>
                <span>Address</span>
                <input type="text" formControlName="address" placeholder="Street, city" />
              </label>
            </div>

            <label class="upload">
              <span>ID document (PDF or image, max 5 MB)</span>
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                (change)="selectOfficialId($event)"
              />
              @if (officialIdError()) {
                <em class="err">{{ officialIdError() }}</em>
              } @else if (officialIdFile()) {
                <em class="hint">Attached: {{ officialIdFile()?.name }}</em>
              } @else if (hasExistingIdDocument()) {
                <em class="hint">An ID document is on file — pick a file only to replace it.</em>
              }
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeOfficialDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ editingOfficialId() ? 'Save changes' : 'Add official' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './club-dashboard.component.scss',
})
export class ClubDashboardComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly store = inject(Store);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly officialNameInput = viewChild<ElementRef<HTMLInputElement>>('officialNameInput');

  protected readonly roles = OFFICIAL_ROLES;

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly stats = signal<ClubStats | null>(null);
  protected readonly members = signal<ClubMemberResource[]>([]);
  protected readonly officials = signal<ClubOfficialResource[]>([]);
  protected readonly selectedMember = signal<ClubMemberResource | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly clubDialogOpen = signal(false);
  protected readonly officialDialogOpen = signal(false);
  protected readonly editingOfficialId = signal<number | null>(null);
  protected readonly officialIdFile = signal<File | null>(null);
  protected readonly officialIdError = signal('');
  protected readonly hasExistingIdDocument = signal(false);

  /**
   * Covers every field UpdateMemberRequest accepts — the club is the only
   * place a player's contact details are captured, so the roster edit is a
   * full profile edit rather than a rename.
   */
  protected readonly memberForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    email: new FormControl('', {nonNullable: true, validators: [Validators.email]}),
    phone: new FormControl('', {nonNullable: true, validators: [Validators.maxLength(20)]}),
    gender: new FormControl<Gender | ''>('', {nonNullable: true}),
    date_of_birth: new FormControl('', {nonNullable: true}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
    type: new FormControl<MembershipType>('primary', {nonNullable: true}),
  });

  protected readonly officialForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    role: new FormControl<OfficialRole>('secretary', {nonNullable: true}),
    phone: new FormControl('', {nonNullable: true, validators: [Validators.maxLength(20)]}),
    address: new FormControl('', {nonNullable: true, validators: [Validators.maxLength(500)]}),
  });

  protected readonly clubForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    address: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    chairman_name: new FormControl('', {nonNullable: true}),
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
          this.officials.set(club.officials ?? []);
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
  protected closeOnEscape(): void {
    this.closeDialog();
    this.closeClubDialog();
    this.closeOfficialDialog();
    this.closeMember();
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.resetMemberForm();
  }

  protected openAdd(): void {
    this.selectedMember.set(null);
    this.editingId.set(null);
    this.resetMemberForm();
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openEdit(member: ClubMemberResource): void {
    this.selectedMember.set(null);
    this.editingId.set(member.id);
    this.memberForm.reset({
      name: member.player.name,
      email: member.player.email ?? '',
      phone: member.player.phone ?? '',
      gender: member.player.gender ?? '',
      date_of_birth: member.player.date_of_birth ?? '',
      category: member.player.category ?? 'active',
      type: member.type,
    });
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openMember(member: ClubMemberResource): void {
    this.selectedMember.set(member);
  }

  protected closeMember(): void {
    this.selectedMember.set(null);
  }

  private resetMemberForm(): void {
    this.memberForm.reset({
      name: '',
      email: '',
      phone: '',
      gender: '',
      date_of_birth: '',
      category: 'active',
      type: 'primary',
    });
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

    const {name, email, phone, gender, date_of_birth, category, type} =
      this.memberForm.getRawValue();

    // Blank optional fields are sent as null so clearing a phone/email sticks.
    const dto: SaveClubMemberDto = {
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      gender: gender || null,
      date_of_birth: date_of_birth || null,
      category,
      type,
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
        this.selectedMember.set(null);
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

    const {name, address, chairman_name} = this.clubForm.getRawValue();
    this.saving.set(true);

    this.clubEndpoint
      .update(club.id, {name: name.trim(), address: address.trim(), chairman_name: chairman_name.trim()})
      .subscribe({
        next: (updated) => {
          this.club.set(updated);
          this.officials.set(updated.officials ?? this.officials());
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

  // --- Officials (excos) ------------------------------------------------

  protected roleLabel(role: OfficialRole): string {
    return OFFICIAL_ROLES.find((item) => item.value === role)?.label ?? role;
  }

  /** The chairman is fixed: one per club, and never removable. */
  protected editingChairman(): boolean {
    const editingId = this.editingOfficialId();

    return (
      editingId !== null &&
      this.officials().some((official) => official.id === editingId && official.role === 'chairman')
    );
  }

  protected openAddOfficial(): void {
    this.editingOfficialId.set(null);
    this.officialForm.controls.role.enable();
    this.officialForm.reset({name: '', role: 'secretary', phone: '', address: ''});
    this.officialIdFile.set(null);
    this.officialIdError.set('');
    this.hasExistingIdDocument.set(false);
    this.officialDialogOpen.set(true);
    this.focusOfficialName();
  }

  protected openEditOfficial(official: ClubOfficialResource): void {
    this.editingOfficialId.set(official.id);
    this.officialForm.reset({
      name: official.name,
      role: official.role,
      phone: official.phone ?? '',
      address: official.address ?? '',
    });

    // A chairman's role can't change until another chairman exists.
    if (official.role === 'chairman') {
      this.officialForm.controls.role.disable();
    } else {
      this.officialForm.controls.role.enable();
    }

    this.officialIdFile.set(null);
    this.officialIdError.set('');
    this.hasExistingIdDocument.set(official.has_id_document);
    this.officialDialogOpen.set(true);
    this.focusOfficialName();
  }

  protected closeOfficialDialog(): void {
    this.officialDialogOpen.set(false);
    this.editingOfficialId.set(null);
    this.officialForm.controls.role.enable();
    this.officialIdFile.set(null);
    this.officialIdError.set('');
  }

  protected selectOfficialId(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.officialIdError.set(
      file && file.size > OFFICIAL_ID_MAX_BYTES ? 'The ID document must be 5MB or smaller.' : '',
    );
    this.officialIdFile.set(file);
  }

  private focusOfficialName(): void {
    setTimeout(() => this.officialNameInput()?.nativeElement.focus());
  }

  protected saveOfficial(): void {
    const club = this.club();
    if (this.officialForm.invalid || !club) {
      this.officialForm.markAllAsTouched();

      return;
    }

    const {name, role, phone, address} = this.officialForm.getRawValue();

    const dto: SaveOfficialDto = {
      name: name.trim(),
      role,
      phone: phone.trim() || null,
      address: address.trim() || null,
      id_document: this.officialIdFile(),
    };
    const editingId = this.editingOfficialId();

    this.saving.set(true);

    const request = editingId
      ? this.clubEndpoint.updateOfficial(club.id, editingId, dto)
      : this.clubEndpoint.addOfficial(club.id, dto);

    request.subscribe({
      next: (official) => {
        this.officials.update((officials) =>
          editingId
            ? officials.map((item) => (item.id === official.id ? official : item))
            : [...officials, official],
        );

        // The chairman's name is mirrored onto the club record by the API.
        if (official.role === 'chairman') {
          this.club.update((current) =>
            current ? {...current, chairman_name: official.name} : current,
          );
        }

        this.saving.set(false);
        this.closeOfficialDialog();
        this.notify('success', editingId ? 'Official updated.' : 'Official added.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That official could not be saved.');
      },
    });
  }

  protected removeOfficial(official: ClubOfficialResource): void {
    const club = this.club();
    if (!club || official.role === 'chairman') {
      return;
    }

    this.clubEndpoint.removeOfficial(club.id, official.id).subscribe({
      next: () => {
        this.officials.update((officials) =>
          officials.filter((item) => item.id !== official.id),
        );
        this.notify('success', 'Official removed.');
      },
      error: (err) =>
        this.notify('error', err.error?.message ?? 'That official could not be removed.'),
    });
  }

  /** The ID document is private, so it is fetched as a data URL and saved. */
  protected downloadOfficialId(official: ClubOfficialResource): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.officialIdDocument(club.id, official.id).subscribe({
      next: (dataUrl) => {
        let extension = 'jpg';

        if (dataUrl.startsWith('data:application/pdf')) {
          extension = 'pdf';
        } else if (dataUrl.startsWith('data:image/png')) {
          extension = 'png';
        }

        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${official.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-id.${extension}`;
        link.click();
      },
      error: (err) =>
        this.notify('error', err.error?.message ?? 'That ID document could not be opened.'),
    });
  }

  /** DOB arrives as YYYY-MM-DD; timestamps arrive as full ISO strings. */
  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);

    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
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
