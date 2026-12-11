import {Component, forwardRef, input, signal} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {PASSWORD_RULES} from '../validators/password-rules';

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
        [value]="value()"
        [attr.aria-describedby]="rulesId"
        (input)="onInput($event)"
        (blur)="onTouched()"
      />

      <!-- Shown on hover and while the field has focus (see :hover /
           :focus-within below); each rule ticks off as it is satisfied. -->
      <span class="password-field__rules" [id]="rulesId" role="note">
        <span class="password-field__rules-title">Your password needs</span>
        @for (rule of rules; track rule.label) {
          <span class="password-field__rule" [class.is-met]="rule.test(value())">
            <span class="password-field__dot" aria-hidden="true"></span>
            {{ rule.label }}
          </span>
        }
      </span>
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

    /*
     * Rules popover. Hidden until the field is hovered or focused, and
     * pointer-events:none so it can never sit between the pointer and the
     * input it belongs to.
     */
    .password-field__rules {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      z-index: 20;
      display: grid;
      gap: 0.35rem;
      min-width: 15rem;
      padding: 0.75rem 0.9rem;
      border: 1px solid #1f2937;
      border-radius: var(--abcin-radius-sm);
      background: #111827;
      box-shadow: 0 14px 30px rgb(17 24 39 / 24%);
      color: #e5e7eb;
      font-size: 0.78rem;
      pointer-events: none;
      opacity: 0;
      visibility: hidden;
      transform: translateY(-4px);
      transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s;
    }
    .password-field:hover .password-field__rules,
    .password-field:focus-within .password-field__rules {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
    }
    .password-field__rules-title {
      color: #9ca3af;
      font-size: 0.66rem;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .password-field__rule {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      line-height: 1.35;
    }
    .password-field__dot {
      flex: 0 0 auto;
      width: 0.5rem;
      height: 0.5rem;
      border: 1px solid #6b7280;
      border-radius: 50%;
    }
    .password-field__rule.is-met { color: #86efac; }
    .password-field__rule.is-met .password-field__dot {
      border-color: #22c55e;
      background: #22c55e;
    }

    @media (prefers-reduced-motion: reduce) {
      .password-field__rules { transition: none; }
    }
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

  // Unique per instance so aria-describedby points at this field's own rules.
  private static nextId = 0;
  protected readonly rulesId = `password-rules-${++PasswordFieldComponent.nextId}`;
  protected readonly rules = PASSWORD_RULES;

  protected readonly visible = signal(false);
  protected readonly disabled = signal(false);
  /** Signal, not a plain field: the rules tick off as the user types. */
  protected readonly value = signal('');

  private onChange: (value: string) => void = (): void => undefined;
  protected onTouched: () => void = (): void => undefined;

  writeValue(value: string): void {
    this.value.set(value ?? '');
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
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
  }
}
