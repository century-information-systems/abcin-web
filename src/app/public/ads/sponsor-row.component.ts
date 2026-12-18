import {Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild} from '@angular/core';
import {AdImageComponent} from './ad-image.component';
import {AdService} from './ad.service';

/** Tile width and gap, matching the styles below. */
const TILE_WIDTH = 220;
const GAP = 24;
/** The most logos that sit still in one row; more than this always roll. */
const STATIC_LIMIT = 5;
/** Continuous scroll time per logo, so a long row moves at the same speed as a short one. */
const SECONDS_PER_LOGO = 3;
/** Phones show one logo at a time and move to the next after this long. */
const PHONE_STEP_MS = 2500;
/** Matches the slide transition in the styles below. */
const PHONE_SLIDE_MS = 450;
const PHONE_QUERY = '(max-width: 639px)';

/**
 * "Our Sponsors" on the landing page: the sponsor logos as clickable tiles
 * (400 × 200 uploads shown at 220 × 110).
 *
 * - Wider screens: up to 5 logos sit still, centred. With more than 5, or
 *   more than fit on one line, the row scrolls continuously and pauses on
 *   hover.
 * - Phones: one logo per view, sliding to the next every few seconds.
 * - Reduced motion: never moves; the logos wrap into a still grid.
 *
 * Shows a skeleton while the advert list loads, and nothing when no sponsor
 * is live.
 */
@Component({
  selector: 'app-sponsor-row',
  standalone: true,
  imports: [AdImageComponent],
  template: `
    @if (loading()) {
      <section class="sponsors" aria-hidden="true">
        <p class="sponsors__eyebrow">Advertisement</p>
        <h2>Our Sponsors</h2>
        <ul class="sponsors__track sponsors__track--skeleton">
          @for (slot of skeletonSlots; track slot) {
            <li class="sponsors__item ad-skeleton"></li>
          }
        </ul>
      </section>
    } @else if (ads().length) {
      <section class="sponsors" aria-labelledby="sponsors-title">
        <p class="sponsors__eyebrow">Advertisement</p>
        <h2 id="sponsors-title">Our Sponsors</h2>

        <div
          #viewport
          class="sponsors__viewport"
          [class.is-marquee]="mode() === 'marquee'"
          [class.is-stepper]="mode() === 'stepper'"
        >
          <ul
            class="sponsors__track"
            [class.is-animating]="stepAnimating()"
            [style.animation-duration.s]="ads().length * SECONDS_PER_LOGO"
            [style.transform]="mode() === 'stepper' ? 'translateX(' + -step() * (viewportWidth() + GAP) + 'px)' : null"
          >
            @for (ad of ads(); track ad.id) {
              <li class="sponsors__item">
                <app-ad-image [ad]="ad" fit="contain" />
              </li>
            }
            @if (mode() === 'marquee') {
              <!-- A second copy so the scroll loops without a gap; hidden from assistive tech and the tab order. -->
              @for (ad of ads(); track ad.id) {
                <li class="sponsors__item" aria-hidden="true" inert>
                  <app-ad-image [ad]="ad" fit="contain" />
                </li>
              }
            } @else if (mode() === 'stepper') {
              <!-- The first logo again, so the last step slides on to it before snapping back to the start. -->
              <li class="sponsors__item" aria-hidden="true" inert>
                <app-ad-image [ad]="ads()[0]" fit="contain" />
              </li>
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
      padding: 40px 5vw;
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
      margin: 0 0 24px;
      font-size: clamp(1.4rem, 3vw, 1.9rem);
      font-weight: 800;
      color: var(--abcin-bg);
    }

    .sponsors__viewport {
      max-width: 1200px;
      margin: 0 auto;
      overflow: hidden;
    }

    .sponsors__track {
      display: flex;
      flex-wrap: nowrap;
      justify-content: center;
      gap: 24px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    /* A 2:1 tile, the shape of the upload. */
    .sponsors__item {
      flex: 0 0 auto;
      width: 220px;
      aspect-ratio: 2 / 1;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
    }

    .sponsors__item.ad-skeleton {
      border-color: transparent;
    }

    /* Wider screens, too many logos: one continuous loop. */
    .sponsors__viewport.is-marquee .sponsors__track {
      justify-content: flex-start;
      width: max-content;
      animation: sponsors-scroll linear infinite;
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
      /* Phones: one tile fills a narrow viewport; the stepper moves the track. */
      .sponsors__viewport {
        max-width: 280px;
      }

      .sponsors__viewport.is-stepper .sponsors__track {
        justify-content: flex-start;
      }

      .sponsors__viewport .sponsors__item {
        flex: 0 0 100%;
        width: 100%;
      }

      .sponsors__track.is-animating {
        transition: transform 0.45s ease;
      }

      /* The skeleton shows a single tile on phones. */
      .sponsors__track--skeleton {
        max-width: 280px;
        margin: 0 auto;
      }

      .sponsors__track--skeleton .sponsors__item {
        flex: 0 0 100%;
      }

      .sponsors__track--skeleton .sponsors__item + .sponsors__item {
        display: none;
      }
    }

    @media (min-width: 640px) {
      .sponsors__track--skeleton {
        max-width: 1200px;
        margin: 0 auto;
        overflow: hidden;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .sponsors__viewport .sponsors__track {
        animation: none;
        flex-wrap: wrap;
        justify-content: center;
        width: auto;
        transform: none !important;
      }

      /* The looping copies are only needed while moving. */
      .sponsors__item[inert] {
        display: none;
      }
    }
  `,
})
export class SponsorRowComponent {
  private readonly adService = inject(AdService);
  protected readonly ads = this.adService.list('sponsor_logo');
  protected readonly loading = this.adService.loading;

