import {Component, DestroyRef, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {
  ClubMemberResource,
  ClubResource,
  Gender,
  MemberCategory,
  MemberStatus,
  MembershipType,
  SaveClubMemberDto,
} from '../../api/models/club.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {downloadCsv} from '../../shared/download-csv';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {imageUploadError} from '../../shared/validators/image-upload';
import {nigerianPhone, normalizeNigerianPhone} from '../../shared/validators/nigerian-phone.validator';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectUser} from '../../store/auth/auth.reducer';

/**
 * M3 club members. The roster the dashboard only summarises, on a page of its
 * own: search and filter the whole list, open a player's profile, and add,
 * edit or remove them. GET /clubs/{club}/members returns the full list, so
 * filtering happens here rather than on the API.
 */
@Component({
  selector: 'app-club-members',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, PortalHeaderComponent],
  template: `
    <main class="page">
      @if (loadError()) {
        <section class="card card--error" role="alert">
          <h2>The roster could not load</h2>
          <p>{{ loadError() }}</p>
        </section>
      }

      <app-portal-header
        [logoUrl]="club()?.logo_url"
        [eyebrow]="club()?.name ?? 'Your club'"
        title="Members"
        [count]="members().length"
        lede="Every player on the roster, with the contact details ABCIN holds for them. Open a player to see their profile or correct their record."
        [details]="summary()"
      >
        <button heroActions type="button" class="btn" (click)="downloadSampleRoster()">Download sample</button>
        <label heroActions class="btn" [class.is-disabled]="!club() || importing()">
          {{ importing() ? 'Importing…' : 'Import roster' }}
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            hidden
            [disabled]="!club() || importing()"
            (change)="importRoster($event)"
          />
        </label>
        <button heroActions type="button" class="btn btn--primary" [disabled]="!club()" (click)="openAdd()">
          Add member
        </button>
      </app-portal-header>

      <section class="card">
        <div class="toolbar">
          <label class="search">
            <span>Search</span>
            <input
              #searchInput
              type="search"
              [value]="searchTerm()"
              placeholder="Name, player ID or email"
              (input)="onSearch($event)"
            />
          </label>

          <label class="filter">
            <span>Category</span>
            <select [value]="categoryFilter()" (change)="onCategory($event)">
              <option value="">All categories</option>
              <option value="active">Active</option>
              <option value="veteran">Veteran</option>
            </select>
          </label>

          <label class="filter">
            <span>Status</span>
            <select [value]="statusFilter()" (change)="onStatus($event)">
              <option value="">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>

          <label class="filter">
            <span>Membership</span>
            <select [value]="typeFilter()" (change)="onType($event)">
              <option value="">Primary &amp; secondary</option>
              <option value="primary">Primary club</option>
              <option value="secondary">Secondary club</option>
            </select>
          </label>

          @if (hasFilters()) {
            <button type="button" class="ghost clear" (click)="clearFilters()">Clear filters</button>
          }
        </div>

        <p class="result" role="status" aria-live="polite">{{ resultLabel() }}</p>

        <div class="table-wrap">
          <table class="members">
            <thead>
              <tr>
                <th>Player</th>
                <th>Player ID</th>
                <th>Category</th>
                <th>Membership</th>
                <th>Status</th>
                <th>Joined</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (member of visible(); track member.id) {
                <tr>
                  <td>
                    <button type="button" class="member" (click)="openMember(member)">
                      <span class="avatar" aria-hidden="true">
                        @if (member.player.photo_url) {
                          <img [src]="member.player.photo_url" alt="" />
                        } @else {
                          {{ initialsOf(member.player.name) }}
                        }
                      </span>
                      <span class="who">
                        {{ member.player.name }}
                        @if (member.player.email) {
                          <em class="who__mail">{{ member.player.email }}</em>
                        }
                      </span>
                    </button>
                  </td>
                  <td class="mono">{{ member.player.player_code ?? '—' }}</td>
                  <td class="cap">{{ member.player.category ?? '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-type]="member.type">{{ member.type }}</span>
                  </td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td class="nowrap">{{ formatDate(member.joined_at) }}</td>
                  <td class="right">
                    <button type="button" class="ghost" (click)="openMember(member)">View</button>
                    <button type="button" class="ghost" (click)="openEdit(member)">Edit</button>
                    <button type="button" class="ghost ghost--danger" (click)="removeMember(member)">
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr class="row--empty">
                  <td colspan="7" class="empty">
                    @if (loading()) {
                      Loading members…
                    } @else if (hasFilters()) {
                      No player matches these filters.
                      <button type="button" class="link" (click)="clearFilters()">Clear them</button>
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
    </main>

    @if (selectedMember(); as member) {
      <div class="drawer">
        <button
          type="button"
          class="drawer__scrim"
          aria-label="Close profile"
          (click)="closeMember()"
        ></button>

        <aside class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="profile-title">
          <header class="drawer__head">
            <span class="avatar avatar--lg" aria-hidden="true">
              @if (member.player.photo_url) {
                <img [src]="member.player.photo_url" alt="" />
              } @else {
                {{ initialsOf(member.player.name) }}
              }
            </span>

            <div class="drawer__id">
              <h2 id="profile-title">{{ member.player.name }}</h2>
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
            <div class="member-photo">
              <label class="avatar-upload">
                <span class="avatar-upload__label">Passport photo (optional)</span>
                <span class="avatar-upload__circle">
                  @if (photoPreviewUrl()) {
                    <img class="avatar-upload__img" [src]="photoPreviewUrl()" alt="Passport photo preview" />
                  } @else {
                    <span class="avatar-upload__placeholder" aria-hidden="true">
                      {{ initialsOf(memberForm.controls.name.value || 'New member') }}
                    </span>
                  }
                  <span class="avatar-upload__edit" aria-hidden="true">
                    <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4" /></svg>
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

              <div class="member-photo__copy">
                <strong>{{ photoFile()?.name || (photoPreviewUrl() ? 'Current passport photo' : 'No photo on file') }}</strong>
                <small>JPG, PNG or WebP up to 2MB. Shown on the roster and squad sheets.</small>
                @if (photoFile()) {
                  <button type="button" class="link" (click)="clearPhoto()">Undo new photo</button>
                }
                @if (photoError()) {
                  <em class="err" role="alert">{{ photoError() }}</em>
                }
              </div>
            </div>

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
                <input type="tel" inputmode="tel" maxlength="14" formControlName="phone" placeholder="0803 000 0000" />
                @if (memberForm.controls.phone.touched && memberForm.controls.phone.hasError('phoneIncomplete')) {
                  <em class="err">That phone number looks incomplete.</em>
                }
                @if (memberForm.controls.phone.touched && memberForm.controls.phone.hasError('phoneTooLong')) {
                  <em class="err">That phone number has too many digits.</em>
                }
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
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ editingId() ? 'Save changes' : 'Add member' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './club-members.component.scss',
})
export class ClubMembersComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly store = inject(Store);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly destroyRef = inject(DestroyRef);

  /**
   * The passport in the dialog: a File the club just picked, plus whatever is
   * already on the player's record (photo_url) as the starting preview. A blob
   * URL is revoked on replacement and on destroy; the API URL never is.
   */
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoPreviewUrl = signal<string | null>(null);
  protected readonly photoError = signal('');
  private photoObjectUrl: string | null = null;
  private savedPhotoUrl: string | null = null;

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly members = signal<ClubMemberResource[]>([]);
  protected readonly selectedMember = signal<ClubMemberResource | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly importing = signal(false);
  protected readonly editingId = signal<number | null>(null);

  /** Filters are plain signals: the whole roster is already in memory. */
  protected readonly searchTerm = signal('');
  protected readonly categoryFilter = signal<MemberCategory | ''>('');
  protected readonly statusFilter = signal<MemberStatus | ''>('');
  protected readonly typeFilter = signal<MembershipType | ''>('');

  protected readonly hasFilters = computed(
    () =>
      this.searchTerm().trim() !== '' ||
      this.categoryFilter() !== '' ||
      this.statusFilter() !== '' ||
      this.typeFilter() !== '',
  );

  protected readonly visible = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const category = this.categoryFilter();
    const status = this.statusFilter();
    const type = this.typeFilter();

    return this.members().filter((member) => {
      if (category && member.player.category !== category) {
        return false;
      }

      if (status && member.status !== status) {
        return false;
      }

      if (type && member.type !== type) {
        return false;
      }

      if (!term) {
        return true;
      }

      return [
        member.player.name,
        member.player.player_code,
        member.player.email,
        member.player.phone,
      ].some((value) => value?.toLowerCase().includes(term));
    });
  });

  /** The tiles above the table: who is on the roster and how they belong. */
  protected readonly summary = computed(() => {
    const members = this.members();
    const tally = (matches: (member: ClubMemberResource) => boolean) =>
      members.filter(matches).length;

    return [
      {label: 'Total', value: members.length},
      {label: 'Approved', value: tally((member) => member.status === 'approved')},
      {label: 'Pending', value: tally((member) => member.status === 'pending')},
      {label: 'Primary', value: tally((member) => member.type === 'primary')},
      {label: 'Secondary', value: tally((member) => member.type === 'secondary')},
    ];
  });

  protected readonly resultLabel = computed(() => {
    if (this.loading()) {
      return 'Loading the roster…';
    }

    const total = this.members().length;
    const shown = this.visible().length;

    if (shown === total) {
      return `${total} ${total === 1 ? 'player' : 'players'}`;
    }

    return `${shown} of ${total} players`;
  });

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
    email: new FormControl('', {nonNullable: true, validators: [Validators.email, Validators.maxLength(255)]}),
    // nigerianPhone() mirrors App\Rules\NigerianPhone, which the API applies
    // to this field — without it a malformed number only surfaced as a 422
    // after submitting the whole form, photo upload and all.
    phone: new FormControl('', {nonNullable: true, validators: [nigerianPhone()]}),
    gender: new FormControl<Gender | ''>('', {nonNullable: true}),
    date_of_birth: new FormControl('', {nonNullable: true}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
    type: new FormControl<MembershipType>('primary', {nonNullable: true}),
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.revokePreview());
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
            members: this.clubEndpoint.members(clubId),
          }),
        ),
      )
      .subscribe({
        next: ({club, members}) => {
          this.club.set(club);
          this.members.set(members);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(err.error?.message ?? 'Check your connection and reload the page.');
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

        return this.authEndpoint.me().pipe(map(({user: account}) => account.club?.id ?? null));
      }),
      switchMap((clubId) =>
        clubId
          ? of(clubId)
          : throwError(() => ({error: {message: 'No club is linked to this account yet.'}})),
      ),
    );
  }

  // --- Filters ----------------------------------------------------------

  protected onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected onCategory(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value as MemberCategory | '');
  }

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as MemberStatus | '');
  }

  protected onType(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value as MembershipType | '');
  }

  protected clearFilters(): void {
    this.searchTerm.set('');
    this.categoryFilter.set('');
    this.statusFilter.set('');
    this.typeFilter.set('');
  }

  // --- Add / edit / remove ----------------------------------------------

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.closeDialog();
    this.closeMember();
  }

  protected openAdd(): void {
    this.selectedMember.set(null);
    this.editingId.set(null);
    this.resetMemberForm();
    this.resetPhoto(null);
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
    this.resetPhoto(member.player.photo_url);
    this.dialogOpen.set(true);
    this.focusName();
  }

  /** Picks (or replaces) the member's passport photo; keeps the old one on file. */
  protected selectPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.photoError.set(imageUploadError(file, 'passport photo'));
    this.revokePreview();

    const accepted = this.photoError() === '';
    this.photoFile.set(accepted ? file : null);
    this.photoObjectUrl = accepted && file ? URL.createObjectURL(file) : null;
    this.photoPreviewUrl.set(this.photoObjectUrl ?? this.savedPhotoUrl);

    // Let the same file be picked again after a failed attempt.
    if (!accepted) {
      input.value = '';
    }
  }

  /** Drops a newly picked photo, falling back to the one already on record. */
  protected clearPhoto(): void {
    this.resetPhoto(this.savedPhotoUrl);
  }

  private resetPhoto(existing: string | null): void {
    this.revokePreview();
    this.savedPhotoUrl = existing;
    this.photoFile.set(null);
    this.photoError.set('');
    this.photoPreviewUrl.set(existing);
  }

  private revokePreview(): void {
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
  }

  protected openMember(member: ClubMemberResource): void {
    this.selectedMember.set(member);
  }

  protected closeMember(): void {
    this.selectedMember.set(null);
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.resetMemberForm();
    this.resetPhoto(null);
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
      // Sent in the same +234 form the API stores, so the roster and the
      // member's own login identifier always match.
      phone: phone.trim() ? normalizeNigerianPhone(phone.trim()) : null,
      gender: gender || null,
      date_of_birth: date_of_birth || null,
      category,
      type,
      photo: this.photoFile(),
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
        this.notify('success', editingId ? 'Member updated.' : 'Member added.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That member could not be saved.');
      },
    });
  }

  /** A club's own import ignores the sheet's club columns — the sample only needs name/phone/category. */
  protected downloadSampleRoster(): void {
    downloadCsv('roster-sample.csv', ['name', 'phone', 'category'], [
      ['Ada Lovelace', '08011112222', 'active'],
      ['Chidi Okafor', '08033334444', 'veteran'],
    ]);
  }

  protected importRoster(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const club = this.club();
    input.value = '';

    if (!file || !club) {
      return;
    }

    this.importing.set(true);

    this.clubEndpoint.importMembers(club.id, file).subscribe({
      next: (report) => {
        this.importing.set(false);
        this.clubEndpoint.members(club.id).subscribe((members) => this.members.set(members));

        const skipped = report.skipped.length ? `, ${report.skipped.length} skipped` : '';
        this.notify(
          'success',
          `Import complete: ${report.created} added, ${report.matched} matched${skipped}.`,
        );
      },
      error: (err) => {
        this.importing.set(false);
        this.notify('error', err.error?.message ?? 'That file could not be imported.');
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
        this.notify('success', 'Member removed.');
      },
      error: (err) => this.notify('error', err.error?.message ?? 'That member could not be removed.'),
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

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
