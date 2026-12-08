// Mirrors App\Http\Resources\PaymentResource on abcin-api. Three money
// flows share one resource: club_registration/club_renewal (Club pays
// ABCIN a fixed amount) and player_dues (Player pays a specific club's own
// dues_amount_kobo — a dual-club player pays each club separately).
// Paystack is the only method; bank_transfer stays as a type only for any
// historical row — nothing creates one anymore.
export type PaymentType = 'club_registration' | 'club_renewal' | 'player_dues' | 'event_fee';
export type PaymentMethod = 'paystack' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'completed' | 'failed';
export type DuesCadence = 'monthly' | 'yearly';

export interface PaymentResource {
  id: number;
  type: PaymentType;
  amount: number; // kobo — never a float; format with CurrencyPipe after dividing by 100
  method: PaymentMethod;
  status: PaymentStatus;
  paystack_reference: string | null;
  club: {id: number; name: string};
  payable: {type: 'club' | 'player'; id: number; name: string};
  has_certificate: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface PaymentSummary {
  total_revenue: number; // kobo
  pending_payments: number;
  this_month: number; // kobo
}

export interface ListPaymentsParams {
  status?: PaymentStatus | '';
  method?: PaymentMethod | '';
  type?: PaymentType | '';
  club_id?: number;
  page?: number;
  per_page?: number;
}

export function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
