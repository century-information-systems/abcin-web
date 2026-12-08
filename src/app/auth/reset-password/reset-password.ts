import {Component, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {PasswordFieldComponent} from '../../shared/password-field/password-field.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';
import {passwordsMatch} from '../../shared/validators/password-match.validator';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PasswordFieldComponent],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.scss',
})
export class ResetPassword implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly store = inject(Store);

  private email = '';
  private token = '';

  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  ngOnInit(): void {
    this.email = this.route.snapshot.queryParamMap.get('email') ?? '';
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';

    if (!this.email || !this.token) {
      this.store.dispatch(
        NotificationActions.show({level: 'error', message: 'This reset link is invalid or has expired.'}),
      );
      this.router.navigate(['/auth/forgot-password']);
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.submitting.set(true);
    this.authEndpoint
      .resetPassword({
        email: this.email,
        token: this.token,
        ...this.form.getRawValue(),
      })
      .subscribe({
        next: () => {
          this.store.dispatch(
            NotificationActions.show({level: 'success', message: 'Password reset. You can now log in.'}),
          );
          this.router.navigate(['/auth/login']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.store.dispatch(
            NotificationActions.show({
              level: 'error',
              message: err.error?.message ?? 'Could not reset your password. Request a new link.',
            }),
          );
        },
      });
  }
}
