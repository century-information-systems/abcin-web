import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Store} from '@ngrx/store';
import {Subscription, interval} from 'rxjs';
import {NotificationEndpoint} from '../../api/endpoints/notification.endpoint';
import {
  AUDIENCE_FOR_ROLE,
  NotificationAudience,
  NotificationResource,
  timeAgo,
} from '../../api/models/notification.model';
import {selectRole} from '../../store/auth/auth.reducer';
import {NAV_IMPORTS} from '../shared-imports';

/**
 * M12 the bell, reused by the Admin, Content Manager and Club portals. The
 * audience comes from the signed-in role, so one component serves every
 * layout.
 *
 * Polling only: the real API can push over a socket later, but the plan
 * accepts a 30s poll as the MVP fallback. `endpoint.changes` short-circuits it
 * whenever this tab is the one that just wrote something.
 */
@Component({
  selector: 'app-notifications-bell',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <div class="bell" data-notifications-bell>
      <button
        #bellButton
        type="button"
        class="bell__button"
        data-action="open-notifications"
        aria-label="Notifications"
        [attr.aria-expanded]="open()"
        (click)="toggle()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 3a6 6 0 0 0-6 6v4l-2 4h16l-2-4V9a6 6 0 0 0-6-6Z" />
          <path d="M9.5 19a2.5 2.5 0 0 0 5 0" />
        </svg>
        @if (unread() > 0) {
          <span class="bell__badge" data-badge>{{ unread() > 9 ? '9+' : unread() }}</span>
        }
      </button>

      @if (open()) {
        <section
          class="bell__panel"
          role="dialog"
          aria-label="Notifications"
          [style.top.px]="panelPosition()?.top"
          [style.left.px]="panelPosition()?.left"
        >
          <header class="bell__head">
            <h2>Notifications</h2>
            <button
              type="button"
              class="bell__all"
              data-action="mark-all-read"
              [disabled]="unread() === 0 || busy()"
              (click)="markAllRead()"
            >
              Mark all read
            </button>
          </header>

          @if (loading()) {
            <p class="bell__empty">Loading…</p>
          } @else if (rows().length === 0) {
            <p class="bell__empty">Nothing here yet — events from the portals will appear here.</p>
          } @else {
            <ul class="bell__list">
              @for (row of rows(); track row.id) {
                <li
                  class="bell__row"
                  [class.is-unread]="row.read_at === null"
                  [attr.data-notification]="row.id"
                >
                  <a
                    class="bell__link"
                    [routerLink]="row.href ?? null"
                    (click)="read(row)"
                  >
                    <strong>{{ row.title }}</strong>
                    <span>{{ row.body }}</span>
                    <em>{{ timeAgo(row.created_at) }}</em>
                  </a>
                  @if (row.read_at === null) {
                    <button
                      type="button"
                      class="bell__read"
                      data-action="mark-read"
                      (click)="read(row)"
                    >
                      Mark read
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </section>
      }
    </div>
  `,
  styleUrl: './notifications-bell.component.scss',
})
export class NotificationsBellComponent implements OnInit {
  private readonly endpoint = inject(NotificationEndpoint);
  private readonly store = inject(Store);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly bellButton = viewChild<ElementRef<HTMLButtonElement>>('bellButton');
  private poll?: Subscription;

  private readonly role = this.store.selectSignal(selectRole);

  protected readonly open = signal(false);
  // The panel is `position: fixed` and placed from the trigger button's own
  // viewport rect rather than CSS-anchored to the host — the bell sits inside
  // a sidebar with `overflow: auto` in two of its three portals, which would
  // otherwise clip an absolutely-positioned dropdown that escapes its bounds.
  protected readonly panelPosition = signal<{top: number; left: number} | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly rows = signal<NotificationResource[]>([]);
  protected readonly unread = signal(0);
  protected readonly timeAgo = timeAgo;

  private readonly audience = computed<NotificationAudience | null>(() => {
    const role = this.role();

    return role ? AUDIENCE_FOR_ROLE[role] : null;
  });

  ngOnInit(): void {
    if (!this.audience()) {
      this.loading.set(false);
      return;
    }

    this.refresh();

    this.endpoint.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh());

    // The plan's MVP delivery: a light poll, so another user's action shows up
    // without a reload.
    this.poll = interval(30_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refresh());
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    this.open.set(false);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected toggle(): void {
    this.open.update((value) => !value);

    if (this.open()) {
      this.positionPanel();
      this.refresh();
    }
  }

  /**
   * Right-aligns the panel under the button, clamped to stay on-screen.
   * Flips above the button when there isn't 420px (the panel's max-height)
   * of room below — the bell sits near the bottom of the club/player
   * sidebar, where that would otherwise run past the window edge.
   */
  private positionPanel(): void {
    const button = this.bellButton()?.nativeElement;
    if (!button) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const panelWidth = Math.min(340, window.innerWidth - 32);
    const panelMaxHeight = 420;
    const left = Math.max(8, Math.min(rect.right - panelWidth, window.innerWidth - panelWidth - 8));

    const roomBelow = window.innerHeight - rect.bottom - 10;
    const top =
      roomBelow < panelMaxHeight && rect.top > roomBelow
        ? Math.max(8, rect.top - Math.min(panelMaxHeight, rect.top - 8) - 10)
        : rect.bottom + 10;

    this.panelPosition.set({top, left});
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  protected onViewportChange(): void {
    if (this.open()) {
      this.open.set(false);
    }
  }

  protected read(row: NotificationResource): void {
    if (row.read_at !== null) {
      return;
    }

    this.busy.set(true);

    this.endpoint.markRead(row.id).subscribe(() => {
      this.busy.set(false);
      this.refresh();
    });
  }

  protected markAllRead(): void {
    const audience = this.audience();

    if (!audience) {
      return;
    }

    this.busy.set(true);

    this.endpoint.markAllRead(audience).subscribe(() => {
      this.busy.set(false);
      this.refresh();
    });
  }

  private refresh(): void {
    const audience = this.audience();

    if (!audience) {
      return;
    }

    this.endpoint.feed(audience).subscribe(({data, meta}) => {
      this.rows.set(data);
      this.unread.set(meta.unread);
      this.loading.set(false);
    });
  }
}
