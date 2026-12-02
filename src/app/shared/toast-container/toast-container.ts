import {Component, OnDestroy, OnInit, inject} from '@angular/core';
import {Store} from '@ngrx/store';
import {Subscription} from 'rxjs';
import {NotificationActions} from '../../store/notification/notification.actions';
import {ToastNotification} from '../../store/notification/notification.model';
import {selectToasts} from '../../store/notification/notification.reducer';
import {CommonModule} from '@angular/common';

const AUTO_DISMISS_MS = 5000;

// Mounted once in app.html (not per-route) — this is the only place in
// the app that actually renders what AuthActions.authFailure and every
// other NotificationActions.show() dispatch produce. Without this,
// those actions silently updated the store and nothing appeared on
// screen.
@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toast-container.html',
  styleUrl: './toast-container.scss',
})
export class ToastContainer implements OnInit, OnDestroy {
  private readonly store = inject(Store);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private subscription?: Subscription;

  protected toasts: ToastNotification[] = [];

  ngOnInit(): void {
    this.subscription = this.store.select(selectToasts).subscribe((toasts) => {
      this.toasts = toasts;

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
