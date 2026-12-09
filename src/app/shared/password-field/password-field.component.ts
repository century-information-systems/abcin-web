import {Component, forwardRef, input, signal} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';

/**
 * CR-3 — a password input with a show/hide toggle, usable anywhere a
 * plain `<input type="password" formControlName="...">` was: it's a
 * ControlValueAccessor, so `formControlName`/`[formControl]` bind to it
 * exactly the same way, with no change to the surrounding form group.
 */
@Component({
  selector: 'app-password-field',
  standalone: true,
  template: `
    <span class="password-field">
      <input
        [type]="visible() ? 'text' : 'password'"
        [placeholder]="placeholder()"
        [autocomplete]="autocomplete()"
        [disabled]="disabled()"
        [value]="value"
        (input)="onInput($event)"
        (blur)="onTouched()"
      />
      <button
        type="button"
        class="password-field__toggle"
        [attr.aria-label]="visible() ? 'Hide password' : 'Show password'"
        [attr.aria-pressed]="visible()"
        (click)="visible.set(!visible())"
      >
        @if (visible()) {
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2.5 10s2.8-5.5 7.5-5.5S17.5 10 17.5 10s-2.8 5.5-7.5 5.5S2.5 10 2.5 10Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.25" stroke="currentColor" stroke-width="1.4"/></svg>
        } @else {
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2.5 10s2.8-5.5 7.5-5.5S17.5 10 17.5 10s-2.8 5.5-7.5 5.5S2.5 10 2.5 10Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.25" stroke="currentColor" stroke-width="1.4"/><path d="M3 17 17 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        }
      </button>
    </span>
  `,
  styles: `
    /*
     * Style encapsulation means the host form's global input rules
     * (auth-shell.scss / clubs-management.component.scss) never reach
     * into this component's own view — duplicate the same look here,
     * sourced from the same tokens, so this input matches every other one.
     */
    .password-field { position: relative; display: block; }
    .password-field input {
      width: 100%;
      padding: 0.625rem 2.5rem 0.625rem 0.75rem;
      border: 1px solid #d1d5db;
      border-radius: var(--abcin-radius-sm);
      font-size: var(--abcin-font-size-base);
      font-family: inherit;
    }
    .password-field input:focus {
      outline: 2px solid var(--abcin-brand);
      outline-offset: 1px;
    }
    .password-field__toggle {
      position: absolute;
      top: 50%;
      right: 0.65rem;
      transform: translateY(-50%);
      display: grid;
      place-items: center;
      width: 1.5rem;
      height: 1.5rem;
      padding: 0;
      border: 0;
      background: none;
      color: #6b7280;
      cursor: pointer;
    }
    .password-field__toggle:hover { color: #374151; }
    .password-field__toggle svg { width: 1.1rem; height: 1.1rem; }
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PasswordFieldComponent),
      multi: true,
    },
  ],
})
export class PasswordFieldComponent implements ControlValueAccessor {
  readonly placeholder = input('');
  readonly autocomplete = input('current-password');

  protected readonly visible = signal(false);
  protected readonly disabled = signal(false);
  protected value = '';

  private onChange: (value: string) => void = (): void => undefined;
  protected onTouched: () => void = (): void => undefined;

  writeValue(value: string): void {
    this.value = value ?? '';
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected onInput(event: Event): void {
    this.value = (event.target as HTMLInputElement).value;
    this.onChange(this.value);
  }
}
