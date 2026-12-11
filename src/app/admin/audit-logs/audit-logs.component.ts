import {Component, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {AuditLogEndpoint} from '../../api/endpoints/audit-log.endpoint';
import {
  AUDIT_ACTIONS,
  AuditAction,
  AuditLogEntryResource,
  auditActionLabel,
} from '../../api/models/audit-log.model';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * M11 Audit Logs. Read-only on purpose: there is no edit or delete control
 * anywhere on this screen, which is the module's second DoD line.
 *
 * TODO(M11-backend): GET /admin/audit-logs with the same four filters and
 * page/per_page, written server-side by the observers named in
 * AuditLogEndpoint.
 */
@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [...TABLE_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Audit Logs</h1>
          <p class="lede">
            Every approval, payment confirmation, publish and result entry, in one append-only
            trail. Entries can be filtered but never edited or deleted.
          </p>
        </div>
        <div class="page__actions">
          <span class="count">{{ meta().total }} entries</span>
        </div>
      </header>

      <form class="toolbar" (submit)="$event.preventDefault(); apply()">
        <input
          type="search"
          aria-label="Filter by actor"
          placeholder="Actor name"
          [value]="actor()"
          (input)="actor.set($any($event.target).value)"
        />
        <select
          aria-label="Filter by action"
          [value]="action()"
          (change)="action.set($any($event.target).value)"
        >
          <option value="">All actions</option>
          @for (option of actions; track option.value) {
            <option [value]="option.value">{{ option.label }}</option>
          }
        </select>
        <label class="field">
          <span>From</span>
          <input type="date" aria-label="From" [value]="from()" (input)="from.set($any($event.target).value)" />
        </label>
        <label class="field">
          <span>To</span>
          <input type="date" aria-label="To" [value]="to()" (input)="to.set($any($event.target).value)" />
        </label>
        <button type="submit" class="btn btn--primary">Apply filters</button>
        <button type="button" class="btn" (click)="reset()">Reset</button>
      </form>

      @if (loading()) {
        <p class="muted">Loading the trail…</p>
      } @else if (loadError()) {
        <p class="muted" role="alert">{{ loadError() }} <button type="button" class="btn" (click)="retry()">Retry</button></p>
      } @else {
        <div class="table-wrap">
          <table class="logs">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Subject</th>
                <th scope="col">Reference</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of entries(); track entry.id) {
                <tr [attr.data-entry]="entry.id">
                  <td class="logs__when">{{ entry.created_at | date: 'd MMM y' }}<br /><span>{{ entry.created_at | date: 'HH:mm' }}</span></td>
                  <td>
                    <strong>{{ entry.actor_name }}</strong>
                    <span class="logs__role">{{ entry.actor_role }}</span>
                  </td>
                  <td>
                    <span class="pill" [attr.data-action]="entry.action">{{ auditActionLabel(entry.action) }}</span>
                  </td>
                  <td class="logs__subject">{{ entry.subject_label }}</td>
                  <td class="logs__ref" [attr.title]="metadataOf(entry)">
                    {{ entry.subject_type }}<span> #{{ entry.subject_id ?? '—' }}</span>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="logs__empty">No entry matches those filters.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <footer class="pager">
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <div class="pager__actions">
            <button type="button" class="btn" [disabled]="meta().current_page <= 1 || loading()" (click)="go(meta().current_page - 1)">
              Previous
            </button>
            <button
              type="button"
              class="btn"
              [disabled]="meta().current_page >= meta().last_page || loading()"
              (click)="go(meta().current_page + 1)"
            >
              Next
            </button>
          </div>
        </footer>
      }
    </section>
  `,
  styleUrl: './audit-logs.component.scss',
})
export class AuditLogsComponent implements OnInit {
  private readonly endpoint = inject(AuditLogEndpoint);
  private readonly store = inject(Store);

  protected readonly actions = AUDIT_ACTIONS;
  protected readonly actor = signal('');
  protected readonly action = signal<AuditAction | ''>('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly entries = signal<AuditLogEntryResource[]>([]);
  protected readonly meta = signal<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });
  protected readonly auditActionLabel = auditActionLabel;

  ngOnInit(): void {
    this.load();
  }

  protected apply(): void {
    this.page.set(1);
    this.load();
  }

  protected reset(): void {
    this.actor.set('');
    this.action.set('');
    this.from.set('');
    this.to.set('');
    this.page.set(1);
    this.load();
  }

  protected go(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected metadataOf(entry: AuditLogEntryResource): string {
    const pairs = Object.entries(entry.metadata).map(([key, value]) => `${key}: ${value ?? '—'}`);

    return pairs.length > 0 ? pairs.join(' · ') : 'No extra details';
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set('');

    this.endpoint
      .list({
        actor: this.actor(),
        action: this.action(),
        from: this.from(),
        to: this.to(),
        page: this.page(),
        per_page: 15,
      })
      .subscribe({
        next: ({data, meta}) => {
          this.entries.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(err.error?.message ?? 'The audit trail could not be loaded.');
          this.store.dispatch(
            NotificationActions.show({
              level: 'error',
              message: err.error?.message ?? 'The audit trail could not be loaded.',
            }),
          );
        },
      });
  }

  protected retry(): void { this.load(); }
}
