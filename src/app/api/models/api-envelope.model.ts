// Matches the Century Laravel conventions response envelope used by every
// ABCIN API endpoint: {success, message, data?}.
export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
}
