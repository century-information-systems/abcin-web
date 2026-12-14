import {Component, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {take} from 'rxjs';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {PaymentResource} from '../../api/models/payment.model';
import {ROLE_HOME} from '../../auth/role';
import {selectRole} from '../../store/auth/auth.reducer';
import {FORMAT_IMPORTS} from '../shared-imports';

/**
 * Where Paystack's hosted checkout redirects back to (`callback_url` on
 * initialize carries `?payment_id=`). Triggers POST /payments/{id}/verify
 * directly — the manual verify endpoint, not a wait-for-the-webhook poll —
 * so the payer sees a result immediately rather than racing the webhook.
 * Never trusts the redirect itself as proof of payment; verify re-checks
 * against Paystack server-side either way.
 */
@Component({
  selector: 'app-payment-callback',
  standalone: true,
  imports: [...FORMAT_IMPORTS],
  template: `
    <section class="callback">
      <div class="callback__card">
        @switch (payment()?.status) {
          @case ('completed') {
            <span class="callback__icon callback__icon--ok" aria-hidden="true">✓</span>
            <h1>Payment received</h1>
            <p>{{ payment()!.amount / 100 | currency: 'NGN' : '₦' : '1.0-2' }} — thank you.</p>
            @if (payment()!.has_certificate) {
              <button [class.is-loading]="certificateLoading()" type="button" class="btn" [disabled]="certificateLoading()" (click)="openCertificate()">
                {{ certificateLoading() ? 'Opening…' : 'View certificate' }}
              </button>
            }
          }
          @case ('failed') {
            <span class="callback__icon callback__icon--err" aria-hidden="true">✕</span>
            <h1>Payment failed</h1>
            <p>That payment did not go through. You can try again from your dashboard.</p>
          }
          @default {
            @if (error()) {
              <span class="callback__icon callback__icon--err" aria-hidden="true">✕</span>
              <h1>Something went wrong</h1>
              <p>{{ error() }}</p>
              <button [class.is-loading]="verifying()" type="button" class="btn" [disabled]="verifying()" (click)="verify()">Verify payment</button>
            } @else {
              <span class="callback__spinner" aria-hidden="true"></span>
              <h1>Confirming your payment…</h1>
              <p>This usually takes a few seconds.</p>
            }
          }
        }

        <button type="button" class="btn btn--primary" (click)="backToDashboard()">Back to dashboard</button>
      </div>
    </section>
  `,
  styleUrl: './payment-callback.component.scss',
})
export class PaymentCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);

  protected readonly payment = signal<PaymentResource | null>(null);
  protected readonly error = signal('');
  protected readonly verifying = signal(false);
  protected readonly certificateLoading = signal(false);
  private paymentId = 0;

  ngOnInit(): void {
    this.paymentId = Number(this.route.snapshot.queryParamMap.get('payment_id'));

    if (!this.paymentId) {
      this.error.set('No payment reference was found in the return link.');

      return;
    }

    this.verify();
  }

  protected verify(): void {
    this.verifying.set(true);
    this.error.set('');

    this.paymentEndpoint.verify(this.paymentId).subscribe({
      next: (payment) => {
        this.payment.set(payment);
        this.verifying.set(false);
      },
      error: (err) => {
        this.verifying.set(false);
        this.error.set(err.error?.message ?? 'Could not check this payment.');
      },
    });
  }

  /** Opens the PDF in a new tab via a blob object URL — see PaymentEndpoint::certificate(). */
  protected openCertificate(): void {
    this.certificateLoading.set(true);

    this.paymentEndpoint.certificate(this.paymentId).subscribe({
      next: (blob) => {
        this.certificateLoading.set(false);
        window.open(URL.createObjectURL(blob), '_blank');
      },
      error: (err) => {
        this.certificateLoading.set(false);
        this.error.set(err.error?.message ?? 'Could not open the certificate.');
      },
    });
  }

  protected backToDashboard(): void {
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => this.router.navigateByUrl(role ? ROLE_HOME[role] : '/auth/login'));
  }
}
