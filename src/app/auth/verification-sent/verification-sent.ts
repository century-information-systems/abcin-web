import {Component, OnDestroy, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';
import {AuthShellComponent} from '../auth-shell/auth-shell';

const RESEND_COOLDOWN_SECONDS = 45;

/**
 * Landing screen after a club registers. The API emails a six-digit code, so
 * the screen sends people to their inbox and offers a resend; the code itself
 * is entered on /auth/otp-verify, which is one link away.
 */
@Component({
  selector: 'app-verification-sent',
  standalone: true,
  imports: [...NAV_IMPORTS, AuthShellComponent],
  templateUrl: './verification-sent.html',
  styleUrl: './verification-sent.scss',
})
export class VerificationSent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly authEndpoint = inject(AuthEndpoint);

  protected readonly userId = signal<number | null>(null);
  protected readonly email = signal('');
  protected readonly secondsLeft = signal(RESEND_COOLDOWN_SECONDS);
  // Local dev only — see AuthService::devOtpCodeFor on the API. Carried
  // into the "enter it now" link's queryParams so otp-verify can prefill it.
  protected readonly devOtp = signal<string | null>(null);

  private intervalId?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const userId = Number(params.get('userId'));
    this.userId.set(Number.isFinite(userId) && userId > 0 ? userId : null);
    this.email.set(params.get('email') ?? '');
    this.devOtp.set(params.get('devOtp'));
    this.startCountdown();
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  protected resend(): void {
    const userId = this.userId();
    if (!userId || this.secondsLeft() > 0) {
      return;
    }

    this.authEndpoint.resendOtp(userId).subscribe({
      next: ({devOtp}) => {
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: 'A new code has been sent.'}),
        );
        this.secondsLeft.set(RESEND_COOLDOWN_SECONDS);
        this.startCountdown();
        if (devOtp) {
          this.devOtp.set(devOtp);
        }
      },
    });
  }

  private startCountdown(): void {
    clearInterval(this.intervalId);
    this.intervalId = setInterval(() => {
      this.secondsLeft.update((s) => Math.max(0, s - 1));
      if (this.secondsLeft() === 0) {
        clearInterval(this.intervalId);
      }
    }, 1000);
  }
}
