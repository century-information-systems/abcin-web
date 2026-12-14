import {Component, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {TransferWindowEndpoint} from '../../api/endpoints/transfer-window.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {TransferWindowResource} from '../../api/models/transfer-window.model';
import {DATETIME_LONG} from '../date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../portal-header/portal-header.component';
import {FORM_IMPORTS, FORMAT_IMPORTS} from '../shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * Super Admin only — opens/closes the windows during which a player may
 * change clubs (TransferWindowPolicy::manage). A player's first club is
 * never gated by this; only changing or adding to an existing primary club
 * is (see EnforcesMembershipRules on abcin-api).
 */
@Component({
  selector: 'app-transfer-windows-management',
  standalone: true,
  imports: [...FORM_IMPORTS, ...FORMAT_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Transfer Windows"
        lede="Outside an open window, a player's first club join is always allowed — only changing or adding to an existing primary club is blocked."
        [details]="headerDetails()"
      >
        <span heroMeta class="count">{{ meta().total }} window{{ meta().total === 1 ? '' : 's' }}</span>
        <button heroActions type="button" class="btn btn--primary" (click)="openCreate()">New window</button>
      </app-portal-header>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Transfer windows could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          <table class="windows">
            <thead>
              <tr>
                <th>Name</th>
                <th>Opens</th>
                <th>Closes</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (window of windows(); track window.id) {
                <tr>
                  <td>{{ window.name }}</td>
                  <td class="mono">{{ window.opens_at | date: DATETIME_LONG }}</td>
                  <td class="mono">{{ window.closes_at | date: DATETIME_LONG }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="window.is_open ? 'active' : 'pending'">
                      {{ window.is_open ? 'Open' : 'Closed' }}
                    </span>
                  </td>
                  <td class="right">
                    <button type="button" class="ghost ghost--danger" [disabled]="actingId() === window.id" (click)="remove(window)">
                      Delete
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">
                    @if (loading()) {
                      Loading transfer windows…
                    } @else {
                      No transfer windows yet.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <footer class="pager">
          <button type="button" class="btn btn--sm" [disabled]="loading() || meta().current_page <= 1" (click)="goToPage(meta().current_page - 1)">
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <button type="button" class="btn btn--sm" [disabled]="loading() || meta().current_page >= meta().last_page" (click)="goToPage(meta().current_page + 1)">
            Next
          </button>
        </footer>
      </section>
    </section>

    @if (dialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeCreate()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="window-dialog-title">
          <div class="modal__head">
            <h2 id="window-dialog-title">New transfer window</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeCreate()">×</button>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()">
            <label>
              <span>Name</span>
              <input type="text" formControlName="name" placeholder="e.g. 2027 mid-season" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <em class="err">A name is required.</em>
              }
            </label>

            <label>
              <span>Opens</span>
              <input type="datetime-local" formControlName="opens_at" />
              @if (form.controls.opens_at.touched && form.controls.opens_at.invalid) {
                <em class="err">An opening date/time is required.</em>
              }
            </label>

            <label>
              <span>Closes</span>
              <input type="datetime-local" formControlName="closes_at" />
              @if (form.controls.closes_at.touched && form.controls.closes_at.invalid) {
                <em class="err">A closing date/time is required.</em>
              }
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeCreate()">Cancel</button>
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">Create window</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './transfer-windows-management.component.scss',
})
export class TransferWindowsManagementComponent implements OnInit {
  private readonly transferWindowEndpoint = inject(TransferWindowEndpoint);
  private readonly store = inject(Store);

  protected readonly DATETIME_LONG = DATETIME_LONG;
  protected readonly windows = signal<TransferWindowResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    opens_at: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    closes_at: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });

  private page = 1;

  protected headerDetails(): PortalHeaderDetail[] {
    const meta = this.meta();
    const open = this.windows().filter((window) => window.is_open).length;
    return [
      {label: 'Open now', value: this.loading() ? '…' : open},
      {label: 'Total windows', value: meta.total},
      {label: 'Page', value: `${meta.current_page} of ${meta.last_page}`},
      {label: 'Access', value: 'Super Admin'},
    ];
  }

  ngOnInit(): void {
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected openCreate(): void {
    this.form.reset({name: '', opens_at: '', closes_at: ''});
    this.dialogOpen.set(true);
  }

  protected closeCreate(): void {
    this.dialogOpen.set(false);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {name, opens_at, closes_at} = this.form.getRawValue();
    this.saving.set(true);

    this.transferWindowEndpoint
      .create({name: name.trim(), opens_at: new Date(opens_at).toISOString(), closes_at: new Date(closes_at).toISOString()})
      .subscribe({
        next: (window) => {
          this.windows.update((windows) => [window, ...windows]);
          this.saving.set(false);
          this.closeCreate();
          this.notify('success', 'Transfer window created.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notify('error', err.error?.message ?? 'That transfer window could not be created.');
        },
      });
  }

  protected remove(window: TransferWindowResource): void {
    this.actingId.set(window.id);

    this.transferWindowEndpoint.delete(window.id).subscribe({
      next: () => {
        this.windows.update((windows) => windows.filter((item) => item.id !== window.id));
        this.actingId.set(null);
        this.notify('success', 'Transfer window deleted.');
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That transfer window could not be deleted.');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.transferWindowEndpoint.list(this.page).subscribe({
      next: ({data, meta}) => {
        this.windows.set(data);
        this.meta.set(meta);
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
