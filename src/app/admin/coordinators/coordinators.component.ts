import {Component, HostListener, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {CoordinatorEndpoint} from '../../api/endpoints/coordinator.endpoint';
import {ABCIN_ZONES, COORDINATOR_ROLES, CoordinatorResource} from '../../api/models/coordinator.model';
import {StateEndpoint} from '../../api/endpoints/state.endpoint';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS} from '../../shared/shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../../shared/validators/nigerian-phone.validator';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * M6 Coordinators & Zonal Reps — the Super Admin's directory of the people
 * representing ABCIN per zone and state, with add/edit/delete and a direct
 * message dialog. Data comes from CoordinatorEndpoint, which is still
 * fixture-backed; see the TODO there.
 */
@Component({
  selector: 'app-coordinators',
  standalone: true,
  imports: [...FORM_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Coordinators &amp; Zonal Reps"
        lede="The coordinators and zonal reps who represent ABCIN across the country. Keep their details current, or message one directly from here."
      >
        <span heroMeta class="count">{{ coordinators().length }} listed</span>
        <button heroActions type="button" class="btn btn--primary" (click)="openCreate()">
          Add coordinator
        </button>
      </app-portal-header>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search coordinators"
          placeholder="Search by name, email, state or role"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="load()"
        />
        <select aria-label="Filter by zone" [value]="zone()" (change)="onZoneChange($event)">
          <option value="">All zones</option>
          @for (option of zones; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>
        <button type="button" class="btn" (click)="resetFilters()">Reset</button>
      </div>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Coordinators could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      @if (loading()) {
        <p class="muted">Loading coordinators…</p>
      } @else if (coordinators().length) {
        <div class="cards">
          @for (coordinator of coordinators(); track coordinator.id) {
            <article class="coordinator">
              <div class="coordinator__top">
                <span class="avatar" aria-hidden="true">{{ initials(coordinator.name) }}</span>
                <div class="coordinator__id">
                  <h2>{{ coordinator.name }}</h2>
                  <span class="pill">{{ coordinator.role }}</span>
                </div>
              </div>

              <p class="coordinator__zone">
                {{ coordinator.zone }}
                <span aria-hidden="true">·</span>
                {{ coordinator.state }}
              </p>

              <dl class="contact">
                <div>
                  <dt>Email</dt>
                  <dd>
                    <a [href]="'mailto:' + coordinator.email">{{ coordinator.email }}</a>
                  </dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{{ coordinator.phone }}</dd>
                </div>
              </dl>

              @if (coordinator.bio) {
                <p class="bio">{{ coordinator.bio }}</p>
              }

              <div class="coordinator__actions">
                @if (coordinator.is_claimed) {
                  <span class="read-only">Login active</span>
                } @else {
                  <button
                    type="button"
                    class="ghost"
                    [disabled]="assigningId() === coordinator.id"
                    (click)="assignLogin(coordinator)"
                  >
                    {{ assigningId() === coordinator.id ? 'Granting…' : 'Grant login' }}
                  </button>
                }
                <button type="button" class="ghost" (click)="openContact(coordinator)">
                  Contact
                </button>
                <button type="button" class="ghost" (click)="openEdit(coordinator)">Edit</button>
                <button
                  type="button"
                  class="ghost ghost--danger"
                  (click)="askDelete(coordinator)"
                >
                  Delete
                </button>
              </div>
            </article>
          }
        </div>
      } @else {
        <section class="card empty-state">
          <p>No coordinators match this filter.</p>
        </section>
      }

      @if (formOpen()) {
        <div class="modal">
          <button
            type="button"
            class="modal__scrim"
            aria-label="Close dialog"
            (click)="closeForm()"
          ></button>

          <form class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="form-title" [formGroup]="form" (ngSubmit)="save()">
            <div class="modal__head">
              <div>
                <h2 id="form-title">
                  {{ editingId() === null ? 'Add coordinator' : 'Edit coordinator' }}
                </h2>
                <p class="muted">Zonal reps cover a whole zone; state coordinators cover one state.</p>
              </div>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeForm()">
                ×
              </button>
            </div>

            <div class="fields">
              <label class="field field--wide">
                <span>Full name</span>
                <input type="text" formControlName="name" autocomplete="off" />
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <em class="err">Enter the coordinator’s full name.</em>
                }
              </label>

              <label class="field">
                <span>Role</span>
                <select formControlName="role">
                  <option value="" disabled>Select role</option>
                  @for (option of roles; track option) {
                    <option [value]="option">{{ option }}</option>
                  }
                </select>
                @if (form.controls.role.touched && form.controls.role.invalid) {
                  <em class="err">Choose a role.</em>
                }
              </label>

              <label class="field">
                <span>Zone</span>
                <select formControlName="zone">
                  <option value="" disabled>Select zone</option>
                  @for (option of zones; track option) {
                    <option [value]="option">{{ option }}</option>
                  }
                </select>
                @if (form.controls.zone.touched && form.controls.zone.invalid) {
                  <em class="err">Choose a zone.</em>
                }
              </label>

              <label class="field">
                <span>State</span>
                <select formControlName="state">
                  <option value="" disabled>Select state</option>
                  @for (option of states(); track option) {
                    <option [value]="option">{{ option }}</option>
                  }
                </select>
                @if (form.controls.state.touched && form.controls.state.invalid) {
                  <em class="err">Choose a state.</em>
                }
              </label>

              <label class="field">
                <span>Email</span>
                <input type="email" formControlName="email" autocomplete="off" />
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <em class="err">Enter a valid email address.</em>
                }
              </label>

              <label class="field field--wide">
                <span>Phone</span>
                <input type="tel" inputmode="tel" maxlength="14" formControlName="phone" autocomplete="off" placeholder="0803 000 0000" />
                @if (form.controls.phone.touched && form.controls.phone.hasError('required')) {
                  <em class="err">Enter a phone number.</em>
                }
                @if (form.controls.phone.touched && form.controls.phone.hasError('phoneIncomplete')) {
                  <em class="err">That phone number looks incomplete.</em>
                }
                @if (form.controls.phone.touched && form.controls.phone.hasError('phoneTooLong')) {
                  <em class="err">That phone number has too many digits.</em>
                }
              </label>

              <label class="field field--wide">
                <span>Bio <em class="optional">(optional)</em></span>
                <textarea formControlName="bio" rows="3"></textarea>
              </label>
            </div>

            @if (formError()) {
              <p class="err" role="alert">{{ formError() }}</p>
            }

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeForm()">Cancel</button>
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ saving() ? 'Saving…' : 'Save coordinator' }}
              </button>
            </div>
          </form>
        </div>
      }

      @if (contactTarget(); as target) {
        <div class="modal">
          <button
            type="button"
            class="modal__scrim"
            aria-label="Close dialog"
            (click)="closeContact()"
          ></button>

          <form class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="contact-title" [formGroup]="contact" (ngSubmit)="sendMessage()">
            <div class="modal__head">
              <div>
                <h2 id="contact-title">Message {{ target.name }}</h2>
                <p class="muted">Sent to {{ target.email }}.</p>
              </div>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeContact()">
                ×
              </button>
            </div>

            <div class="fields">
              <label class="field field--wide">
                <span>Subject</span>
                <input type="text" formControlName="subject" autocomplete="off" />
                @if (contact.controls.subject.touched && contact.controls.subject.invalid) {
                  <em class="err">Give the message a subject.</em>
                }
              </label>

              <label class="field field--wide">
                <span>Message</span>
                <textarea formControlName="body" rows="6"></textarea>
                @if (contact.controls.body.touched && contact.controls.body.invalid) {
                  <em class="err">Write the message body.</em>
                }
              </label>
            </div>

            @if (contactError()) {
              <p class="err" role="alert">{{ contactError() }}</p>
            }

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeContact()">Cancel</button>
              <button [class.is-loading]="sending()" type="submit" class="btn btn--primary" [disabled]="sending()">
                {{ sending() ? 'Sending…' : 'Send message' }}
              </button>
            </div>
          </form>
        </div>
      }

      @if (deleteTarget(); as target) {
        <div class="modal">
          <button
            type="button"
            class="modal__scrim"
            aria-label="Close dialog"
            (click)="closeDelete()"
          ></button>

          <div class="modal__panel modal__panel--narrow" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <div class="modal__head">
              <h2 id="delete-title">Remove {{ target.name }}?</h2>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeDelete()">
                ×
              </button>
            </div>

            <p class="muted">
              {{ target.role }} for {{ target.state }} will be removed from the directory. Past
              messages are not affected.
            </p>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeDelete()">Cancel</button>
              <button [class.is-loading]="deleting()"
                type="button"
                class="btn btn--danger"
                [disabled]="deleting()"
                (click)="confirmDelete()"
              >
                {{ deleting() ? 'Removing…' : 'Remove coordinator' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styleUrl: './coordinators.component.scss',
})
export class CoordinatorsComponent implements OnInit {
  private readonly endpoint = inject(CoordinatorEndpoint);
  private readonly stateEndpoint = inject(StateEndpoint);
  private readonly store = inject(Store);
  private readonly fb = inject(FormBuilder);

  protected readonly zones = ABCIN_ZONES;
  protected readonly roles = COORDINATOR_ROLES;

  // GET /public/states rather than a second hardcoded list — the local copy
  // spelled the FCT differently from App\Support\NigerianStates ("FCT -
  // Abuja" vs "Abuja Federal Capital Territory"), which the state allow-list
  // on Store/UpdateCoordinatorRequest now rejects.
  protected readonly states = signal<string[]>([]);

  protected readonly coordinators = signal<CoordinatorResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly zone = signal('');

  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    role: ['', Validators.required],
    zone: ['', Validators.required],
    state: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, nigerianPhone()]],
    bio: [''],
  });

  protected readonly contactTarget = signal<CoordinatorResource | null>(null);
  protected readonly sending = signal(false);
  protected readonly contactError = signal('');
  protected readonly contact = this.fb.nonNullable.group({
    subject: ['', [Validators.required, Validators.minLength(3)]],
    body: ['', [Validators.required, Validators.minLength(5)]],
  });

  protected readonly deleteTarget = signal<CoordinatorResource | null>(null);
  protected readonly deleting = signal(false);

  protected readonly assigningId = signal<number | null>(null);

  ngOnInit(): void {
    this.load();
    this.stateEndpoint.list().subscribe((states) => this.states.set(states));
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.load();
  }

  protected onZoneChange(event: Event): void {
    this.zone.set((event.target as HTMLSelectElement).value);
    this.load();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.zone.set('');
    this.load();
  }

  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';

    return (first + last).toUpperCase();
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.form.reset({name: '', role: '', zone: '', state: '', email: '', phone: '', bio: ''});
    this.formOpen.set(true);
  }

  protected openEdit(coordinator: CoordinatorResource): void {
    this.editingId.set(coordinator.id);
    this.formError.set('');
    this.form.reset({
      name: coordinator.name,
      role: coordinator.role,
      zone: coordinator.zone,
      state: coordinator.state,
      email: coordinator.email,
      phone: coordinator.phone,
      bio: coordinator.bio ?? '',
    });
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.formError.set('');
  }

  protected save(): void {
    this.formError.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const dto = {...this.form.getRawValue(), phone: normalizeNigerianPhone(this.form.getRawValue().phone.trim())};
    const id = this.editingId();
    this.saving.set(true);

    const request = id === null ? this.endpoint.create(dto) : this.endpoint.update(id, dto);

    request.subscribe({
      next: (coordinator) => {
        this.saving.set(false);
        this.closeForm();
        this.coordinators.update((list) =>
          id === null
            ? [coordinator, ...list]
            : list.map((item) => (item.id === coordinator.id ? coordinator : item)),
        );
        this.notify('success', id === null ? `${coordinator.name} added.` : `${coordinator.name} updated.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err.error?.message ?? 'That coordinator could not be saved.');
      },
    });
  }

  protected openContact(coordinator: CoordinatorResource): void {
    this.contact.reset({subject: '', body: ''});
    this.contactError.set('');
    this.contactTarget.set(coordinator);
  }

  protected closeContact(): void {
    this.contactTarget.set(null);
    this.contactError.set('');
  }

  protected sendMessage(): void {
    const target = this.contactTarget();
    this.contactError.set('');

    if (!target) {
      return;
    }

    if (this.contact.invalid) {
      this.contact.markAllAsTouched();
      return;
    }

    this.sending.set(true);

    this.endpoint.sendMessage(target.id, this.contact.getRawValue()).subscribe({
      next: () => {
        this.sending.set(false);
        this.closeContact();
        this.notify('success', `Message queued to ${target.name}.`);
      },
      error: (err) => {
        this.sending.set(false);
        this.contactError.set(err.error?.message ?? 'That message could not be sent.');
      },
    });
  }

  protected assignLogin(coordinator: CoordinatorResource): void {
    this.assigningId.set(coordinator.id);

    this.endpoint.assignLogin(coordinator.id).subscribe({
      next: ({temporary_password}) => {
        this.assigningId.set(null);
        this.load();

        const message = temporary_password
          ? `Login granted. Temporary password: ${temporary_password} (share this with ${coordinator.name} directly — it won't be shown again).`
          : `Login granted. ${coordinator.name} can sign in with their phone number as their password.`;
        this.notify('success', message);
      },
      error: (err) => {
        this.assigningId.set(null);
        this.notify('error', err.error?.message ?? 'That login could not be granted.');
      },
    });
  }

  protected askDelete(coordinator: CoordinatorResource): void {
    this.deleteTarget.set(coordinator);
  }

  protected closeDelete(): void {
    this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();

    if (!target) {
      return;
    }

    this.deleting.set(true);

    this.endpoint.remove(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDelete();
        this.coordinators.update((list) => list.filter((item) => item.id !== target.id));
        this.notify('success', `${target.name} removed.`);
      },
      error: (err) => {
        this.deleting.set(false);
        this.notify('error', err.error?.message ?? 'That coordinator could not be removed.');
      },
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.formOpen()) {
      this.closeForm();
    } else if (this.contactTarget()) {
      this.closeContact();
    } else if (this.deleteTarget()) {
      this.closeDelete();
    }
  }

  // Not private: the search field's Enter key binding calls it from the template.
  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.endpoint.list({search: this.search(), zone: this.zone()}).subscribe({
      next: (coordinators) => {
        this.coordinators.set(coordinators);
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
