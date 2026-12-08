import {Component} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {NotificationsBellComponent} from '../shared/notifications-bell/notifications-bell.component';

/**
 * M9/M10 portal shell — the plan's "Content Manager portal shell" with its own
 * sidebar (News, Rankings, Results, Tournaments). /content-manager replaces the
 * single placeholder page M8 originally mounted here. M12 puts the bell in the
 * thin bar above the work area, the same one the Super Admin portal uses.
 */
@Component({
  selector: 'app-content-manager-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationsBellComponent],
  template: `
    <div class="shell">
      <aside class="side">
        <div class="side__brand">
          <span class="side__logo" aria-hidden="true">A</span>
          <div>
            <p class="side__eyebrow">ABCIN</p>
            <p class="side__title">Content Manager</p>
          </div>
        </div>

        <nav class="side__nav" aria-label="Content manager">
          @for (link of links; track link.path) {
            <a
              class="side__link"
              [routerLink]="link.path"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{exact: false}"
            >
              {{ link.label }}
              @if (link.hint) {
                <span class="side__hint">{{ link.hint }}</span>
              }
            </a>
          }
        </nav>

        <a class="side__site" routerLink="/">View public site →</a>
      </aside>

      <main class="stage">
        <div class="stage__bar">
          <app-notifications-bell />
        </div>

        <router-outlet />
      </main>
    </div>
  `,
  styleUrl: './content-manager-shell.component.scss',
})
export class ContentManagerShellComponent {
  protected readonly links = [
    {path: 'news', label: 'News', hint: 'M8'},
    {path: 'rankings', label: 'Rankings'},
    {path: 'results', label: 'Results'},
    {path: 'tournaments', label: 'Tournaments'},
  ];
}
