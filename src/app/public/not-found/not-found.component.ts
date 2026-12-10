import {Component} from '@angular/core';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * Catch-all for URLs that match no route. Lives outside the public layout
 * because the wildcard has to sit at the top level of the router — a `**`
 * inside PUBLIC_ROUTES would swallow `/auth/*`, `/admin/*` and the rest
 * before they are ever tried.
 */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <main class="not-found">
      <a class="not-found__brand" routerLink="/" aria-label="ABCIN home">
        <img src="images/abcin-logo.png" alt="" width="64" height="64" />
        <span>ABCIN</span>
      </a>

      <p class="not-found__code">404</p>
      <h1>We could not find that page</h1>
      <p class="not-found__lede">
        The link may be out of date, or the page may have moved. Everything else is still where
        you left it.
      </p>

      <div class="not-found__actions">
        <a class="not-found__cta" routerLink="/">Back to the home page</a>
        <a class="not-found__link" routerLink="/news">Read the latest news</a>
        <a class="not-found__link" routerLink="/tournaments">Browse tournaments</a>
      </div>
    </main>
  `,
  styles: `
    .not-found {
      display: grid;
      place-content: center;
      gap: 12px;
      min-height: 100vh;
      padding: 48px 24px;
      text-align: center;
      font-family: var(--abcin-font-family);
      color: var(--abcin-bg);
      background: var(--abcin-panel);
    }
    .not-found__brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-bottom: 20px;
      font-weight: 800;
      letter-spacing: .16em;
      color: var(--abcin-bg);
      text-decoration: none;
      text-transform: uppercase;
    }
    .not-found__code {
      margin: 0;
      font-size: clamp(4.5rem, 16vw, 9rem);
      font-weight: 800;
      line-height: 1;
      letter-spacing: -.06em;
      color: var(--abcin-brand);
    }
    h1 { margin: 0; font-size: clamp(1.5rem, 3vw, 2.25rem); letter-spacing: -.02em; }
    .not-found__lede { max-width: 46ch; margin: 0 auto; color: var(--abcin-bg-light); line-height: 1.6; }
    .not-found__actions { display: flex; flex-wrap: wrap; gap: 12px 20px; justify-content: center; margin-top: 18px; }
    .not-found__cta {
      padding: 12px 22px;
      border-radius: 999px;
      background: var(--abcin-brand);
      color: var(--abcin-white);
      font-weight: 700;
      text-decoration: none;
    }
    .not-found__link { align-self: center; color: var(--abcin-brand); font-weight: 700; text-decoration: none; }
    .not-found__cta:hover, .not-found__link:hover, .not-found__brand:hover { text-decoration: underline; }
  `,
})
export class NotFoundComponent {}
