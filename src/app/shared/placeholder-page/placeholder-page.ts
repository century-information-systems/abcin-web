import {Component, inject} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {map} from 'rxjs';
import {NAV_IMPORTS} from '../shared-imports';

// Reserved for the last few sections of the M-plan that have no page yet.
// The copy is written for visitors, not for the team: this is served to the
// public, so it says the section is coming rather than that it is scaffolded.
@Component({
  selector: 'app-placeholder-page',
  imports: [...NAV_IMPORTS],
  template: `
    <div class="placeholder-page">
      <p class="eyebrow">ABCIN</p>
      <h1>{{ title() }}</h1>
      <p class="lede">
        This section is being prepared and will be published here shortly. In the meantime, the
        latest news, tournament draws and world rankings are all live.
      </p>
      <div class="links">
        <a routerLink="/news">Latest news</a>
        <a routerLink="/tournaments">Tournaments</a>
        <a routerLink="/ranking">World rankings</a>
      </div>
    </div>
  `,
  styles: [
    `
      .placeholder-page {
        max-width: 720px;
        margin: 0 auto;
        padding: 96px 24px;
        font-family: var(--abcin-font-family);
        color: var(--abcin-bg);
      }
      .eyebrow {
        color: var(--abcin-brand);
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      h1 {
        font-size: clamp(2rem, 5vw, 3rem);
        letter-spacing: -0.03em;
      }
      .lede {
        color: var(--abcin-bg-light);
        line-height: 1.65;
        font-size: var(--abcin-font-size-lg);
      }
      .links {
        display: flex;
        flex-wrap: wrap;
        gap: 12px 24px;
        margin-top: 28px;
      }
      .links a {
        color: var(--abcin-brand);
        font-weight: 700;
        text-decoration: none;
      }
      .links a:hover {
        text-decoration: underline;
      }
    `,
  ],
})
export class PlaceholderPage {
  private readonly route = inject(ActivatedRoute);

  protected readonly title = toSignal(
    this.route.data.pipe(map((data) => (data['title'] as string) ?? 'ABCIN')),
    {initialValue: 'ABCIN'},
  );
}
