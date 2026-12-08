import {AbstractControl, ValidationErrors, ValidatorFn} from '@angular/forms';

// Mirrors App\Rules\NigerianPhone on abcin-api exactly: 0 + 10 digits
// (08012345678) or +234 + 10 digits (+2348012345678), spaces/dashes
// stripped before checking. Returns {phoneIncomplete:true} or
// {phoneTooLong:true} so the template can show the right message.
export function nigerianPhone(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = (control.value ?? '').toString();
    if (!raw) {
      return null; // let `required` handle emptiness
    }

    const digits = raw.replace(/[\s-]/g, '');
    const isLocal = /^0\d{10}$/.test(digits);
    const isInternational = /^\+234\d{10}$/.test(digits);

    if (isLocal || isInternational) {
      return null;
    }

    const numericLength = digits.replace(/\D/g, '').length;
    const expected = digits.startsWith('+') ? 13 : 11;

    return numericLength < expected ? {phoneIncomplete: true} : {phoneTooLong: true};
  };
}

/** `08012345678` → `+2348012345678`. Already-+234 numbers pass through unchanged. */
export function normalizeNigerianPhone(value: string): string {
  const digits = value.replace(/[\s-]/g, '');

  return /^0\d{10}$/.test(digits) ? `+234${digits.slice(1)}` : digits;
}
