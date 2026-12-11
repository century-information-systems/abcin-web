/**
 * Mirrors the API's password rule — `Password::min(8)->numbers()` in
 * RegisterRequest, RegisterExistingClubRequest, ChangePasswordRequest,
 * ResetPasswordRequest and UpdatePlayerAccountRequest on abcin-api.
 *
 * Kept as data (not a validator) so the password field can show the rules
 * on hover/focus and tick them off as the user types, without drifting
 * from what the server will actually accept.
 */
export interface PasswordRule {
  label: string;
  test: (value: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {label: 'At least 8 characters', test: (value) => value.length >= 8},
  {label: 'At least one number (0–9)', test: (value) => /\d/.test(value)},
];
