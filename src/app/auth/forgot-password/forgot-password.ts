import {Component, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';

// No NgRx here — this is exactly the house-style case: feature state
// (submitted/not) lives in the component itself, backed directly by
// AuthEndpoint, since nothing here touches the global `auth` slice.
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
})
export class ForgotPassword {
  private readonly fb = inject(FormBuilder);
  private readonly authEndpoint = inject(AuthEndpoint);

  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.submitting.set(true);
    this.authEndpoint.forgotPassword(this.form.getRawValue().email).subscribe({
      // Backend always returns a generic success either way — never
      // reveal whether the email exists.
      next: () => {
        this.submitting.set(false);
        this.submitted.set(true);
      },
      error: () => {
        this.submitting.set(false);
        this.submitted.set(true);
      },
    });
  }
}
