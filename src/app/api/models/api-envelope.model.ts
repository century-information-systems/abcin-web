// Matches the Century Laravel conventions response envelope used by every
// ABCIN API endpoint: {success, message, data?}. Paginated endpoints add
// `meta` alongside the page of items.
export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
  // Local dev only — the plaintext OTP code, on /auth/register and
  // /auth/otp/resend, so the verify form can prefill it instead of a dev
  // digging through mail logs. Always absent outside app()->environment('local').
  dev_otp?: string;
}

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}