  protected readonly SECONDS_PER_LOGO = SECONDS_PER_LOGO;
  protected readonly GAP = GAP;
  protected readonly skeletonSlots = [1, 2, 3, 4, 5];

  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  protected readonly viewportWidth = signal(0);
  private readonly phone = signal(window.matchMedia(PHONE_QUERY).matches);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** still: centred row · marquee: continuous loop · stepper: one logo at a time (phones). */
  protected readonly mode = computed<'still' | 'marquee' | 'stepper'>(() => {
    const count = this.ads().length;
    if (this.reducedMotion || count < 2) {
      return 'still';
    }
    if (this.phone()) {
      return 'stepper';
    }

    const available = this.viewportWidth();
    const overflows = available > 0 && count * TILE_WIDTH + (count - 1) * GAP > available;

    return count > STATIC_LIMIT || overflows ? 'marquee' : 'still';
  });

  protected readonly step = signal(0);
  protected readonly stepAnimating = signal(true);

  constructor() {
    const destroyRef = inject(DestroyRef);

    const query = window.matchMedia(PHONE_QUERY);
    const onQuery = (event: MediaQueryListEvent) => this.phone.set(event.matches);
    query.addEventListener('change', onQuery);
    destroyRef.onDestroy(() => query.removeEventListener('change', onQuery));

    // The viewport's width is fixed by the page, not by the tiles, so
    // watching it cannot feed back into itself.
    effect((onCleanup) => {
      const element = this.viewport()?.nativeElement;
      if (!element || typeof ResizeObserver === 'undefined') {
        return;
      }

      const observer = new ResizeObserver(([entry]) => this.viewportWidth.set(entry.contentRect.width));
      observer.observe(element);
      onCleanup(() => observer.disconnect());
    });

    // Phone stepper: slide one logo along every few seconds. After sliding on
    // to the copy of the first logo, snap back to the real first one with the
    // transition off, so the loop never visibly rewinds.
    effect((onCleanup) => {
      const count = this.ads().length;
      if (this.mode() !== 'stepper') {
        this.step.set(0);
        return;
      }

      let snap: ReturnType<typeof setTimeout> | undefined;
      const timer = setInterval(() => {
        this.stepAnimating.set(true);
        this.step.update((current) => current + 1);

        if (this.step() === count) {
          snap = setTimeout(() => {
            this.stepAnimating.set(false);
            this.step.set(0);
          }, PHONE_SLIDE_MS);
        }
      }, PHONE_STEP_MS);

      onCleanup(() => {
        clearInterval(timer);
        clearTimeout(snap);
      });
    });
  }
}
