import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {NavigationEnd, Router} from '@angular/router';
import {filter} from 'rxjs';
import {AdImageComponent} from './ad-image.component';
import {AdService, pickWeighted} from './ad.service';

/**
 * The site-wide strip, just above the footer on every public page. One
 * advert at a time, picked at random by priority and picked again on every
 * page change, so a visitor browsing around sees different advertisers.
 * Renders nothing when no strip advert is live.
 */
@Component({
  selector: 'app-ad-strip',
  standalone: true,
  imports: [AdImageComponent],
  template: `
    @if (loading()) {
      <section class="strip" aria-hidden="true">
        <p class="strip__label">Advertisement</p>
        <div class="strip__frame ad-skeleton"></div>
      </section>
    } @else if (ad(); as current) {
      <section class="strip" aria-label="Advertisement">
        <p class="strip__label">Advertisement</p>
        <div class="strip__frame">
          <app-ad-image [ad]="current" />
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .strip {
      max-width: 1200px;
      margin: 32px auto;
      padding: 0 20px;
    }

    .strip__label {
      margin: 0 0 6px;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
    }

    /* Reserves the strip's exact shape (8:1, 4:1 on phones) before the image loads. */
    .strip__frame {
      width: 100%;
      aspect-ratio: 8 / 1;
      overflow: hidden;
      border-radius: 8px;
      background: #eef0f3;
    }

    @media (max-width: 639px) {
      .strip__frame {
        aspect-ratio: 4 / 1;
      }
    }
  `,
})
export class AdStripComponent {
  private readonly adService = inject(AdService);
  private readonly ads = this.adService.list('footer_strip');
  protected readonly loading = this.adService.loading;
  private readonly navigated = toSignal(
    inject(Router).events.pipe(filter((event) => event instanceof NavigationEnd)),
    {initialValue: null},
  );

  protected readonly ad = computed(() => {
    this.navigated(); // a new page view: pick again

    return pickWeighted(this.ads());
  });
}
