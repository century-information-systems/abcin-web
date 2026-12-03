import {Component} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {NAV_IMPORTS} from '../shared/shared-imports';

@Component({
  standalone: true,
  selector: 'app-public-layout',
  imports: [...NAV_IMPORTS, RouterOutlet],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/" aria-label="ABCIN home">
        <span class="brand-mark">A</span>
        <span>ABCIN</span>
      </a>

      <nav aria-label="Primary navigation">
        <a routerLink="/" fragment="news">News</a>
        <a routerLink="/" fragment="rankings">Rankings</a>
        <a routerLink="/" fragment="tournaments">Tournaments</a>
        <a routerLink="/news">More</a>
      </nav>

      <button
        class="menu-toggle"
        type="button"
        aria-controls="mobile-menu"
        [attr.aria-expanded]="mobileMenuOpen"
        [attr.aria-label]="mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'"
        (click)="mobileMenuOpen = !mobileMenuOpen"
      >
        {{ mobileMenuOpen ? 'Close' : 'Menu' }}
      </button>

      <div class="actions">
        <a class="text-link" routerLink="/auth/login">Sign in</a>
        <a class="register-link" routerLink="/auth/register">Register</a>
      </div>

      <nav id="mobile-menu" class="mobile-menu" aria-label="Mobile navigation" [hidden]="!mobileMenuOpen">
        <a routerLink="/" fragment="news" (click)="closeMobileMenu()">News</a>
        <a routerLink="/" fragment="rankings" (click)="closeMobileMenu()">Rankings</a>
        <a routerLink="/" fragment="tournaments" (click)="closeMobileMenu()">Tournaments</a>
        <a routerLink="/news" (click)="closeMobileMenu()">All news</a>
        <a routerLink="/auth/login" (click)="closeMobileMenu()">Sign in</a>
        <a class="register-link" routerLink="/auth/register" (click)="closeMobileMenu()">Register</a>
      </nav>
    </header>

    <main>
      <router-outlet />
    </main>

    <footer>
      <div class="footer-brand">
        <span class="brand-mark">A</span>
        <strong>ABCIN</strong>
        <p>Advancing badminton across Nigeria.</p>
      </div>
      <div>
        <strong>Quick Links</strong>
        <a routerLink="/">Home</a>
        <a routerLink="/news">News</a>
        <a routerLink="/" fragment="tournaments">Tournaments</a>
      </div>
      <div>
        <strong>Platforms</strong>
        <a routerLink="/auth/register">Club Registration</a>
        <a routerLink="/auth/register">Player Registration</a>
      </div>
      <div>
        <strong>HQ Contact</strong>
        <a href="mailto:info@abcin.org">info@abcin.org</a>
      </div>
    </footer>
  `,
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent {
  protected mobileMenuOpen = false;

  protected closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }
}
