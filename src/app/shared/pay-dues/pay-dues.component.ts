import {Component, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  PaymentMethod,
  PaymentPayable,
  PaymentType,
  formatNaira,
} from '../../api/models/payment.model';
import {FORM_IMPORTS} from '../../shared/shared-imports';
import {selectUser} from '../../store/auth/auth.reducer';
import {NotificationActions} from '../../store/notification/notification.actions';

/** TODO(M7-backend): these come from the payment settings the API will expose. */
const BANK = {
  bank: 'Zenith Bank',
  name: 'Association of Badminton Clubs in Nigeria',
  number: '1012345678',
};

interface Receipt {
  method: PaymentMethod;
  reference: string;
  authorizationUrl: string | null;
  amount: number;
}

/**
 * M7 "Pay Monthly Dues" — one component mounted at /club/dues and
 * /player/dues; the route's `data.payer` says which portal it is serving.
 *
 * The amount is entered in naira but converted to integer kobo before it
 * leaves this component, per the plan's DoD. Paystack payments stay pending
 * until the API's webhook confirms them, so the success state here is
 * "awaiting confirmation", not "paid".
 */
@Component({
  selector: 'app-pay-dues',
  standalone: true,
  imports: [...FORM_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Payments</p>
          <h1>{{ payer === 'club' ? 'Pay Club Dues' : 'Pay Player Dues' }}</h1>
          <p class="lede">
            Settle your {{ payer === 'club' ? 'club' : 'player' }} dues by card through Paystack,
            or by bank transfer. A transfer stays pending until the finance team reconciles it.
          </p>
        </div>
        <span class="count">{{ payerName() }}</span>
      </header>

      @if (receipt(); as done) {
        <section class="card card--done" role="status">
          <div class="done__head">
            <span class="pill" data-status="pending">Pending</span>
            <h2>{{ done.method === 'paystack' ? 'Waiting for Paystack' : 'Transfer recorded' }}</h2>
          </div>

          <p class="done__lead">
            @if (done.method === 'paystack') {
              {{ formatNaira(done.amount) }} is held as pending until Paystack confirms the
              transaction with ABCIN. Nothing is marked paid on the redirect alone.
            } @else {
              Transfer {{ formatNaira(done.amount) }} to the ABCIN account below and quote the
              reference so finance can match it.
            }
          </p>

          <dl class="done__facts">
            <div>
              <dt>Reference</dt>
              <dd class="mono">{{ done.reference }}</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>{{ formatNaira(done.amount) }}</dd>
            </div>
            <div>
              <dt>Method</dt>
              <dd>{{ methodLabel(done.method) }}</dd>
            </div>
          </dl>

          @if (done.method === 'bank_transfer') {
            <dl class="bank__facts">
              <div>
                <dt>Bank</dt>
                <dd>{{ bank.bank }}</dd>
              </div>
              <div>
                <dt>Account name</dt>
                <dd>{{ bank.name }}</dd>
              </div>
              <div>
                <dt>Account number</dt>
                <dd class="mono">{{ bank.number }}</dd>
              </div>
            </dl>
          } @else if (done.authorizationUrl) {
            <p class="mono done__url">{{ done.authorizationUrl }}</p>
          }

          <div class="done__actions">
            <button type="button" class="btn" (click)="startOver()">Make another payment</button>
          </div>
        </section>
      } @else {
        <form class="checkout" [formGroup]="form" (ngSubmit)="pay()">
          <div class="checkout__main">
            <fieldset class="methods">
              <legend>Payment method</legend>

              <label class="method" [class.is-selected]="form.controls.method.value === 'paystack'">
                <input type="radio" formControlName="method" value="paystack" />
                <span class="method__body">
                  <strong>Paystack</strong>
                  <small>Card, bank or USSD. You are sent to Paystack's secure checkout.</small>
                </span>
              </label>

              <label
                class="method"
                [class.is-selected]="form.controls.method.value === 'bank_transfer'"
              >
                <input type="radio" formControlName="method" value="bank_transfer" />
                <span class="method__body">
                  <strong>Bank transfer</strong>
                  <small>Pay into the ABCIN account and quote the reference we generate.</small>
                </span>
              </label>
            </fieldset>

            <div class="fields">
              <label class="field">
                <span>Payment for</span>
                <select formControlName="type">
                  <option value="monthly_dues">Monthly dues</option>
                  <option value="event_fee">Event fee</option>
                </select>
              </label>

              <label class="field">
                <span>Amount (₦)</span>
                <input type="number" min="1" step="0.01" formControlName="amount" />
                @if (form.controls.amount.touched && form.controls.amount.invalid) {
                  <em class="err">Enter an amount of at least ₦1.00.</em>
                }
              </label>
            </div>

            @if (form.controls.method.value === 'bank_transfer') {
              <section class="bank">
                <h2>ABCIN account</h2>
                <dl class="bank__facts">
                  <div>
                    <dt>Bank</dt>
                    <dd>{{ bank.bank }}</dd>
                  </div>
                  <div>
                    <dt>Account name</dt>
                    <dd>{{ bank.name }}</dd>
                  </div>
                  <div>
                    <dt>Account number</dt>
                    <dd class="mono">{{ bank.number }}</dd>
                  </div>
                </dl>
                <p class="muted">
                  Submit to generate a reference, then quote it in the transfer narration.
                </p>
              </section>
            }
          </div>

          <aside class="summary">
            <h2>Payment summary</h2>

            <dl class="summary__facts">
              <div>
                <dt>Payer</dt>
                <dd>{{ payerName() }}</dd>
              </div>
              <div>
                <dt>For</dt>
                <dd>{{ typeLabel() }}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd>{{ methodLabel(form.controls.method.value) }}</dd>
              </div>
            </dl>

            <p class="summary__total">
              <span>Total</span>
              <strong>{{ formatNaira(kobo()) }}</strong>
            </p>

            <button type="submit" class="btn btn--primary" [disabled]="paying()">
              {{ paying() ? 'Starting…' : 'Pay ' + formatNaira(kobo()) }}
            </button>

            <p class="muted">The API receives this as {{ kobo() }} kobo.</p>
          </aside>
        </form>
      }
    </section>
  `,
  styleUrl: './pay-dues.component.scss',
})
export class PayDuesComponent {
  private readonly endpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  protected readonly payer = (this.route.snapshot.data['payer'] ?? 'club') as PaymentPayable;
  protected readonly user = this.store.selectSignal(selectUser);

  protected readonly form = this.fb.nonNullable.group({
    method: ['paystack' as PaymentMethod],
    type: ['monthly_dues' as PaymentType],
    amount: [25_000, [Validators.required, Validators.min(1)]],
  });

  protected readonly paying = signal(false);
  protected readonly receipt = signal<Receipt | null>(null);

  protected readonly bank = BANK;
  protected readonly formatNaira = formatNaira;

  protected payerName(): string {
    const user = this.user();

    return user?.club?.name ?? user?.name ?? (this.payer === 'club' ? 'Your club' : 'Your account');
  }

  protected methodLabel(method: PaymentMethod): string {
    return PAYMENT_METHOD_LABELS[method];
  }

  protected typeLabel(): string {
    return PAYMENT_TYPE_LABELS[this.form.controls.type.value];
  }

  /** Naira in the field, kobo on the wire. */
  protected kobo(): number {
    return Math.round((this.form.controls.amount.value || 0) * 100);
  }

  protected pay(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const {method, type} = this.form.getRawValue();
    const dto = {
      payable_type: this.payer,
      type,
      amount: this.kobo(),
      method,
      payable_name: this.payerName(),
    };

    this.paying.set(true);

    if (method === 'paystack') {
      this.endpoint.initializePaystack(dto).subscribe({
        next: ({authorization_url, reference}) => {
          this.paying.set(false);
          this.receipt.set({method, reference, authorizationUrl: authorization_url, amount: dto.amount});
          this.notify('info', `Paystack checkout ready for ${formatNaira(dto.amount)}.`);
        },
        error: (err) => {
          this.paying.set(false);
          this.notify('error', err.error?.message ?? 'That payment could not be started.');
        },
      });

      return;
    }

    this.endpoint.createBankTransfer(dto).subscribe({
      next: (payment) => {
        this.paying.set(false);
        this.receipt.set({
          method,
          reference: payment.reference ?? '',
          authorizationUrl: null,
          amount: payment.amount,
        });
        this.notify('success', `Transfer ${payment.reference} is pending confirmation.`);
      },
      error: (err) => {
        this.paying.set(false);
        this.notify('error', err.error?.message ?? 'That payment could not be started.');
      },
    });
  }

  protected startOver(): void {
    this.receipt.set(null);
    this.form.reset({method: 'paystack', type: 'monthly_dues', amount: 25_000});
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
