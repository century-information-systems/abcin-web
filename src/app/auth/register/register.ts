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

  // One toggle, at the top of the page — preset from the Login page's
  // "Register Club" / "Register Player" links (?type=club|player), and
  // switchable in place from here without a full navigation.
  protected readonly type = signal<'club' | 'player'>('player');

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
    const queryType = this.route.snapshot.queryParamMap.get('type');
    if (queryType === 'club' || queryType === 'player') {
      this.type.set(queryType);
    }
  }

  protected setType(type: 'club' | 'player'): void {
    this.type.set(type);
    this.router.navigate([], {relativeTo: this.route, queryParams: {type}, queryParamsHandling: 'merge'});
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
