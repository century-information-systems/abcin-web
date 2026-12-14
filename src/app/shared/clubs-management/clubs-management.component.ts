import {Component, HostListener, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, take} from 'rxjs';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {StateEndpoint} from '../../api/endpoints/state.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {ClubResource, ClubStatus, ClubSummary, ListClubsParams} from '../../api/models/club.model';
import {DATE_LONG} from '../date-formats';
import {FORM_IMPORTS, FORMAT_IMPORTS} from '../shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../validators/nigerian-phone.validator';
import {RosterImportComponent} from '../roster-import/roster-import.component';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole} from '../../store/auth/auth.reducer';

/** Mirrors App\Http\Requests\Concerns\UploadRules on the API. */
const LOGO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * M3 Clubs Management — the Super Admin / Secretary queue behind GET /clubs.
 * Secretaries can read every club; only the Super Admin sees the
 * approve/suspend controls, matching ClubPolicy::changeStatus.
 */
@Component({
  selector: 'app-clubs-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS, ...FORM_IMPORTS, RosterImportComponent],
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
        <div class="card__head-actions">
          <button [class.is-loading]="exporting()" type="button" class="btn" [disabled]="exporting()" (click)="exportCsv()">
            {{ exporting() ? 'Exporting…' : 'Export CSV' }}
          </button>
          @if (canRegisterOnBehalf()) {
            <app-roster-import (imported)="load()" />
          }
          <span class="count">{{ meta().total }} clubs</span>
        </div>
      </header>

      <p class="sr-only" role="status">
        {{ loading() ? 'Loading clubs…' : meta().total + ' clubs loaded.' }}
      </p>

      <div class="stats">
        @if (summaryLoading()) {
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <article class="stat stat--skeleton" aria-hidden="true">
              <span class="skeleton skeleton--label"></span>
              <span class="skeleton skeleton--value"></span>
            </article>
          }
        } @else {
          <article class="stat">
            <span class="stat__label">Total clubs</span>
            <strong>{{ summary().total }}</strong>
          </article>
          <article class="stat">
            <span class="stat__label">Active</span>
            <strong>{{ summary().active }}</strong>
          </article>
          <article class="stat">
            <span class="stat__label">Pending</span>
            <strong>{{ summary().pending }}</strong>
          </article>
          <article class="stat">
            <span class="stat__label">Suspended</span>
            <strong>{{ summary().suspended }}</strong>
          </article>
          <article class="stat">
            <span class="stat__label">Missing state</span>
            <strong>{{ summary().missing_state }}</strong>
          </article>
        }
      </div>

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
        <select aria-label="Filter by state" [value]="stateFilter()" (change)="onStateChange($event)">
          <option value="">All states</option>
          @for (state of states(); track state) {
            <option [value]="state">{{ state }}</option>
          }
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
              @if (loading()) {
                @for (i of [1, 2, 3, 4, 5]; track i) {
                  <tr class="row--skeleton" aria-hidden="true">
                    <td><span class="skeleton skeleton--title"></span></td>
                    <td><span class="skeleton skeleton--text"></span></td>
                    <td><span class="skeleton skeleton--text" style="width: 2em"></span></td>
                    <td><span class="skeleton skeleton--text"></span></td>
                    <td><span class="skeleton skeleton--pill"></span></td>
                    <td class="right"><span class="skeleton skeleton--text" style="width: 4em"></span></td>
                  </tr>
                }
              } @else {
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
                    @if (!club.is_claimed && canRegisterOnBehalf()) {
                      <button type="button" class="ghost" (click)="openRegister(club)">Register</button>
                    }
                    @if (canChangeStatus()) {
                      @if (club.status === 'active') {
                        <button
                          type="button"
                          class="ghost ghost--danger"
                          [class.is-loading]="actingId() === club.id"
                          [disabled]="actingId() === club.id"
                          (click)="suspend(club)"
                        >
                          Suspend
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="ghost"
                          [class.is-loading]="actingId() === club.id"
                          [disabled]="actingId() === club.id"
                          (click)="approve(club)"
                        >
                          {{ club.status === 'suspended' ? 'Reinstate' : 'Approve' }}
                        </button>
                      }
                      <button
                        type="button"
                        class="ghost ghost--danger"
                        [disabled]="actingId() === club.id"
                        (click)="askDelete(club)"
                      >
                        Delete
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty">No clubs match this filter.</td>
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
                <button [class.is-loading]="cacLoading()" type="button" class="btn btn--sm" [disabled]="cacLoading()" (click)="openCac(club)">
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

      @if (registerDialogOpen()) {
        @if (registerTarget(); as club) {
          <div class="modal">
            <button
              type="button"
              class="modal__scrim"
              aria-label="Close dialog"
              (click)="closeRegister()"
            ></button>

            <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="register-dialog-title">
              <div class="modal__head">
                <h2 id="register-dialog-title">Register {{ club.name }}</h2>
                <button type="button" class="modal__close" aria-label="Close" (click)="closeRegister()">×</button>
              </div>

              <p class="muted">
                The chairman's phone number below becomes {{ club.name }}'s login — their password
                starts out as that same number, and they'll be asked to set a real one the first time
                they sign in.
              </p>

              <form [formGroup]="registerForm" (ngSubmit)="submitRegister()">
                <label>
                  <span>Club email (optional)</span>
                  <input type="email" formControlName="email" placeholder="club@example.com" />
                  @if (registerForm.controls.email.touched && registerForm.controls.email.invalid) {
                    <em class="err">That doesn't look like a valid email address.</em>
                  }
                </label>

                <label>
                  <span>Club address</span>
                  <input type="text" formControlName="club_address" placeholder="Street, city, state" />
                  @if (registerForm.controls.club_address.touched && registerForm.controls.club_address.invalid) {
                    <em class="err">A club address is required.</em>
                  }
                </label>

                <label>
                  <span>State (optional)</span>
                  <select formControlName="club_state">
                    <option value="">Select state</option>
                    @for (state of states(); track state) {
                      <option [value]="state">{{ state }}</option>
                    }
                  </select>
                </label>

                <label>
                  <span>Chairman name</span>
                  <input type="text" formControlName="chairman_name" placeholder="Full name" />
                  @if (registerForm.controls.chairman_name.touched && registerForm.controls.chairman_name.invalid) {
                    <em class="err">A chairman name is required.</em>
                  }
                </label>

                <label>
                  <span>Chairman phone</span>
                  <input
                    type="tel"
                    inputmode="tel"
                    maxlength="14"
                    formControlName="chairman_phone"
                    placeholder="0803 000 0000"
                  />
                  @if (registerForm.controls.chairman_phone.touched && registerForm.controls.chairman_phone.hasError('required')) {
                    <em class="err">A phone number is required — it becomes the club's login.</em>
                  }
                  @if (registerForm.controls.chairman_phone.touched && registerForm.controls.chairman_phone.hasError('phoneIncomplete')) {
                    <em class="err">That phone number looks incomplete.</em>
                  }
                </label>

                <label class="avatar-upload">
                  <span class="avatar-upload__label">Club logo</span>
                  <span class="avatar-upload__circle">
                    @if (registerLogoPreviewUrl()) {
                      <img class="avatar-upload__img" [src]="registerLogoPreviewUrl()" alt="Club logo" />
                    } @else {
                      <span class="avatar-upload__placeholder" aria-hidden="true">+</span>
                    }
                    <span class="avatar-upload__edit" aria-hidden="true">
                      <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                    </span>
                    <input
                      class="avatar-upload__input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      aria-label="Upload a club logo"
                      (change)="selectRegisterLogo($event)"
                    />
                  </span>
                  @if (registerLogoError()) {
                    <em class="err">{{ registerLogoError() }}</em>
                  }
                  @if (!registerLogoFile() && registerLogoTouched()) {
                    <em class="err">A club logo is required.</em>
                  }
                </label>

                @if (registerError()) {
                  <em class="err" role="alert">{{ registerError() }}</em>
                }

                <div class="modal__actions">
                  <button type="button" class="btn" (click)="closeRegister()">Cancel</button>
                  <button [class.is-loading]="registerSaving()" type="submit" class="btn btn--primary" [disabled]="registerSaving()">
                    {{ registerSaving() ? 'Registering…' : 'Register club' }}
                  </button>
                </div>
              </form>
            </div>
          </div>
        }
      }
      @if (deleteTarget(); as club) {
        <div class="modal">
          <button
            type="button"
            class="modal__scrim"
            aria-label="Close dialog"
            (click)="closeDelete()"
          ></button>

          <div class="modal__panel" role="alertdialog" aria-modal="true" aria-labelledby="delete-club-title">
            <div class="modal__head">
              <h2 id="delete-club-title">Delete {{ club.name }}?</h2>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeDelete()">×</button>
            </div>

            <p class="muted">
              This permanently removes {{ club.name }} ({{ club.club_code }}), its officials, roster memberships,
              payment records, uploaded files and its login account. This cannot be undone.
            </p>

            <div class="modal__actions">
              <button type="button" class="btn" [disabled]="deleteBusy()" (click)="closeDelete()">Cancel</button>
              <button [class.is-loading]="deleteBusy()" type="button" class="btn btn--danger" [disabled]="deleteBusy()" (click)="confirmDelete(club)">
                {{ deleteBusy() ? 'Deleting…' : 'Delete club' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styleUrl: './clubs-management.component.scss',
})
export class ClubsManagementComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly stateEndpoint = inject(StateEndpoint);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly clubs = signal<ClubResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly status = signal<ClubStatus | ''>('');
  protected readonly stateFilter = signal('');
  protected readonly isExisting = signal<'' | 'true' | 'false'>('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly canChangeStatus = signal(false);
  protected readonly summary = signal<ClubSummary>({total: 0, active: 0, pending: 0, suspended: 0, missing_state: 0});
  protected readonly summaryLoading = signal(true);
  protected readonly exporting = signal(false);

  // Super Admin deletion — asks for confirmation before the irreversible delete.
  protected readonly deleteTarget = signal<ClubResource | null>(null);
  protected readonly deleteBusy = signal(false);

  // Read-only detail dialog (Super Admin and Secretary both get it).
  protected readonly detail = signal<ClubResource | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');
  protected readonly cacUrl = signal('');
  protected readonly cacLoading = signal(false);
  protected readonly cacError = signal('');

  // Registering an imported club on its behalf — both Super Admin and
  // Secretary can do this (ClubPolicy::registerOnBehalf).
  protected readonly canRegisterOnBehalf = signal(false);
  protected readonly registerDialogOpen = signal(false);
  protected readonly registerTarget = signal<ClubResource | null>(null);
  protected readonly registerSaving = signal(false);
  protected readonly registerError = signal('');
  protected readonly registerLogoFile = signal<File | null>(null);
  protected readonly registerLogoPreviewUrl = signal<string | null>(null);
  protected readonly registerLogoError = signal('');
  protected readonly registerLogoTouched = signal(false);
  protected readonly states = signal<string[]>([]);

  protected readonly registerForm = new FormGroup({
    email: new FormControl('', {nonNullable: true, validators: [Validators.email]}),
    club_address: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    club_state: new FormControl('', {nonNullable: true}),
    chairman_name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    // Doubles as the club's login — password starts out as this same number.
    chairman_phone: new FormControl('', {nonNullable: true, validators: [Validators.required, nigerianPhone()]}),
  });

  private page = 1;

  ngOnInit(): void {
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => {
        this.canChangeStatus.set(role === 'super_admin');
        this.canRegisterOnBehalf.set(role === 'super_admin' || role === 'secretary');
      });

    this.load();
    this.stateEndpoint.list().subscribe((states) => this.states.set(states));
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

  protected onStateChange(event: Event): void {
    this.stateFilter.set((event.target as HTMLSelectElement).value);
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

  protected askDelete(club: ClubResource): void {
    this.deleteTarget.set(club);
  }

  protected closeDelete(): void {
    if (this.deleteBusy()) {
      return;
    }

    this.deleteTarget.set(null);
  }

  protected confirmDelete(club: ClubResource): void {
    this.deleteBusy.set(true);

    this.clubEndpoint.delete(club.id).subscribe({
      next: () => {
        this.deleteBusy.set(false);
        this.deleteTarget.set(null);

        if (this.detail()?.id === club.id) {
          this.closeDetail();
        }

        this.clubs.update((clubs) => clubs.filter((item) => item.id !== club.id));
        this.notify('success', `${club.name} deleted.`);
        this.load();
      },
      error: (err) => {
        this.deleteBusy.set(false);
        this.notify('error', err.error?.message ?? 'That club could not be deleted.');
      },
    });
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

  protected openRegister(club: ClubResource): void {
    this.registerTarget.set(club);
    this.registerError.set('');
    this.registerForm.reset({
      email: '',
      club_address: '',
      club_state: '',
      chairman_name: '',
      chairman_phone: '',
    });
    this.registerLogoFile.set(null);
    this.registerLogoPreviewUrl.set(null);
    this.registerLogoError.set('');
    this.registerLogoTouched.set(false);
    this.registerDialogOpen.set(true);
  }

  protected closeRegister(): void {
    this.registerDialogOpen.set(false);
    this.registerTarget.set(null);
  }

  protected selectRegisterLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.registerLogoTouched.set(true);

    const previousUrl = this.registerLogoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    if (file && !LOGO_MIME_TYPES.includes(file.type)) {
      this.registerLogoError.set('The logo must be a JPG, PNG or WebP image.');
      this.registerLogoFile.set(null);
      this.registerLogoPreviewUrl.set(null);

      return;
    }

    this.registerLogoError.set('');
    this.registerLogoFile.set(file);
    this.registerLogoPreviewUrl.set(file ? URL.createObjectURL(file) : null);
  }

  protected submitRegister(): void {
    const target = this.registerTarget();

    if (this.registerForm.invalid || !target) {
      this.registerForm.markAllAsTouched();

      return;
    }

    if (!this.registerLogoFile()) {
      this.registerLogoTouched.set(true);

      return;
    }

    const {email, club_address, club_state, chairman_name, chairman_phone} = this.registerForm.getRawValue();

    this.registerSaving.set(true);
    this.registerError.set('');

    this.clubEndpoint
      .registerExisting(target.id, {
        email: email.trim() || undefined,
        club_address: club_address.trim(),
        club_state: club_state.trim() || undefined,
        chairman_name: chairman_name.trim(),
        chairman_phone: normalizeNigerianPhone(chairman_phone.trim()),
        logo: this.registerLogoFile()!,
      })
      .subscribe({
        next: (updated) => {
          this.clubs.update((clubs) => clubs.map((item) => (item.id === updated.id ? {...item, ...updated} : item)));
          this.registerSaving.set(false);
          this.closeRegister();
          this.notify('success', `${updated.name} registered.`);
        },
        error: (err) => {
          this.registerSaving.set(false);
          this.registerError.set(err.error?.message ?? 'That club could not be registered.');
        },
      });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.deleteTarget()) {
      this.closeDelete();
    } else if (this.detailOpen()) {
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

  private currentFilters(): ListClubsParams {
    return {
      search: this.search().trim(),
      status: this.status(),
      state: this.stateFilter(),
      is_existing: this.isExisting() === '' ? '' : this.isExisting() === 'true',
    };
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.clubEndpoint
      .list({...this.currentFilters(), page: this.page})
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

    this.loadSummary();
  }

  private loadSummary(): void {
    this.summaryLoading.set(true);

    this.clubEndpoint.summary(this.currentFilters()).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.summaryLoading.set(false);
      },
      error: () => this.summaryLoading.set(false),
    });
  }

  protected exportCsv(): void {
    this.exporting.set(true);

    this.clubEndpoint.export(this.currentFilters()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `clubs-${new Date().toISOString().slice(0, 10)}.csv`;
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
