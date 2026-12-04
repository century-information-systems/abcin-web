// Matches the Century Laravel conventions response envelope used by every
// ABCIN API endpoint: {success, message, data?, meta?}.
export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: ApiMeta;
}

/** Pagination info alongside a paginated `data` array. */
export interface ApiMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}
