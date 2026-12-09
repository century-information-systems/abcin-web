import {Component} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {NotificationsBellComponent} from '../shared/notifications-bell/notifications-bell.component';

/**
 * M11 admin shell — the Super Admin's rail (Clubs, Coordinators, Payments,
 * Reports, Audit Logs, Settings) plus the M12 notification bell above the work
 * area. Before this the /admin pages had no navigation between them at all.
 */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationsBellComponent],
  template: `
    <div class="shell">
      <aside class="side">
        <div class="side__brand">
          <span class="side__logo" aria-hidden="true">A</span>
          <div>
            <p class="side__eyebrow">ABCIN</p>
            <p class="side__title">Administration</p>
          </div>
        </div>

        <nav class="side__nav" aria-label="Administration">
          @for (link of links; track link.path) {
            <a
              class="side__link"
              [routerLink]="link.path"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{exact: false}"
            >
              {{ link.label }}
            </a>
          }
        </nav>

        <a class="side__site" routerLink="/">View public site →</a>
      </aside>

      <main class="stage">
        <div class="stage__bar">
          <span class="stage__role">Super Admin</span>
          <app-notifications-bell />
        </div>

        <router-outlet />
      </main>
    </div>
  `,
  styleUrl: './admin-shell.component.scss',
})
export class AdminShellComponent {
  protected readonly links = [
    {path: '/admin/clubs', label: 'Clubs'},
    {path: '/admin/players', label: 'Players'},
    {path: '/admin/coordinators', label: 'Coordinators'},
    {path: '/admin/payments', label: 'Payments'},
    {path: '/admin/reports', label: 'Reports'},
    {path: '/admin/audit-logs', label: 'Audit Logs'},
    {path: '/admin/settings', label: 'Settings'},
  ];
}
