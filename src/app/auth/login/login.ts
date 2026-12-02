import {Component, inject} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';

// Matches the current Figma login (General page, "Group 38") exactly: a
// single generic sign-in form — no Club/Player toggle. The toggle only
// exists on Register, where it picks which kind of account to create.
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly authEndpoint = inject(AuthEndpoint);

  protected readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
    remember: [false],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {identifier, password} = this.form.getRawValue();
    this.store.dispatch(AuthActions.login({payload: {identifier, password}}));
  }

  protected continueWithGoogle(): void {
    this.authEndpoint.googleRedirectUrl().subscribe({
      next: (url) => window.location.assign(url),
    });
  }
}
