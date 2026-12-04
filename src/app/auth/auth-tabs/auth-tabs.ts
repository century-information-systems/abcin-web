import {Component, input} from '@angular/core';
import {NAV_IMPORTS} from '../../shared/shared-imports';

export type AuthTab = 'login' | 'club' | 'player';

/**
 * The Login / Club Registration / Player Registration switch that sits at the
 * top of every auth screen. Kept as its own component because three different
 * layouts (split-panel registration, full-width verification page, the older
 * M1 forms) all render the same strip.
 */
@Component({
  selector: 'app-auth-tabs',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <nav class="tabs" aria-label="Account">
      @for (tab of tabs; track tab.id) {
        <a
          class="tabs__item"
          [class.is-active]="active() === tab.id"
          [routerLink]="tab.path"
          [attr.aria-current]="active() === tab.id ? 'page' : null"
          >{{ tab.label }}</a
        >
      }
    </nav>
  `,
  styleUrl: './auth-tabs.scss',
})
export class AuthTabs {
  /** Which tab is the current page; leave null where no tab is the topic. */
  readonly active = input<AuthTab | null>(null);

  // Club registration is its own page (it collects the club record), so the
  // tab links straight there instead of to /auth/register?type=club.
  protected readonly tabs = [
    {id: 'login', label: 'Login', path: '/auth/login'},
    {id: 'club', label: 'Club Registration', path: '/auth/register-club'},
    {id: 'player', label: 'Player Registration', path: '/auth/register'},
  ] as const;
}
