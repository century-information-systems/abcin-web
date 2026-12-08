import {Component, OnDestroy, OnInit, effect, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute} from '@angular/router';
import {Actions, ofType} from '@ngrx/effects';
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
  protected readonly submitting = signal(false);

  private readonly authFailed = toSignal(inject(Actions).pipe(ofType(AuthActions.authFailure)), {
    initialValue: null,
  });

  private intervalId?: ReturnType<typeof setInterval>;

  constructor() {
    // The global toast (authFailureToast$) shows the message; this just
    // un-sticks the submit button once a failure comes back.
    effect(() => {
      if (this.authFailed()) {
        this.submitting.set(false);
      }
    });
  }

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
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');

    // Some mobile keyboards and autofill deliver more than one digit to a
    // single box despite maxlength=1 (e.g. an SMS-code suggestion) — treat
    // that the same as a paste starting at this box, rather than silently
    // keeping only the last character.
    if (raw.length > 1) {
      this.fillFrom(index, raw);

      return;
    }

    const next = [...this.digits()];
    next[index] = raw;
    this.digits.set(next);

    if (raw && index < 5) {
      this.focusBox(index + 1);
    }
  }

  /**
   * Backspace on an empty box moves to and clears the previous one (so
   * holding/repeating Backspace deletes the whole code without reaching for
   * the mouse); arrow keys move focus without changing a value.
   */
  protected onKeydown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      if (!this.digits()[index] && index > 0) {
        event.preventDefault();
        const next = [...this.digits()];
        next[index - 1] = '';
        this.digits.set(next);
        this.focusBox(index - 1);
      }

      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  /** Pasting the whole code anywhere in the row fills every box from the start. */
  protected onPaste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text') ?? '';
    if (!/\d/.test(pasted)) {
      return;
    }

    event.preventDefault();
    this.fillFrom(0, pasted);
  }

  private fillFrom(startIndex: number, raw: string): void {
    const incoming = raw.replace(/\D/g, '').split('');
    const next = [...this.digits()];
    let lastFilled = startIndex;

    for (let i = 0; i < incoming.length && startIndex + i < 6; i++) {
      next[startIndex + i] = incoming[i];
      lastFilled = startIndex + i;
    }

    this.digits.set(next);
    this.focusBox(Math.min(lastFilled + (incoming.length > 0 ? 1 : 0), 5));
  }

  private focusBox(index: number): void {
    const input = document.getElementById(`otp-${index}`) as HTMLInputElement | null;
    input?.focus();
    input?.select();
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

    this.submitting.set(true);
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
