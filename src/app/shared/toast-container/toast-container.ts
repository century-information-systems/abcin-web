import {Component, OnDestroy, OnInit, inject} from '@angular/core';
import {Store} from '@ngrx/store';
import {Subscription} from 'rxjs';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectToasts} from '../../store/notification/notification.reducer';
import {AsyncPipe} from '@angular/common';

const AUTO_DISMISS_MS = 5000;

// Mounted once in app.html (not per-route) — this is the only place in
// the app that actually renders what AuthActions.authFailure and every
// other NotificationActions.show() dispatch produce. Without this,
// those actions silently updated the store and nothing appeared on
// screen.
//
// The template reads toasts$ via the `async` pipe rather than a manually
// subscribed field: a plain subscribe()-and-assign here caused an
// NG0100 ExpressionChangedAfterItHasBeenCheckedError whenever a toast
// was added from an async effect (e.g. a failed HTTP call), because the
// store's synchronous notification could land mid change-detection
// cycle. That error aborted the render, so the toast silently never
// appeared. The async pipe schedules its own change detection correctly
// and doesn't have this problem.
@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [AsyncPipe],
  templateUrl: './toast-container.html',
  styleUrl: './toast-container.scss',
})
export class ToastContainer implements OnInit, OnDestroy {
  private readonly store = inject(Store);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private subscription?: Subscription;

  protected readonly toasts$ = this.store.select(selectToasts);

  ngOnInit(): void {
    this.subscription = this.toasts$.subscribe((toasts) => {
      for (const toast of toasts) {
        if (!this.timers.has(toast.id)) {
          this.timers.set(
            toast.id,
            setTimeout(() => this.dismiss(toast.id), AUTO_DISMISS_MS),
          );
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.timers.forEach((timer) => clearTimeout(timer));
  }

  protected dismiss(id: string): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.store.dispatch(NotificationActions.dismiss({id}));
  }
}
