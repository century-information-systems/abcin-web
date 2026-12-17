import {Component, HostListener, computed, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {Router, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {ROLE_HOME} from '../auth/role';
import {selectIsAuthenticated, selectRole} from '../store/auth/auth.reducer';
import {NAV_IMPORTS} from '../shared/shared-imports';
import {TournamentV2Endpoint} from '../api/endpoints/tournament-v2.endpoint';
import {AdStripComponent} from './ads/ad-strip.component';

@Component({
  standalone: true,
  selector: 'app-public-layout',
  imports: [...NAV_IMPORTS, RouterOutlet, AdStripComponent],
  template: `
    <header class="site-header">
      <!-- Band 1 — utility strip: featured tournaments, "More", social -->
      <div class="strip">
        <nav class="strip__links" aria-label="Featured tournaments">
          @for (event of featuredLinks(); track event.id) {
            <a [routerLink]="['/tournaments', event.slug]">{{ event.name }}</a>
          }
        </nav>

        <div class="strip__end">
          <div class="more">
            <button
              type="button"
              class="more__button"
              aria-controls="header-more-menu"
              [attr.aria-expanded]="moreOpen()"
              (click)="toggleMore()"
            >
              More
              <svg class="more__caret" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9h12l-6 7z" fill="currentColor" />
              </svg>
            </button>

            @if (moreOpen()) {
              <div id="header-more-menu" class="more__menu">
                @for (link of moreLinks; track link.label) {
                  <a [routerLink]="link.path" [fragment]="link.fragment" (click)="closeOverlays()">
                    {{ link.label }}
                  </a>
                }

                @if (isAuthenticated()) {
                  <a [routerLink]="dashboardPath()" (click)="closeOverlays()">My dashboard</a>
                } @else {
                  <a routerLink="/auth/login" (click)="closeOverlays()">Sign in</a>
                }
              </div>
            }
          </div>

          <ul class="social" aria-label="ABCIN on social media">
            @for (network of socialLinks; track network.name) {
              <li>
                <a
                  [href]="network.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  [attr.aria-label]="network.name"
                  [attr.title]="network.name"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    @for (glyph of network.paths; track $index) {
                      <path [attr.d]="glyph.d" [attr.fill-rule]="glyph.rule ?? 'nonzero'" />
                    }
                  </svg>
                </a>
              </li>
            }
          </ul>
        </div>
      </div>

      <!-- Band 2 — masthead: crest, primary nav, search + menu -->
      <div class="masthead">
        <div class="masthead__inner">
          <a class="brand" routerLink="/" aria-label="ABCIN home">
            <img src="images/abcin-logo.png" alt="" width="71" height="71" />
          </a>

          <nav class="primary" aria-label="Primary navigation">
            @for (item of primaryNav; track item.label) {
              <a
                [routerLink]="item.path"
                routerLinkActive="is-active"
                [routerLinkActiveOptions]="{exact: item.exact ?? false}"
              >{{ item.label }}</a>
            }
          </nav>

          <div class="masthead__tools">
            @if (isAuthenticated()) {
              <a class="login" [routerLink]="dashboardPath()">My dashboard</a>
            } @else {
              <a class="login" routerLink="/auth/login">Login</a>
            }

            <button
              type="button"
              aria-label="Search"
              aria-controls="site-search"
              [attr.aria-expanded]="searchOpen()"
              (click)="toggleSearch()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2" />
                <path d="M15.6 15.6 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>

            <button
              type="button"
              [attr.aria-label]="menuOpen() ? 'Close menu' : 'Open menu'"
              aria-controls="site-menu"
              [attr.aria-expanded]="menuOpen()"
              (click)="toggleMenu()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 6h18M3 12h18M3 18h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>
          </div>
        </div>

        @if (searchOpen()) {
          <form id="site-search" class="search" (submit)="runSearch($event)">
            <input
              type="search"
              name="q"
              placeholder="Search news, players, tournaments"
              autocomplete="off"
              aria-label="Search ABCIN"
            />
            <button type="submit">Search</button>
          </form>
        }
      </div>

      <!-- Band 3 — live ticker -->
      <div class="ticker">
        <div class="ticker__inner">
          <span class="ticker__label">{{ liveTicker.label }}</span>
          <span class="ticker__badge">{{ liveTicker.badge }}</span>
          <span class="ticker__text">{{ liveTicker.text }}</span>
        </div>
      </div>
    </header>

    @if (menuOpen()) {
      <button type="button" class="scrim" aria-label="Close menu" (click)="closeOverlays()"></button>

      <aside id="site-menu" class="drawer" aria-label="Site menu">
        <button type="button" class="drawer__close" aria-label="Close menu" (click)="closeOverlays()">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </button>

        <h2>Explore</h2>
        @for (item of primaryNav; track item.label) {
          <a
            [routerLink]="item.path"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{exact: item.exact ?? false}"
            (click)="closeOverlays()"
          >{{ item.label }}</a>
        }

        <h2>Account</h2>
        @if (isAuthenticated()) {
          <a [routerLink]="dashboardPath()" (click)="closeOverlays()">My dashboard</a>
        } @else {
          <a routerLink="/auth/login" (click)="closeOverlays()">Sign in</a>
          <a routerLink="/auth/register" (click)="closeOverlays()">Player registration</a>
          <a routerLink="/auth/register-club" (click)="closeOverlays()">Club registration</a>
        }
      </aside>
    }

    <main>
      <router-outlet />
    </main>

    <!-- Paid strip advert on every public page; renders nothing until one is live. -->
    <app-ad-strip />

    <footer class="footer">
      <div class="footer__grid">
        @for (column of footerColumns; track column.heading) {
          <div class="footer__col">
            <h3>{{ column.heading }}</h3>
            @for (link of column.links; track link.label) {
              <a [routerLink]="link.path" [fragment]="link.fragment">{{ link.label }}</a>
            }
          </div>
        }

        <div class="footer__col">
          <h3>Conversations</h3>
          <ul class="footer__social">
            @for (network of socialLinks; track network.name) {
              <li>
                <a
                  [href]="network.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  [attr.aria-label]="network.name"
                  [attr.title]="network.name"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    @for (glyph of network.paths; track $index) {
                      <path [attr.d]="glyph.d" [attr.fill-rule]="glyph.rule ?? 'nonzero'" />
                    }
                  </svg>
                </a>
              </li>
            }
          </ul>
        </div>

        <div class="footer__col">
          <h3>HQ Contact</h3>
          <a href="mailto:info@abcin.org">info@abcin.org</a>
          <!-- TODO(M2): add the secretariat address and phone once supplied. -->
        </div>
      </div>

      <div class="footer__base">
        <div class="footer__marks">
          <img src="images/abcin-logo.png" alt="" width="34" height="34" />
          <strong>ABCIN</strong>
        </div>

        <p class="footer__affiliations">
          Affiliated with
          @for (affiliation of affiliationShortNames; track affiliation; let last = $last) {
            {{ affiliation }}{{ last ? '' : ', ' }}
          }
        </p>

        <nav class="footer__legal" aria-label="Legal">
          <a routerLink="/policies/terms">Terms &amp; conditions</a>
          <a routerLink="/policies/privacy">Privacy policy</a>
          <a routerLink="/policies/disclaimers">Disclaimers</a>
        </nav>

        <p class="footer__copy">© {{ year }} ABCIN. All rights reserved.</p>
      </div>
    </footer>
  `,
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent {
  private readonly router = inject(Router);
  private readonly store = inject(Store);
  private readonly tournamentEndpoint = inject(TournamentV2Endpoint);

  constructor() {
    this.tournamentEndpoint.publicList().subscribe({
      next: events => this.featuredLinks.set(events.filter(event => event.status === 'published').slice(0, 4)),
      error: () => this.featuredLinks.set([]),
    });
  }

  protected readonly moreOpen = signal(false);
  protected readonly searchOpen = signal(false);
  protected readonly menuOpen = signal(false);

  // A signed-in visitor on a public page (e.g. a club checking a tournament
  // before heading to their dashboard) gets a way back in, instead of
  // "Sign in" — they already are.
  protected readonly isAuthenticated = toSignal(this.store.select(selectIsAuthenticated), {
    initialValue: false,
  });
  private readonly role = toSignal(this.store.select(selectRole), {initialValue: null});
  protected readonly dashboardPath = computed(() => {
    const role = this.role();

    return role ? ROLE_HOME[role] : '/auth/login';
  });

  protected readonly year = new Date().getFullYear();

  // CR-14 — mirrors LandingPageComponent.affiliations' short names.
  protected readonly affiliationShortNames = ['BFN', 'BWF', 'Badminton Confederation of Africa'];

  // Footer columns per the M2 spec: Quick Links, Platforms, Conversations,
  // HQ Contact. TODO(M2): confirm labels against the client's content plan.
  protected readonly footerColumns: {
    heading: string;
    links: {label: string; path: string; fragment?: string}[];
  }[] = [
    {
      heading: 'Quick links',
      links: [
        {label: 'Home', path: '/'},
        {label: 'About Us', path: '/about'},
        {label: 'News', path: '/news'},
        {label: 'Gallery', path: '/gallery'},
        {label: 'Tournaments', path: '/tournaments'},
        {label: 'Clubs', path: '/clubs'},
        {label: 'Leadership', path: '/leadership'},
        {label: 'Players', path: '/players'},
        {label: 'Rankings', path: '/ranking'},
        {label: 'Video highlights', path: '/highlights'},
      ],
    },
    {
      heading: 'Platforms',
      links: [
        {label: 'Player registration', path: '/auth/register'},
        // Was pointing at the player form, so a club landing on it could not
        // submit a club record at all.
        {label: 'Club registration', path: '/auth/register-club'},
        {label: 'Calendar', path: '/calendar'},
        {label: 'Tournaments', path: '/tournaments'},
      ],
    },
  ];

  protected readonly featuredLinks = signal<{id: number; slug: string; name: string}[]>([]);

  protected readonly primaryNav = [
    {label: 'Home', path: '/', exact: true},
    {label: 'About Us', path: '/about'},
    {label: 'Gallery', path: '/gallery'},
    {label: 'Clubs', path: '/clubs'},
    {label: 'Players', path: '/players'},
    {label: 'Ranking', path: '/ranking'},
    {label: 'Calendar', path: '/calendar'},
    {label: 'Tournaments', path: '/tournaments'},
  ];

  protected readonly moreLinks = [
    {label: 'About Us', path: '/about'},
    {label: 'News', path: '/news'},
    {label: 'Gallery', path: '/gallery'},
    {label: 'Clubs', path: '/clubs'},
    {label: 'Leadership', path: '/leadership'},
    {label: 'Tournaments', path: '/tournaments'},
    {label: 'Rankings', path: '/', fragment: 'rankings'},
  ];

  // Glyphs are inlined SVG (no icon library in the project) so each network
  // keeps its recognisable silhouette at 15px.
  protected readonly socialLinks = [
    {
      name: 'ABCIN on Facebook',
      url: 'https://facebook.com',
      paths: [
        {
          d: 'M13.4 21v-7.4h2.5l.4-2.9h-2.9V8.9c0-.8.2-1.4 1.4-1.4h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.5v2.9h2.5V21h3.4z',
        },
      ],
    },
    {
      name: 'ABCIN on Twitter',
      url: 'https://twitter.com',
      paths: [
        {
          d: 'M21.5 6.3c-.7.3-1.4.5-2.2.6.8-.5 1.4-1.3 1.7-2.2-.8.5-1.6.8-2.5 1a3.9 3.9 0 0 0-6.6 3.5 11 11 0 0 1-8-4 3.9 3.9 0 0 0 1.2 5.2c-.6 0-1.2-.2-1.7-.5 0 1.9 1.3 3.5 3.1 3.9-.6.2-1.2.2-1.7.1a3.9 3.9 0 0 0 3.6 2.7A7.9 7.9 0 0 1 2 18.6a11 11 0 0 0 6 1.7c7.2 0 11.1-6 11.1-11.1v-.5c.8-.5 1.4-1.1 2.4-1.4z',
        },
      ],
    },
    {
      name: 'ABCIN on Instagram',
      url: 'https://instagram.com',
      paths: [
        {
          d: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H8z',
          rule: 'evenodd',
        },
        {
          d: 'M12 7.6a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 0 1 0-8.8zm0 2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z',
          rule: 'evenodd',
        },
        {d: 'M17.4 6.1a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z'},
      ],
    },
    {
      name: 'ABCIN on YouTube',
      url: 'https://youtube.com',
      paths: [
        {
          d: 'M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15.2V8.8L15.5 12 10 15.2z',
          rule: 'evenodd',
        },
      ],
    },
    {
      name: 'ABCIN on TikTok',
      url: 'https://tiktok.com',
      paths: [
        {
          d: 'M16.6 3h-2.9v11.7a2.4 2.4 0 1 1-2.4-2.4c.3 0 .5 0 .8.1V9.4a5.3 5.3 0 1 0 4.5 5.2V8.9a5.7 5.7 0 0 0 3.3 1.1V7.1a3.3 3.3 0 0 1-3.3-3.3V3z',
        },
      ],
    },
  ];

  // TODO(M2): drive from the live-scores endpoint instead of a literal.
  protected readonly liveTicker = {
    label: 'LIVE:',
    badge: 'Super 300',
    text: 'ABCIN Festival Championship',
  };

  protected toggleMore(): void {
    this.moreOpen.update((open) => !open);
  }

  protected toggleSearch(): void {
    this.searchOpen.update((open) => !open);
    this.moreOpen.set(false);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
    this.moreOpen.set(false);
  }

  // Escape closes whichever header overlay is open. Declared as a host
  // listener rather than a template binding so no element needs to be
  // focusable just to catch a document-level key.
  @HostListener('document:keydown.escape')
  protected closeOverlays(): void {
    this.moreOpen.set(false);
    this.menuOpen.set(false);
  }

  protected runSearch(event: Event): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const term = new FormData(form).get('q')?.toString().trim() ?? '';
    this.searchOpen.set(false);
    void this.router.navigate(['/news'], term ? {queryParams: {q: term}} : {});
  }
}
