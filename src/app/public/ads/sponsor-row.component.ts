import {Component, computed, inject} from '@angular/core';
import {AdImageComponent} from './ad-image.component';
import {AdService} from './ad.service';

/** Up to this many logos sit still in a grid; more than this scroll slowly. */
const STATIC_LIMIT = 6;

/**
 * "Our Sponsors" on the landing page: the sponsor logos as a row of
 * clickable tiles (400 × 200 uploads shown at 200 × 100). Up to 6 stay
 * still; with more, the row scrolls slowly and pauses on hover. Visitors who
 * ask for reduced motion always get the still grid. Renders nothing when no
 * sponsor is live.
 */
@Component({
  selector: 'app-sponsor-row',
  standalone: true,
  imports: [AdImageComponent],
  template: `
    @if (ads().length) {
      <section class="sponsors" aria-labelledby="sponsors-title">
        <p class="sponsors__eyebrow">Advertisement</p>
        <h2 id="sponsors-title">Our Sponsors</h2>

        <div class="sponsors__viewport" [class.is-marquee]="marquee()">
          <ul class="sponsors__track">
            @for (ad of ads(); track ad.id) {
              <li class="sponsors__item">
                <app-ad-image [ad]="ad" fit="contain" />
              </li>
            }
            @if (marquee()) {
              <!-- A second copy so the scroll loops without a gap; hidden from assistive tech and the tab order. -->
              @for (ad of ads(); track ad.id) {
                <li class="sponsors__item" aria-hidden="true" inert>
                  <app-ad-image [ad]="ad" fit="contain" />
                </li>
              }
            }
          </ul>
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .sponsors {
      padding: 56px 5vw;
      background: var(--abcin-white, #fff);
      text-align: center;
    }

    .sponsors__eyebrow {
      margin: 0 0 6px;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
    }

    h2 {
      margin: 0 0 28px;
      font-size: clamp(1.4rem, 3vw, 1.9rem);
      font-weight: 800;
      color: var(--abcin-bg);
    }

    .sponsors__viewport {
      max-width: 1100px;
      margin: 0 auto;
      overflow: hidden;
    }

    .sponsors__track {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 24px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    /* A 2:1 tile, the shape of the upload. */
    .sponsors__item {
      flex: 0 0 auto;
      width: 200px;
      aspect-ratio: 2 / 1;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
    }

    .sponsors__viewport.is-marquee .sponsors__track {
      flex-wrap: nowrap;
      justify-content: flex-start;
      width: max-content;
      animation: sponsors-scroll 40s linear infinite;
    }

    .sponsors__viewport.is-marquee:hover .sponsors__track,
    .sponsors__viewport.is-marquee:focus-within .sponsors__track {
      animation-play-state: paused;
    }

    @keyframes sponsors-scroll {
      to {
        transform: translateX(calc(-50% - 12px));
      }
    }

    @media (max-width: 639px) {
      .sponsors__item {
        width: 150px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .sponsors__viewport.is-marquee .sponsors__track {
        animation: none;
        flex-wrap: wrap;
        justify-content: center;
        width: auto;
      }

      /* The looping copy is only needed while scrolling. */
      .sponsors__item[inert] {
        display: none;
      }
    }
  `,
})
export class SponsorRowComponent {
  protected readonly ads = inject(AdService).list('sponsor_logo');
  protected readonly marquee = computed(() => this.ads().length > STATIC_LIMIT);
}
