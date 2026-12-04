import {Component, input} from '@angular/core';
import {AuthTab, AuthTabs} from '../auth-tabs/auth-tabs';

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
  imports: [AuthTabs],
  template: `
    <section class="auth" [class.auth--bare]="bare()">
      @if (!bare()) {
        <aside class="auth__aside">
          <ng-content select="[hero]" />
        </aside>
      }

      <main class="auth__main">
        <header class="auth__bar">
          <app-auth-tabs [active]="active()" />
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
  /** Tab to highlight; null on screens that belong to no single tab. */
  readonly active = input<AuthTab | null>(null);

  /** Full-width layout with no hero panel (the verification screen). */
  readonly bare = input(false);
}
