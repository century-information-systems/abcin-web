import {Component, Signal, effect, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormBuilder, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {FORM_IMPORTS} from '../../shared/shared-imports';
import {passwordsMatch} from '../../shared/validators/password-match.validator';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectAuthErrors} from '../../store/auth/auth.reducer';
import {AuthShellComponent} from '../auth-shell/auth-shell';

type Step = 'club' | 'review' | 'account';

/** Mirrors App\Http\Requests\Concerns\UploadRules on the API. */
const CAC_MAX_BYTES = 5 * 1024 * 1024;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/**
 * M3 Club registration — Club Information → Review → Account.
 *
 * One multipart POST /auth/register (type=club) does all of it on the API: the
 * User, the Club record, the chairman official and the stored uploads. The
 * chairman is the person registering, so their name/phone/address come from the
 * account step rather than being asked for twice.
 */
@Component({
  selector: 'app-register-club',
  standalone: true,
  imports: [...FORM_IMPORTS, AuthShellComponent],
  templateUrl: './register-club.html',
  styleUrl: './register-club.scss',
})
export class RegisterClub {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly step = signal<Step>('club');

  /** 422 field bag from the API — errors.cac_document, errors.logo, errors.email… */
  private readonly serverErrors: Signal<Record<string, string[]>> = toSignal(
    this.store.select(selectAuthErrors),
    {initialValue: {}},
  );

  /** Hidden again as soon as the user edits that field or picks a new file. */
  private readonly showServerErrors = signal(true);

  protected readonly clubForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    address: ['', [Validators.required, Validators.maxLength(500)]],
  });

  protected readonly cacFile = signal<File | null>(null);
  protected readonly logoFile = signal<File | null>(null);
  protected readonly cacError = signal('');
  protected readonly logoError = signal('');

  protected readonly accountForm = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  constructor() {
    // A rejected upload belongs to step one, so jump back there to show it.
    effect(() => {
      const errors = this.serverErrors();

      if (errors['cac_document'] || errors['logo']) {
        this.showServerErrors.set(true);
        this.step.set('club');
      }
    });
  }

  protected cancel(): void {
    void this.router.navigateByUrl('/auth/login');
  }

  protected selectCac(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.showServerErrors.set(false);
    this.cacError.set(file && file.size > CAC_MAX_BYTES ? 'The CAC certificate must be 5MB or smaller.' : '');
    this.cacFile.set(file);
  }

  protected selectLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.showServerErrors.set(false);
    this.logoError.set(file && file.size > LOGO_MAX_BYTES ? 'The logo must be 2MB or smaller.' : '');
    this.logoFile.set(file);
  }

  /** The API's message for a field, suppressed once the user edits that field. */
  protected serverError(field: string): string {
    return this.showServerErrors() ? (this.serverErrors()[field]?.[0] ?? '') : '';
  }

  protected clearServerErrors(): void {
    this.showServerErrors.set(false);
  }

  protected goReview(): void {
    if (this.clubForm.invalid) {
      this.clubForm.markAllAsTouched();

      return;
    }

    if (!this.cacFile()) {
      this.cacError.set('Upload your CAC certificate to continue.');

      return;
    }

    this.step.set('review');
  }

  protected finish(): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();

      return;
    }

    const cacDocument = this.cacFile();
    if (!cacDocument) {
      this.step.set('club');
      this.cacError.set('Upload your CAC certificate to continue.');

      return;
    }

    const {firstName, lastName, email, phone, password, password_confirmation} =
      this.accountForm.getRawValue();
    const club = this.clubForm.getRawValue();
    const holder = `${firstName.trim()} ${lastName.trim()}`.trim();

    this.store.dispatch(
      AuthActions.register({
        payload: {
          name: holder,
          email: email.trim(),
          phone: phone.trim(),
          password,
          password_confirmation,
          type: 'club',
          club: {
            name: club.name.trim(),
            address: club.address.trim(),
            cacDocument,
            logo: this.logoFile(),
            chairmanName: holder,
            chairmanPhone: phone.trim(),
            chairmanAddress: club.address.trim(),
          },
        },
      }),
    );
  }
}
