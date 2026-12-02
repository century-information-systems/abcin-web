import {AbstractControl, ValidationErrors, ValidatorFn} from '@angular/forms';

// Compares two sibling controls on a FormGroup; attach as a group-level validator.
export function passwordsMatch(passwordKey: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey)?.value;
    const confirmation = group.get(confirmKey)?.value;

    return password && confirmation && password !== confirmation ? {passwordMismatch: true} : null;
  };
}
