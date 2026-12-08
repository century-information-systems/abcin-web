import {Component, effect, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormBuilder, Validators} from '@angular/forms';
import {Actions, ofType} from '@ngrx/effects';
import {Store} from '@ngrx/store';
import {PasswordFieldComponent} from '../../shared/password-field/password-field.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';

// Matches the current Figma login (General page, "Group 38") exactly: a
// single generic sign-in form — no Club/Player toggle. The toggle only
// exists on Register, where it picks which kind of account to create.
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PasswordFieldComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
    remember: [false],
  });

  protected readonly submitting = signal(false);

  // The global toast (authFailureToast$) shows the message; this just
  // un-sticks the submit button once a failure comes back.
  private readonly authFailed = toSignal(inject(Actions).pipe(ofType(AuthActions.authFailure)), {
    initialValue: null,
  });

  constructor() {
    effect(() => {
      if (this.authFailed()) {
        this.submitting.set(false);
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {identifier, password} = this.form.getRawValue();
    this.submitting.set(true);
    this.store.dispatch(AuthActions.login({payload: {identifier, password}}));
  }
}
