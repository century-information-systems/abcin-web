import {Component, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {take} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {PasswordFieldComponent} from '../../shared/password-field/password-field.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {passwordsMatch} from '../../shared/validators/password-match.validator';
import {ROLE_HOME} from '../role';
import {NotificationActions} from '../../store/notification/notification.actions';
import {selectRole} from '../../store/auth/auth.reducer';

/**
 * Forced on first login for an account created with a predictable initial
 * password (an imported player's own phone number — see
 * PlayerImportService::createLoginForImportedPlayer on the API). The
 * current password doubles as a check that this really is the account
 * holder, not a re-auth of an already-trusted session.
 */
@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PasswordFieldComponent],
  template: `
    <div class="auth-shell">
      <aside class="auth-shell__hero">
        <h1>Set your own password</h1>
        <p>Your account was created with your phone number as a temporary password. Choose a new one to continue.</p>
      </aside>

      <main class="auth-shell__panel">
        <div class="auth-card">
          <h2>Choose a new password</h2>

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <span class="label-text">Current Password <span class="required">*</span></span>
              <app-password-field formControlName="current_password" placeholder="Your phone number" />
            </div>

            <div class="field">
              <span class="label-text">New Password <span class="required">*</span></span>
              <app-password-field formControlName="password" placeholder="At least 8 characters, with a number" autocomplete="new-password" />
            </div>

            <div class="field">
              <span class="label-text">Confirm New Password <span class="required">*</span></span>
              <app-password-field formControlName="password_confirmation" autocomplete="new-password" />
            </div>

            @if (form.hasError('passwordMismatch') && form.controls.password_confirmation.touched) {
              <p class="field-error">Passwords do not match.</p>
            }

            <button type="submit" class="btn-primary" [class.is-loading]="submitting()" [disabled]="submitting()">
              Save and continue
            </button>
          </form>
        </div>
      </main>
    </div>
  `,
  styleUrl: './change-password.scss',
})
export class ChangePassword {
  private readonly fb = inject(FormBuilder);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly router = inject(Router);
  private readonly store = inject(Store);

  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      current_password: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.submitting.set(true);
    this.authEndpoint.changePassword(this.form.getRawValue()).subscribe({
      next: () => {
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: 'Password updated.'}),
        );
        this.store
          .select(selectRole)
          .pipe(take(1))
          .subscribe((role) => {
            this.router.navigateByUrl(role ? ROLE_HOME[role] : '/auth/login');
          });
      },
      error: (err) => {
        this.submitting.set(false);
        this.store.dispatch(
          NotificationActions.show({
            level: 'error',
            message: err.error?.message ?? 'Could not change your password.',
          }),
        );
      },
    });
  }
}
