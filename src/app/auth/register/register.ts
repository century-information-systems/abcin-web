import {Component, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';
import {passwordsMatch} from '../../shared/validators/password-match.validator';

// M1 stub: creates the User account shell + sends the OTP. M3/M4 add the
// full Club/Player profile payload (logo/CAC upload, chairman, dual-club
// selection, etc.) to this same flow once their tables exist.
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // Players only: club registration has its own page because the API expects
  // the club record and CAC/logo uploads alongside the account.
  protected readonly type = signal<'player'>('player');

  protected readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required]],
      middleName: [''],
      lastName: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  ngOnInit(): void {
    // Old links to /auth/register?type=club still exist in bookmarks and in the
    // M1 login page, so hand them to the M3 club form instead of failing on the
    // club-only API rules.
    if (this.route.snapshot.queryParamMap.get('type') === 'club') {
      void this.router.navigateByUrl('/auth/register-club', {replaceUrl: true});
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {firstName, middleName, lastName, email, phone, password, password_confirmation} =
      this.form.getRawValue();
    const name = [firstName, middleName, lastName].filter((part) => part.trim().length > 0).join(' ');

    this.store.dispatch(
      AuthActions.register({
        payload: {name, email, phone, password, password_confirmation, type: this.type()},
      }),
    );
  }
}
