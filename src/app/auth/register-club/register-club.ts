import {Component, DestroyRef, Signal, effect, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormBuilder, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {Actions, ofType} from '@ngrx/effects';
import {Store} from '@ngrx/store';
import {PublicClubEndpoint} from '../../api/endpoints/public-club.endpoint';
import {UnclaimedClubResource} from '../../api/models/auth.model';
import {PasswordFieldComponent} from '../../shared/password-field/password-field.component';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../../shared/validators/nigerian-phone.validator';
import {passwordsMatch} from '../../shared/validators/password-match.validator';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectAuthErrors} from '../../store/auth/auth.reducer';

type Step = 'club' | 'review' | 'account';

/** Mirrors App\Http\Requests\Concerns\UploadRules on the API. */
const CAC_MAX_BYTES = 5 * 1024 * 1024;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const CAC_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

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
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS, PasswordFieldComponent],
  templateUrl: './register-club.html',
  styleUrl: './register-club.scss',
})
export class RegisterClub {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly publicClubEndpoint = inject(PublicClubEndpoint);
  private unclaimedSearchTimer?: ReturnType<typeof setTimeout>;

  protected readonly step = signal<Step>('club');
  protected readonly submitting = signal(false);

  /** 422 field bag from the API — errors.cac_document, errors.logo, errors.email… */
  private readonly serverErrors: Signal<Record<string, string[]>> = toSignal(
    this.store.select(selectAuthErrors),
    {initialValue: {}},
  );

  /** Hidden again as soon as the user edits that field or picks a new file. */
  private readonly showServerErrors = signal(true);

  // The global toast (authFailureToast$) shows the message; this just
  // un-sticks the submit button once a failure comes back — including a
  // non-422 failure (network/500), which leaves serverErrors empty.
  private readonly authFailed = toSignal(inject(Actions).pipe(ofType(AuthActions.authFailure)), {
    initialValue: null,
  });

  protected readonly clubForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    address: ['', [Validators.required, Validators.maxLength(500)]],
  });

  protected readonly cacFile = signal<File | null>(null);
  protected readonly logoFile = signal<File | null>(null);
  protected readonly logoPreviewUrl = signal<string | null>(null);
  protected readonly cacError = signal('');
  protected readonly logoError = signal('');
  // CR-1 — a logo is mandatory; this flips to true only once the step-one
  // "Next" button has actually been pressed without one, so it doesn't
  // nag before the person has had a chance to pick a file.
  protected readonly logoRequiredTouched = signal(false);

  // Picking an imported-but-unclaimed club attaches this registration to
  // that existing record instead of creating a duplicate — see
  // ClubService::claimExisting on the API. Searching starts empty (no
  // results shown) so a brand-new club's form doesn't open under a list of
  // 350+ names by default.
  protected readonly existingClub = signal<UnclaimedClubResource | null>(null);
  protected readonly unclaimedSearch = signal('');
  protected readonly unclaimedResults = signal<UnclaimedClubResource[]>([]);
  protected readonly unclaimedLoading = signal(false);

  protected readonly accountForm = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      // CR-4 — mandatory: this becomes the club account's own login and
      // receipt address, never a personal one.
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, nigerianPhone()]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    {validators: [passwordsMatch('password', 'password_confirmation')]},
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      const url = this.logoPreviewUrl();
      if (url) {
        URL.revokeObjectURL(url);
      }
    });

    effect(() => {
      if (this.authFailed()) {
        this.submitting.set(false);
      }
    });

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
    this.cacError.set(this.fileError(file, CAC_MAX_BYTES, CAC_MIME_TYPES, 'CAC certificate', 'a PDF, JPG or PNG'));
    this.cacFile.set(file);
  }

  protected selectLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.showServerErrors.set(false);
    this.logoRequiredTouched.set(true);
    this.logoError.set(this.fileError(file, LOGO_MAX_BYTES, LOGO_MIME_TYPES, 'logo', 'a JPG, PNG or WebP image'));

    const previousUrl = this.logoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    this.logoFile.set(file && !this.logoError() ? file : null);
    this.logoPreviewUrl.set(file && !this.logoError() ? URL.createObjectURL(file) : null);
  }

  private fileError(file: File | null, maxBytes: number, mimeTypes: string[], label: string, mimeLabel: string): string {
    if (!file) {
      return '';
    }

    if (!mimeTypes.includes(file.type)) {
      return `The ${label} must be ${mimeLabel}.`;
    }

    if (file.size > maxBytes) {
      return `The ${label} must be ${maxBytes / (1024 * 1024)}MB or smaller.`;
    }

    return '';
  }

  /** The API's message for a field, suppressed once the user edits that field. */
  protected serverError(field: string): string {
    return this.showServerErrors() ? (this.serverErrors()[field]?.[0] ?? '') : '';
  }

  protected clearServerErrors(): void {
    this.showServerErrors.set(false);
  }

  protected onUnclaimedSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.unclaimedSearch.set(value);

    clearTimeout(this.unclaimedSearchTimer);

    if (value.trim().length < 2) {
      this.unclaimedResults.set([]);

      return;
    }

    this.unclaimedSearchTimer = setTimeout(() => {
      this.unclaimedLoading.set(true);
      this.publicClubEndpoint.listUnclaimed(value.trim()).subscribe({
        next: (results) => {
          this.unclaimedResults.set(results);
          this.unclaimedLoading.set(false);
        },
        error: () => this.unclaimedLoading.set(false),
      });
    }, 300);
  }

  protected selectExistingClub(club: UnclaimedClubResource): void {
    this.existingClub.set(club);
    this.unclaimedResults.set([]);
    this.unclaimedSearch.set('');
    this.clubForm.patchValue({name: club.name});
  }

  /** Back to registering as a brand-new club — the name field stays editable either way. */
  protected clearExistingClub(): void {
    this.existingClub.set(null);
  }

  protected goReview(): void {
    if (this.clubForm.invalid) {
      this.clubForm.markAllAsTouched();

      return;
    }

    // CR-1 — the logo is mandatory; everything else on this step is not.
    if (!this.logoFile()) {
      this.logoRequiredTouched.set(true);

      return;
    }

    // CAC is optional — some clubs register before incorporating.
    this.step.set('review');
  }

  protected finish(): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();

      return;
    }

    const {firstName, lastName, email, phone, password, password_confirmation} =
      this.accountForm.getRawValue();
    const club = this.clubForm.getRawValue();
    const holder = `${firstName.trim()} ${lastName.trim()}`.trim();
    const normalizedPhone = normalizeNigerianPhone(phone.trim());

    this.submitting.set(true);
    this.store.dispatch(
      AuthActions.register({
        payload: {
          name: holder,
          email: email.trim(),
          phone: normalizedPhone,
          password,
          password_confirmation,
          type: 'club',
          club: {
            name: club.name.trim(),
            address: club.address.trim(),
            cacDocument: this.cacFile(),
            logo: this.logoFile(),
            chairmanName: holder,
            chairmanPhone: normalizedPhone,
            chairmanAddress: club.address.trim(),
            existingClubId: this.existingClub()?.id ?? null,
          },
        },
      }),
    );
  }
}
