import {Component, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';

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

  protected readonly type = signal<'club' | 'player'>('player');

  protected readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  protected setType(type: 'club' | 'player'): void {
    this.type.set(type);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.store.dispatch(
      AuthActions.login({
        payload: {...this.form.getRawValue(), type: this.type()},
      }),
    );
  }

  protected continueWithGoogle(): void {
    this.authEndpoint.googleRedirectUrl().subscribe({
      next: (url) => window.location.assign(url),
    });
  }
}
