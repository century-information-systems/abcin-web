import {Component, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {passwordsMatch} from '../../shared/validators/password-match.validator';

type Step = 'club' | 'review' | 'account';

/**
 * M3 Club registration: Club Info → Review → Create Account → OTP.
 * The final OTP hand-off reuses the M1 /auth/otp-verify page.
 */
@Component({
  selector: 'app-register-club',
  standalone: true,
  imports: [...FORM_IMPORTS, ...NAV_IMPORTS],
  template: `
    <section class="reg-club">
      <div class="reg-club__card">
        <a class="back" routerLink="/auth/login">← Back to sign in</a>
        <p class="eyebrow">Club registration</p>
        <h1>Register your club</h1>

        <ol class="stepper">
          @for (item of steps; track item.id; let i = $index) {
            <li
              [class.is-current]="step() === item.id"
              [class.is-done]="indexOf(step()) > i"
              [attr.aria-current]="step() === item.id ? 'step' : null"
            >
              <span class="stepper__dot">{{ i + 1 }}</span>
              <span class="stepper__label">{{ item.label }}</span>
            </li>
          }
        </ol>

        @if (step() === 'club') {
          <form [formGroup]="clubForm" (ngSubmit)="goReview()">
            <label>
              <span>Club name</span>
              <input type="text" formControlName="name" placeholder="e.g. Lagos Badminton Club" />
              @if (clubForm.controls.name.touched && clubForm.controls.name.invalid) {
                <em>Club name is required.</em>
              }
            </label>

            <label>
              <span>Club address</span>
              <input type="text" formControlName="address" placeholder="Street, city, state" />
              @if (clubForm.controls.address.touched && clubForm.controls.address.invalid) {
                <em>Club address is required.</em>
              }
            </label>

            <label>
              <span>Chairman's full name</span>
              <input type="text" formControlName="chairmanName" placeholder="e.g. Adeleke Okonkwo" />
              @if (
                clubForm.controls.chairmanName.touched && clubForm.controls.chairmanName.invalid
              ) {
                <em>The chairman is required.</em>
              }
            </label>

            <div class="uploads">
              <label>
                <span>Club logo</span>
                <input type="file" accept="image/*" (change)="onFile($event, 'logoName')" />
                @if (clubForm.controls.logoName.value) {
                  <small>{{ clubForm.controls.logoName.value }}</small>
                }
              </label>

              <label>
                <span>CAC certificate</span>
                <input type="file" accept="image/*,application/pdf" (change)="onFile($event, 'cacDocumentName')" />
                @if (clubForm.controls.cacDocumentName.value) {
                  <small>{{ clubForm.controls.cacDocumentName.value }}</small>
                }
              </label>
            </div>

            <button type="submit" class="btn btn--primary">Continue to review</button>
          </form>
        }

        @if (step() === 'review') {
          <dl class="summary">
            <dt>Club name</dt>
            <dd>{{ clubForm.controls.name.value }}</dd>
            <dt>Address</dt>
            <dd>{{ clubForm.controls.address.value }}</dd>
            <dt>Chairman</dt>
            <dd>{{ clubForm.controls.chairmanName.value }}</dd>
            <dt>Logo</dt>
            <dd>{{ clubForm.controls.logoName.value || 'Not uploaded' }}</dd>
            <dt>CAC certificate</dt>
            <dd>{{ clubForm.controls.cacDocumentName.value || 'Not uploaded' }}</dd>
          </dl>

          <div class="actions">
            <button type="button" class="btn" (click)="step.set('club')">Edit details</button>
            <button type="button" class="btn btn--primary" (click)="step.set('account')">
              Looks correct
            </button>
          </div>
        }

        @if (step() === 'account') {
          <form [formGroup]="accountForm" (ngSubmit)="finish()">
            <div class="pair">
              <label>
                <span>First name</span>
                <input type="text" formControlName="firstName" />
              </label>
              <label>
                <span>Last name</span>
                <input type="text" formControlName="lastName" />
              </label>
            </div>

            <label>
              <span>Email address</span>
              <input type="email" formControlName="email" placeholder="chairman@club.org" />
              @if (accountForm.controls.email.touched && accountForm.controls.email.invalid) {
                <em>Enter a valid email address.</em>
              }
            </label>

            <label>
              <span>Phone number</span>
              <input type="tel" formControlName="phone" placeholder="0803 000 0000" />
              @if (accountForm.controls.phone.touched && accountForm.controls.phone.invalid) {
                <em>A phone number is required.</em>
              }
            </label>

            <div class="pair">
              <label>
                <span>Password</span>
                <input type="password" formControlName="password" />
                @if (
                  accountForm.controls.password.touched && accountForm.controls.password.invalid
                ) {
                  <em>At least 8 characters.</em>
                }
              </label>
              <label>
                <span>Confirm password</span>
                <input type="password" formControlName="password_confirmation" />
              </label>
            </div>

            @if (accountForm.errors?.['passwordsMismatch'] && accountForm.touched) {
              <em class="form-error">Passwords do not match.</em>
            }

            <div class="actions">
              <button type="button" class="btn" (click)="step.set('review')">Back</button>
              <button type="submit" class="btn btn--primary" [disabled]="submitting()">
                {{ submitting() ? 'Creating…' : 'Create club account' }}
              </button>
            </div>
          </form>
        }
      </div>
    </section>
  `,
  styleUrl: './register-club.scss',
})
export class RegisterClub {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly clubEndpoint = inject(ClubEndpoint);

  protected readonly step = signal<Step>('club');
  protected readonly submitting = signal(false);

  protected readonly steps = [
    {id: 'club', label: 'Club details'},
    {id: 'review', label: 'Review'},
    {id: 'account', label: 'Create account'},
  ] as const;

  protected readonly clubForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    address: ['', [Validators.required]],
    chairmanName: ['', [Validators.required]],
    logoName: [''],
    cacDocumentName: [''],
  });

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

  protected indexOf(step: Step): number {
    return this.steps.findIndex((item) => item.id === step);
  }

  protected onFile(event: Event, control: 'logoName' | 'cacDocumentName'): void {
    const input = event.target as HTMLInputElement;
    this.clubForm.controls[control].setValue(input.files?.[0]?.name ?? '');
  }

  protected goReview(): void {
    if (this.clubForm.invalid) {
      this.clubForm.markAllAsTouched();

      return;
    }

    this.step.set('review');
  }

  protected finish(): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();

      return;
    }

    const club = this.clubForm.getRawValue();
    this.submitting.set(true);

    // TODO(M3): the real flow creates the User account first and uploads the
    // logo/CAC, then posts the club; this mock returns the club immediately.
    this.clubEndpoint
      .register({name: club.name, address: club.address, chairmanName: club.chairmanName})
      .subscribe(({data}) => {
        this.submitting.set(false);
        this.router.navigate(['/auth/otp-verify'], {queryParams: {userId: Number(data.id)}});
      });
  }
}
