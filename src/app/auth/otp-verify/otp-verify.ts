import {Component, OnDestroy, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';
import {AuthActions} from '../../store/auth/auth.actions';

const RESEND_COOLDOWN_SECONDS = 45;

@Component({
  selector: 'app-otp-verify',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS],
  templateUrl: './otp-verify.html',
  styleUrl: './otp-verify.scss',
})
export class OtpVerify implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly authEndpoint = inject(AuthEndpoint);

  protected readonly userId = signal<number | null>(null);
  protected readonly digits = signal<string[]>(['', '', '', '', '', '']);
  protected readonly secondsLeft = signal(RESEND_COOLDOWN_SECONDS);

  private intervalId?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const userId = Number(params.get('userId'));
    this.userId.set(Number.isFinite(userId) && userId > 0 ? userId : null);
    this.prefillDevOtp(params.get('devOtp'));
    this.startCountdown();
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  protected onDigitInput(index: number, event: Event): void {
    const value = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(-1);
    const next = [...this.digits()];
    next[index] = value;
    this.digits.set(next);

    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`) as HTMLInputElement | null;
      nextInput?.focus();
    }
  }

  protected get code(): string {
    return this.digits().join('');
  }

  protected submit(): void {
    const userId = this.userId();
    if (!userId || this.code.length !== 6) {
      this.store.dispatch(NotificationActions.show({level: 'error', message: 'Enter the 6-digit code.'}));

      return;
    }

    this.store.dispatch(AuthActions.verifyOtp({payload: {user_id: userId, code: this.code}}));
  }

  protected resend(): void {
    const userId = this.userId();
    if (!userId || this.secondsLeft() > 0) {
      return;
    }

    this.authEndpoint.resendOtp(userId).subscribe({
      next: ({devOtp}) => {
        this.store.dispatch(NotificationActions.show({level: 'success', message: 'A new code has been sent.'}));
        this.secondsLeft.set(RESEND_COOLDOWN_SECONDS);
        this.startCountdown();
        this.prefillDevOtp(devOtp);
      },
    });
  }

  /** Local dev only — see AuthService::devOtpCodeFor on the API. */
  private prefillDevOtp(code: string | null | undefined): void {
    if (code?.length === 6) {
      this.digits.set(code.split(''));
    }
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
