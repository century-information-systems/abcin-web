import {Component, HostListener, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  CreateTournamentDto,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_FORMATS,
  TOURNAMENT_STATUSES,
  TournamentFormat,
  TournamentResource,
  TournamentStatus,
  formatDateRange,
  formatLabel,
} from '../../api/models/tournament.model';
import {formatNaira} from '../../api/models/payment.model';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * M10a "Tournaments" — the Content Manager's event list plus the create/edit
 * form. Drafts are only visible here; publishing is what puts an event on the
 * public /tournaments page. The ₦ prize field is converted to kobo before it
 * leaves the component, matching the payments rule.
 */
@Component({
  selector: 'app-cm-tournaments',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Content manager"
        title="Tournaments"
        lede="Create the event, set its categories, then publish it. A draft never reaches the public calendar."
      >
        <span heroMeta class="count">{{ tournaments().length }} event{{ tournaments().length === 1 ? '' : 's' }}</span>
        <button heroActions type="button" class="btn btn--primary" data-action="new-tournament" (click)="openCreate()">
          New tournament
        </button>
      </app-portal-header>

      @if (loading()) {
        <p class="muted">Loading the events…</p>
      } @else {
        <div class="table-wrap">
          <table class="events">
            <thead>
              <tr>
                <th scope="col">Tournament</th>
                <th scope="col">Dates</th>
                <th scope="col">Format</th>
                <th scope="col">Categories</th>
                <th scope="col">Prize pool</th>
                <th scope="col">Status</th>
                <th scope="col"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (event of tournaments(); track event.id) {
                <tr [attr.data-tournament]="event.id">
                  <td>
                    <strong class="name">{{ event.name }}</strong>
                    <small class="venue">{{ event.location }}</small>
                  </td>
                  <td class="dates">{{ formatDateRange(event.start_date, event.end_date) }}</td>
                  <td>{{ formatLabel(event.format) }}</td>
                  <td class="cats">{{ event.categories.join(', ') }}</td>
                  <td class="prize">{{ formatNaira(event.prize_pool) }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="event.status">{{ event.status }}</span>
                  </td>
                  <td class="row__actions">
                    <button type="button" class="ghost" (click)="openEdit(event)">Edit</button>
                    @if (event.status === 'draft') {
                      <button type="button" class="ghost" (click)="publish(event)">Publish</button>
                    }
                    <a class="ghost" [routerLink]="['/content-manager/tournaments', event.id, 'chart']">
                      Chart
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="muted">No tournaments yet — create the first one.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (modalOpen()) {
        <div class="modal" role="dialog" aria-modal="true" [attr.aria-label]="editing() ? 'Edit tournament' : 'New tournament'">
          <div class="modal__panel">
            <header class="modal__head">
              <h2>{{ editing() ? 'Edit tournament' : 'New tournament' }}</h2>
              <button type="button" class="icon" aria-label="Close" (click)="close()">✕</button>
            </header>

            <form [formGroup]="form" (ngSubmit)="submit()">
              <label class="field">
                <span>Name</span>
                <input type="text" formControlName="name" placeholder="ABCIN National Open 2027" />
              </label>

              <label class="field">
                <span>Venue</span>
                <input type="text" formControlName="location" placeholder="Abuja · National Stadium" />
              </label>

              <div class="grid">
                <label class="field">
                  <span>Starts</span>
                  <input type="date" formControlName="start_date" />
                </label>
                <label class="field">
                  <span>Ends</span>
                  <input type="date" formControlName="end_date" />
                </label>
                <label class="field">
                  <span>Registration closes</span>
                  <input type="date" formControlName="registration_deadline" />
                </label>
                <label class="field">
                  <span>Prize pool (₦)</span>
                  <input type="number" min="0" step="1000" formControlName="prize" />
                </label>
                <label class="field">
                  <span>Format</span>
                  <select formControlName="format">
                    @for (option of formats; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                </label>
                <label class="field">
                  <span>Status</span>
                  <select formControlName="status">
                    @for (option of statuses; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                </label>
              </div>

              <fieldset class="cats-pick">
                <legend>Categories</legend>
                @for (category of allCategories; track category) {
                  <label class="check">
                    <input
                      type="checkbox"
                      [checked]="categories().includes(category)"
                      (change)="toggleCategory(category)"
                    />
                    <span>{{ category }}</span>
                  </label>
                }
              </fieldset>

              <footer class="modal__foot">
                <button type="button" class="ghost" (click)="close()">Cancel</button>
                <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">
                  {{ saving() ? 'Saving…' : editing() ? 'Save changes' : 'Create tournament' }}
                </button>
              </footer>
            </form>
          </div>
        </div>
      }
    </section>
  `,
  styleUrl: './tournaments.component.scss',
})
export class TournamentsComponent implements OnInit {
  private readonly endpoint = inject(TournamentEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly tournaments = signal<TournamentResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly modalOpen = signal(false);
  protected readonly editing = signal<TournamentResource | null>(null);
  protected readonly categories = signal<string[]>([]);

  protected readonly formats = TOURNAMENT_FORMATS;
  protected readonly statuses = TOURNAMENT_STATUSES;
  protected readonly allCategories = TOURNAMENT_CATEGORIES;

  protected readonly formatDateRange = formatDateRange;
  protected readonly formatLabel = formatLabel;
  protected readonly formatNaira = formatNaira;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    location: ['', [Validators.required, Validators.minLength(3)]],
    start_date: ['', Validators.required],
    end_date: ['', Validators.required],
    registration_deadline: ['', Validators.required],
    prize: [150_000, [Validators.required, Validators.min(0)]],
    format: ['single_elim' as TournamentFormat, Validators.required],
    status: ['draft' as TournamentStatus, Validators.required],
  });

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.modalOpen()) {
      this.close();
    }
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.endpoint.adminList().subscribe(({data}) => {
      this.tournaments.set(data);
      this.loading.set(false);
    });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.categories.set(["Men's Singles"]);
    this.form.reset({
      name: '',
      location: '',
      start_date: '',
      end_date: '',
      registration_deadline: '',
      prize: 150_000,
      format: 'single_elim',
      status: 'draft',
    });
    this.modalOpen.set(true);
  }

  protected openEdit(event: TournamentResource): void {
    this.editing.set(event);
    this.categories.set([...event.categories]);
    this.form.reset({
      name: event.name,
      location: event.location,
      start_date: event.start_date,
      end_date: event.end_date,
      registration_deadline: event.registration_deadline,
      prize: event.prize_pool / 100,
      format: event.format,
      status: event.status,
    });
    this.modalOpen.set(true);
  }

  protected close(): void {
    this.modalOpen.set(false);
    this.editing.set(null);
  }

  protected toggleCategory(category: string): void {
    this.categories.update((current) =>
      current.includes(category) ? current.filter((entry) => entry !== category) : [...current, category],
    );
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.categories().length === 0) {
      this.notify('error', 'Pick at least one category for the tournament.');
      return;
    }

    const raw = this.form.getRawValue();
    const dto: CreateTournamentDto = {
      name: raw.name,
      location: raw.location,
      start_date: raw.start_date,
      end_date: raw.end_date,
      registration_deadline: raw.registration_deadline,
      prize_pool: Math.round(raw.prize * 100),
      format: raw.format,
      status: raw.status,
      categories: [...this.categories()],
    };

    this.saving.set(true);

    const editing = this.editing();
    const request = editing ? this.endpoint.update(editing.id, dto) : this.endpoint.create(dto);

    request.subscribe({
      next: ({data}) => {
        this.saving.set(false);
        this.close();
        this.load();
        this.notify('success', `${data.name} ${editing ? 'updated' : 'created'}.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That tournament could not be saved.');
      },
    });
  }

  protected publish(event: TournamentResource): void {
    this.endpoint.publish(event.id).subscribe({
      next: ({data}) => {
        this.load();
        this.notify('success', `${data.name} is live on the public calendar.`);
      },
      error: (err) => this.notify('error', err.error?.message ?? 'That tournament could not be published.'),
    });
  }

  private notify(level: 'success' | 'error', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
