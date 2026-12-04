// Matches the Century Laravel conventions response envelope used by every
// ABCIN API endpoint: {success, message, data?}. Paginated endpoints add
// `meta` alongside the page of items.
export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}
