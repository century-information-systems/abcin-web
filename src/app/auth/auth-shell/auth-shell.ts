import {Component, input} from '@angular/core';
import {RouterLink} from '@angular/router';

/**
 * Split auth layout from the design: a blurred badminton photo on the left and
 * the tabbed form area on the right.
 *
 * The left panel is fully projected (`[hero]`) because each screen tells its
 * own story there — Club Registration pitches the process, while the
 * verification screen has no panel at all and sets `bare`.
 */
@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="auth" [class.auth--bare]="bare()">
      @if (!bare()) {
        <aside class="auth__aside">
          <ng-content select="[hero]" />
        </aside>
      }

      <main class="auth__main">
        <header class="auth__bar">
          <a class="auth__exit" routerLink="/" aria-label="Back to the ABCIN homepage">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M15 5 5 15M5 5l10 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
          </a>
        </header>

        <div class="auth__body">
          <ng-content />
        </div>
      </main>
    </section>
  `,
  styleUrl: './auth-shell.scss',
})
export class AuthShellComponent {
  /** Full-width layout with no hero panel (the verification screen). */
  readonly bare = input(false);
}
