import {Component, DestroyRef, OnInit, effect, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormBuilder, Validators} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {Actions, ofType} from '@ngrx/effects';
import {Store} from '@ngrx/store';
import {PasswordFieldComponent} from '../../shared/password-field/password-field.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {AuthActions} from '../../store/auth/auth.actions';
import {imageUploadError} from '../../shared/validators/image-upload';
import {nigerianPhone, normalizeNigerianPhone} from '../../shared/validators/nigerian-phone.validator';
import {passwordsMatch} from '../../shared/validators/password-match.validator';

// M4 — the full player profile (date of birth, gender, NIN, category) travels
// with the same POST /auth/register the M1 stub already used. The passport
// photo is the one upload, so a registration carrying it is posted as
// multipart (see AuthEndpoint.register).
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PasswordFieldComponent],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // Players only: club registration has its own page because the API expects
  // the club record and CAC/logo uploads alongside the account.
  protected readonly type = signal<'player'>('player');
  protected readonly submitting = signal(false);

  // Optional passport photo. Kept outside the FormGroup because a File isn't
  // a form value; the preview URL is revoked on destroy and on replacement.
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoPreviewUrl = signal<string | null>(null);
  protected readonly photoError = signal('');

  // The global toast (authFailureToast$) shows the message; this just
  // un-sticks the submit button once a failure comes back — including a
  // non-422 failure (network/500), which leaves no field errors to watch.
  private readonly authFailed = toSignal(inject(Actions).pipe(ofType(AuthActions.authFailure)), {
    initialValue: null,
  });

  protected readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required]],
      middleName: [''],
      lastName: ['', [Validators.required]],
      email: ['', [Validators.email]],
      phone: ['', [Validators.required, nigerianPhone()]],
      dateOfBirth: ['', [Validators.required]],
      gender: ['' as '' | 'male' | 'female', [Validators.required]],
      nin: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
      category: ['' as '' | 'active' | 'veteran'],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      const url = this.photoPreviewUrl();
      if (url) {
        URL.revokeObjectURL(url);
      }
    });

    effect(() => {
      if (this.authFailed()) {
        this.submitting.set(false);
      }
    });
  }

  ngOnInit(): void {
    // Old links to /auth/register?type=club still exist in bookmarks and in the
    // M1 login page, so hand them to the M3 club form instead of failing on the
    // club-only API rules.
    if (this.route.snapshot.queryParamMap.get('type') === 'club') {
      void this.router.navigateByUrl('/auth/register-club', {replaceUrl: true});
    }
  }

  /** Picks (or replaces) the optional passport photo. */
  protected selectPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.photoError.set(imageUploadError(file, 'passport photo'));

    const previousUrl = this.photoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    const accepted = this.photoError() === '';
    this.photoFile.set(accepted ? file : null);
    this.photoPreviewUrl.set(accepted && file ? URL.createObjectURL(file) : null);

    // Let the same file be picked again after a failed attempt.
    if (!accepted) {
      input.value = '';
    }
  }

  protected clearPhoto(): void {
    const previousUrl = this.photoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    this.photoFile.set(null);
    this.photoPreviewUrl.set(null);
    this.photoError.set('');
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {
      firstName,
      middleName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      nin,
      category,
      password,
      password_confirmation,
    } = this.form.getRawValue();
    const name = [firstName, middleName, lastName].filter((part) => part.trim().length > 0).join(' ');

    this.submitting.set(true);
    this.store.dispatch(
      AuthActions.register({
        payload: {
          name,
          email,
          phone: normalizeNigerianPhone(phone.trim()),
          password,
          password_confirmation,
          type: this.type(),
          date_of_birth: dateOfBirth,
          gender: gender || undefined,
          nin,
          category: category || undefined,
          photo: this.photoFile(),
        },
      }),
    );
  }
}
