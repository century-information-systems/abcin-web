import {Component, computed, effect, inject, signal} from '@angular/core';
import {AdImageComponent} from './ad-image.component';
import {AdService} from './ad.service';

const ADVANCE_MS = 3000;
const SWIPE_PX = 40;

/**
 * The homepage banner: a carousel of up to 5 adverts on the landing page,
 * between the featured tournaments and the news. Advances every 3 seconds,
 * pauses on hover and focus,
 * has dots to jump to a slide and swipes on touch screens. With the visitor's
 * "reduce motion" setting it never advances on its own. Renders nothing
 * when no banner is live.
 */
@Component({
  selector: 'app-ad-banner-carousel',
  standalone: true,
  imports: [AdImageComponent],
  template: `
    @if (loading()) {
      <section class="banner" aria-hidden="true">
        <p class="banner__label">Advertisement</p>
        <div class="banner__frame ad-skeleton"></div>
      </section>
    } @else if (ads().length) {
      <section
        class="banner"
        aria-roledescription="carousel"
        aria-label="Advertisements"
        (mouseenter)="hovering.set(true)"
        (mouseleave)="hovering.set(false)"
        (focusin)="focused.set(true)"
        (focusout)="focused.set(false)"
        (touchstart)="touchStart($event)"
        (touchend)="touchEnd($event)"
      >
        <p class="banner__label">Advertisement</p>

        <div class="banner__frame">
          @for (ad of ads(); track ad.id; let i = $index) {
            <div
              class="banner__slide"
              [class.is-active]="i === active()"
              role="group"
              aria-roledescription="slide"
              [attr.aria-label]="i + 1 + ' of ' + ads().length"
              [attr.aria-hidden]="i === active() ? null : 'true'"
              [attr.inert]="i === active() ? null : ''"
            >
              <app-ad-image [ad]="ad" [eager]="i === 0" />
            </div>
          }
        </div>

        @if (ads().length > 1) {
          <div class="banner__dots">
            @for (ad of ads(); track ad.id; let i = $index) {
              <button
                type="button"
                [class.is-active]="i === active()"
                [attr.aria-label]="'Show advert ' + (i + 1) + ' of ' + ads().length"
                [attr.aria-current]="i === active() ? 'true' : null"
                (click)="go(i)"
              ></button>
            }
          </div>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .banner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 20px;
    }

    .banner__label {
      margin: 0 0 6px;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
    }

    /* Reserves the banner's exact shape (4:1, 2:1 on phones) before any image loads. */
    .banner__frame {
      position: relative;
      width: 100%;
      aspect-ratio: 4 / 1;
      overflow: hidden;
      border-radius: 10px;
      background: #eef0f3;
    }

    .banner__slide {
      position: absolute;
      inset: 0;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.5s ease, visibility 0.5s;
    }

    .banner__slide.is-active {
      opacity: 1;
      visibility: visible;
    }

    .banner__dots {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-top: 10px;
    }

    .banner__dots button {
      width: 10px;
      height: 10px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: #cbd2d9;
      cursor: pointer;
    }

    .banner__dots button.is-active {
      background: var(--abcin-brand);
    }

    .banner__dots button:focus-visible {
      outline: 3px solid var(--abcin-brand);
      outline-offset: 2px;
    }

    @media (max-width: 639px) {
      .banner__frame {
        aspect-ratio: 2 / 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .banner__slide {
        transition: none;
      }
    }
  `,
})
export class AdBannerCarouselComponent {
  private readonly adService = inject(AdService);
  protected readonly ads = this.adService.list('homepage_banner');
  protected readonly loading = this.adService.loading;

  protected readonly hovering = signal(false);
  protected readonly focused = signal(false);
  private readonly index = signal(0);
  private touchX: number | null = null;

  /** The slide showing now, kept in range if the list changes underneath. */
  protected readonly active = computed(() => this.index() % Math.max(this.ads().length, 1));

  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    effect((onCleanup) => {
      const count = this.ads().length;

      if (count < 2 || this.hovering() || this.focused() || this.reducedMotion) {
        return;
      }

      const timer = setInterval(() => this.index.update((current) => (current + 1) % count), ADVANCE_MS);
      onCleanup(() => clearInterval(timer));
    });
  }

  protected go(index: number): void {
    this.index.set(index);
  }

  protected touchStart(event: TouchEvent): void {
    this.touchX = event.changedTouches[0]?.clientX ?? null;
  }

  protected touchEnd(event: TouchEvent): void {
    const count = this.ads().length;
    const end = event.changedTouches[0]?.clientX;

    if (this.touchX === null || end === undefined || count < 2) {
      return;
    }

    const delta = end - this.touchX;
    this.touchX = null;

    if (Math.abs(delta) >= SWIPE_PX) {
      this.index.set((this.active() + (delta < 0 ? 1 : count - 1)) % count);
    }
  }
}
