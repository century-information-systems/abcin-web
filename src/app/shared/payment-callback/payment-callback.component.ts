import {Component, DestroyRef, OnInit, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {interval, switchMap, take, takeWhile} from 'rxjs';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {PaymentResource} from '../../api/models/payment.model';
import {ROLE_HOME} from '../../auth/role';
import {selectRole} from '../../store/auth/auth.reducer';
import {FORMAT_IMPORTS} from '../shared-imports';

/**
 * M7 — where Paystack's hosted checkout redirects back to
 * (`callback_url` on initialize carries `?payment_id=`). The webhook is
 * what actually completes the payment server-side; this page only polls
 * GET /payments/{id} until that's landed, never trusting the redirect
 * itself as proof of payment.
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
            <p>{{ payment()!.amount / 100 | currency: 'NGN' : 'symbol' : '1.0-2' }} — thank you.</p>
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
  private readonly destroyRef = inject(DestroyRef);

  protected readonly payment = signal<PaymentResource | null>(null);
  protected readonly error = signal('');

  ngOnInit(): void {
    const paymentId = Number(this.route.snapshot.queryParamMap.get('payment_id'));

    if (!paymentId) {
      this.error.set('No payment reference was found in the return link.');

      return;
    }

    // Fetch immediately (first paint isn't a blank spinner for 2s), then
    // keep polling every 2s until the webhook has resolved it either way.
    interval(2000)
      .pipe(
        switchMap(() => this.paymentEndpoint.details(paymentId)),
        takeWhile((payment) => payment.status === 'pending', true),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (payment) => this.payment.set(payment),
        error: (err) => this.error.set(err.error?.message ?? 'Could not check this payment.'),
      });

    this.paymentEndpoint.details(paymentId).subscribe((payment) => this.payment.set(payment));
  }

  protected backToDashboard(): void {
    this.store
      .select(selectRole)
      .pipe(take(1))
      .subscribe((role) => this.router.navigateByUrl(role ? ROLE_HOME[role] : '/auth/login'));
  }
}
