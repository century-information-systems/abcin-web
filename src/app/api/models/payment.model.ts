// Mirrors App\Http\Resources\PaymentResource on abcin-api. Three money
// flows share one resource: club_registration/club_renewal (Club pays
// ABCIN a fixed amount) and player_dues (Player pays a specific club's own
// dues_amount_kobo — a dual-club player pays each club separately).
// Paystack is the only method; bank_transfer stays as a type only for any
// historical row — nothing creates one anymore.
export type PaymentType = 'club_registration' | 'club_renewal' | 'player_dues' | 'event_fee';
export type PaymentMethod = 'paystack' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'completed' | 'failed';

export interface PaymentResource {
  id: number;
  type: PaymentType;
  amount: number; // kobo — never a float; format with CurrencyPipe after dividing by 100
  method: PaymentMethod;
  status: PaymentStatus;
  paystack_reference: string | null;
  // The slot this payment occupies — 'once', a year, or 'YYYY-MM'/'YYYY-Qn'
  // for monthly/quarterly dues. Format with periodLabel() below for display.
  period: string | null;
  club: {id: number; name: string};
  payable: {type: 'club' | 'player'; id: number; name: string; email: string | null; phone: string | null};
  has_certificate: boolean;
  confirmed_by: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface PaymentSummary {
  total_revenue: number; // kobo
  pending_payments: number;
  pending_amount: number; // kobo
  this_month: number; // kobo
  revenue_by_type: {club_registration: number; club_renewal: number; player_dues: number}; // kobo
  revenue_by_month: {period: string; amount: number}[]; // last 12 months, kobo
}

export interface ListPaymentsParams {
  status?: PaymentStatus | '';
  method?: PaymentMethod | '';
  type?: PaymentType | '';
  club_id?: number;
  search?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

/** Turns a raw `period` (slot_key) into something a human reads: "2027", "Dec 2026", "Q4 2026", "One-time". */
export function periodLabel(period: string | null): string {
  if (!period) {
    return '—';
  }

  if (period === 'once') {
    return 'One-time';
  }

  const monthMatch = /^(\d{4})-(\d{2})$/.exec(period);
  if (monthMatch) {
    const date = new Date(Number(monthMatch[1]), Number(monthMatch[2]) - 1, 1);
    return date.toLocaleDateString('en-GB', {month: 'short', year: 'numeric'});
  }

  const quarterMatch = /^(\d{4})-Q(\d)$/.exec(period);
  if (quarterMatch) {
    return `Q${quarterMatch[2]} ${quarterMatch[1]}`;
  }

  return period;
}

export function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
