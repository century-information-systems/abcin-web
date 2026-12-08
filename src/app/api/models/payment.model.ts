/**
 * M7 payments. Amounts are integers in kobo end to end — the plan's DoD asks
 * for that so no floating-point rounding creeps into money — and are only
 * turned into naira at render time via formatNaira().
 */

export type PaymentPayable = 'club' | 'player';
export type PaymentType = 'monthly_dues' | 'event_fee';
export type PaymentMethod = 'paystack' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'completed' | 'failed';

export interface PaymentResource {
  id: number;
  payable_type: PaymentPayable;
  payable_name: string;
  type: PaymentType;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  created_at: string;
}

export interface PaymentSummary {
  total_revenue: number;
  pending_amount: number;
  pending_count: number;
  this_month: number;
}

export interface ListPaymentsParams {
  search?: string;
  status?: PaymentStatus | '';
  method?: PaymentMethod | '';
}

export interface InitializePaymentDto {
  payable_type: PaymentPayable;
  type: PaymentType;
  amount: number;
  method: PaymentMethod;
  /**
   * Fixture-only: the real API takes the payer from the authenticated token,
   * never from the request body.
   */
  payable_name?: string;
}

export interface PaystackInit {
  authorization_url: string;
  reference: string;
}

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  monthly_dues: 'Monthly dues',
  event_fee: 'Event fee',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  paystack: 'Paystack',
  bank_transfer: 'Bank transfer',
};

export const PAYMENT_STATUSES: PaymentStatus[] = ['pending', 'completed', 'failed'];

/** ₦1 = 100 kobo, formatted only when rendered. */
export function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
