import {Component, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';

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

  // Preset from the Login page's "Register Club" / "Register Player"
  // links (?type=club|player); defaults to player otherwise.
  protected readonly type = signal<'club' | 'player'>('player');

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    password_confirmation: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const queryType = this.route.snapshot.queryParamMap.get('type');
    if (queryType === 'club' || queryType === 'player') {
      this.type.set(queryType);
    }
  }

  protected setType(type: 'club' | 'player'): void {
    this.type.set(type);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.store.dispatch(
      AuthActions.register({
        payload: {...this.form.getRawValue(), type: this.type()},
      }),
    );
  }
}
