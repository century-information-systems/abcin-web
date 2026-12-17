import {Component, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {
  ClubOfficialResource,
  ClubResource,
  ADDABLE_OFFICIAL_ROLES,
  OfficialRole,
  SaveOfficialDto,
} from '../../api/models/club.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectUser} from '../../store/auth/auth.reducer';

/** Mirrors UploadRules::DOCUMENT_MAX_KB on the API (office ID documents). */
const OFFICIAL_ID_MAX_BYTES = 5 * 1024 * 1024;

/** Mirrors UploadRules::IMAGE_MAX_KB on the API (official photo). */
const OFFICIAL_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const OFFICIAL_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * M3 club officials (excos). The leadership team the dashboard only lists:
 * a page of its own where each official can be added, edited or removed and
 * their private ID document pulled down. The API keeps exactly one chairman
 * per club, so that role is locked here rather than failing on save.
 */
@Component({
  selector: 'app-club-officials',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, PortalHeaderComponent],
  template: `
    <main class="page">
      @if (loadError()) {
        <section class="card card--error" role="alert">
          <h2>The officials could not load</h2>
          <p>{{ loadError() }}</p>
        </section>
      }

      <app-portal-header
        [logoUrl]="club()?.logo_url"
        [eyebrow]="club()?.name ?? 'Your club'"
        title="Officials"
        [count]="officials().length"
        lede="The executive committee — chairman, secretary, treasurer and the rest of the club's officers, with the identity documents ABCIN holds for them."
        [details]="summary()"
      >
        <button
          heroActions
          type="button"
          class="btn btn--primary"
          [disabled]="!club()"
          (click)="openAdd()"
        >
          Add official
        </button>
      </app-portal-header>

      <section class="card">
        <div class="toolbar">
          <label class="search">
            <span>Search</span>
            <input
              type="search"
              [value]="searchTerm()"
              placeholder="Name, phone or address"
              (input)="onSearch($event)"
            />
          </label>

          <label class="filter">
            <span>Role</span>
            <select [value]="roleFilter()" (change)="onRole($event)">
              <option value="">All roles</option>
              @for (role of roles; track role.value) {
                <option [value]="role.value">{{ role.label }}</option>
              }
            </select>
          </label>

          @if (hasFilters()) {
            <button type="button" class="ghost clear" (click)="clearFilters()">Clear filters</button>
          }
        </div>

        <p class="result" role="status" aria-live="polite">{{ resultLabel() }}</p>

        <ul class="officials">
          @for (official of visible(); track official.id) {
            <li class="official">
              @if (official.photo_url) {
                <img class="avatar avatar--photo" [src]="official.photo_url" [alt]="official.name" />
              } @else {
                <span class="avatar" aria-hidden="true">{{ initialsOf(official.name) }}</span>
              }

              <div class="official__body">
                <p class="official__name">{{ official.name }}</p>
                <p class="official__meta">
                  <span class="pill" [attr.data-role]="official.role">
                    {{ roleLabel(official.role) }}
                  </span>
                  @if (official.phone) {
                    <span class="official__phone">{{ official.phone }}</span>
                  }
                  @if (official.has_id_document) {
                    <span class="official__file">ID on file</span>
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
                <button type="button" class="ghost" (click)="openEdit(official)">Edit</button>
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
              } @else if (hasFilters()) {
                No official matches these filters.
                <button type="button" class="link" (click)="clearFilters()">Clear them</button>
              } @else {
                No officials on record yet — add the committee one by one.
              }
            </li>
          }
        </ul>
      </section>
    </main>

    @if (dialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="official-dialog-title">
          <div class="modal__head">
            <h2 id="official-dialog-title">
              {{ editingId() ? 'Edit official' : 'Add official' }}
            </h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="officialForm" (ngSubmit)="save()">
            <label>
              <span>Full name</span>
              <input
                #nameInput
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

            <div class="photo-field">
              <span class="photo-field__label">Photo (optional — JPG, PNG or WebP, max 2 MB)</span>
              <div class="photo-field__row">
                <span class="photo-preview" aria-hidden="true">
                  @if (photoPreview()) {
                    <img [src]="photoPreview()!" alt="" />
                  } @else {
                    {{ photoInitials() }}
                  }
                </span>
                <div class="photo-field__controls">
                  <label class="upload">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      (change)="selectPhoto($event)"
                    />
                  </label>
                  @if (photoFile()) {
                    <button type="button" class="ghost" (click)="clearPhoto()">Remove photo</button>
                  }
                </div>
              </div>
              @if (photoError()) {
                <em class="err">{{ photoError() }}</em>
              } @else {
                <em class="hint">Optional — shown on the club’s public profile when published.</em>
              }
            </div>

            <label class="upload">
              <span>ID document (PDF or image, max 5 MB)</span>
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                (change)="selectIdDocument($event)"
              />
              @if (idError()) {
                <em class="err">{{ idError() }}</em>
              } @else if (idFile()) {
                <em class="hint">Attached: {{ idFile()?.name }}</em>
              } @else if (hasExistingIdDocument()) {
                <em class="hint">An ID document is on file — pick a file only to replace it.</em>
              }
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeDialog()">Cancel</button>
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ editingId() ? 'Save changes' : 'Add official' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './club-officials.component.scss',
})
export class ClubOfficialsComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly store = inject(Store);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly roles = ADDABLE_OFFICIAL_ROLES;

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly officials = signal<ClubOfficialResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly idFile = signal<File | null>(null);
  protected readonly idError = signal('');
  protected readonly hasExistingIdDocument = signal(false);
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoError = signal('');
  protected readonly photoPreview = signal<string | null>(null);
  private readonly photoName = signal('');
  private photoObjectUrl: string | null = null;

  /** Filters are plain signals: a club has a handful of officials. */
  protected readonly searchTerm = signal('');
  protected readonly roleFilter = signal<OfficialRole | ''>('');

  protected readonly hasFilters = computed(
    () => this.searchTerm().trim() !== '' || this.roleFilter() !== '',
  );

  protected readonly visible = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const role = this.roleFilter();

    return this.officials().filter((official) => {
      if (role && official.role !== role) {
        return false;
      }

      if (!term) {
        return true;
      }

      return [official.name, official.phone, official.address].some((value) =>
        value?.toLowerCase().includes(term),
      );
    });
  });

  /** Total first, then a chip for every role the club actually uses. */
  protected readonly summary = computed(() => {
    const officials = this.officials();
    const chips = [{label: 'Total', value: officials.length}];

    for (const role of ADDABLE_OFFICIAL_ROLES) {
      const filled = officials.filter((official) => official.role === role.value).length;

      if (filled > 0) {
        chips.push({label: role.label, value: filled});
      }
    }

    return chips;
  });

  protected readonly resultLabel = computed(() => {
    if (this.loading()) {
      return 'Loading the committee…';
    }

    const total = this.officials().length;
    const shown = this.visible().length;

    if (shown === total) {
      return `${total} ${total === 1 ? 'official' : 'officials'}`;
    }

    return `${shown} of ${total} officials`;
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

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected readonly photoInitials = computed(() => this.initialsOf(this.photoName()) || '?');

  protected roleLabel(role: OfficialRole): string {
    return ADDABLE_OFFICIAL_ROLES.find((item) => item.value === role)?.label ?? role;
  }

  /** The chairman is fixed: one per club, and never removable. */
  protected editingChairman(): boolean {
    const editingId = this.editingId();

    return (
      editingId !== null &&
      this.officials().some(
        (official) => official.id === editingId && official.role === 'chairman',
      )
    );
  }

  ngOnInit(): void {
    this.loading.set(true);

    this.clubId$()
      .pipe(
        switchMap((clubId) =>
          forkJoin({
            club: this.clubEndpoint.details(clubId),
            officials: this.clubEndpoint.officials(clubId),
          }),
        ),
      )
      .subscribe({
        next: ({club, officials}) => {
          this.club.set(club);
          this.officials.set(officials);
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

  protected onRole(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value as OfficialRole | '');
  }

  protected clearFilters(): void {
    this.searchTerm.set('');
    this.roleFilter.set('');
  }

  // --- Add / edit / remove ----------------------------------------------

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.closeDialog();
  }

  protected openAdd(): void {
    this.editingId.set(null);
    this.officialForm.controls.role.enable();
    this.officialForm.reset({name: '', role: 'secretary', phone: '', address: ''});
    this.idFile.set(null);
    this.idError.set('');
    this.hasExistingIdDocument.set(false);
    this.photoName.set('');
    this.resetPhoto();
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openEdit(official: ClubOfficialResource): void {
    this.editingId.set(official.id);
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

    this.idFile.set(null);
    this.idError.set('');
    this.hasExistingIdDocument.set(official.has_id_document);
    this.photoName.set(official.name);
    this.resetPhoto();
    this.photoPreview.set(official.photo_url);
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.officialForm.controls.role.enable();
    this.idFile.set(null);
    this.idError.set('');
    this.resetPhoto();
  }

  private focusName(): void {
    setTimeout(() => this.nameInput()?.nativeElement.focus());
  }

  protected selectIdDocument(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.idError.set(
      file && file.size > OFFICIAL_ID_MAX_BYTES ? 'The ID document must be 5MB or smaller.' : '',
    );
    this.idFile.set(file);
  }

  protected selectPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      return;
    }

    if (!OFFICIAL_PHOTO_TYPES.includes(file.type)) {
      this.photoError.set('The photo must be a JPG, PNG or WebP image.');
      this.photoFile.set(null);
      input.value = '';

      return;
    }

    if (file.size > OFFICIAL_PHOTO_MAX_BYTES) {
      this.photoError.set('The photo must be 2MB or smaller.');
      this.photoFile.set(null);
      input.value = '';

      return;
    }

    this.photoError.set('');
    this.photoFile.set(file);
    this.releasePhotoObjectUrl();
    this.photoObjectUrl = URL.createObjectURL(file);
    this.photoPreview.set(this.photoObjectUrl);
  }

  protected clearPhoto(): void {
    const existing = this.editingId()
      ? (this.officials().find((official) => official.id === this.editingId())?.photo_url ?? null)
      : null;
    this.resetPhoto();
    this.photoPreview.set(existing);
  }

  private resetPhoto(): void {
    this.releasePhotoObjectUrl();
    this.photoFile.set(null);
    this.photoError.set('');
    this.photoPreview.set(null);
  }

  private releasePhotoObjectUrl(): void {
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
  }

  protected save(): void {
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
      photo: this.photoFile(),
      id_document: this.idFile(),
    };
    const editingId = this.editingId();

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
        this.closeDialog();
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
        this.officials.update((officials) => officials.filter((item) => item.id !== official.id));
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

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
