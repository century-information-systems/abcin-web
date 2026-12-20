import {Component, computed, inject} from '@angular/core';
import {AdImageComponent} from './ad-image.component';
import {AdService, pickWeighted} from './ad.service';

/**
 * The sidebar box: one advert, picked at random by priority when the page
 * opens, shown at 300 × 250 (the 600 × 500 upload is 2× for sharp screens).
 * Used in the tournament page's sidebar and after a news article. Renders
 * nothing when no sidebar advert is live.
 */
@Component({
  selector: 'app-ad-box',
  standalone: true,
  imports: [AdImageComponent],
  template: `
    @if (loading()) {
      <div class="box" aria-hidden="true">
        <p class="box__label">Advertisement</p>
        <div class="box__frame ad-skeleton"></div>
      </div>
    } @else if (ad(); as current) {
      <div class="box" role="group" aria-label="Advertisement">
        <p class="box__label">Advertisement</p>
        <div class="box__frame">
          <app-ad-image [ad]="current" />
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .box {
      width: 100%;
      max-width: 300px;
      margin: 28px auto 0;
    }

    .box__label {
      margin: 0 0 6px;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
    }

    /* Reserves the box's exact shape (6:5) before the image loads. */
    .box__frame {
      width: 100%;
      aspect-ratio: 6 / 5;
      overflow: hidden;
      border-radius: 8px;
      background: #eef0f3;
    }
  `,
})
export class AdBoxComponent {
  private readonly adService = inject(AdService);
  private readonly ads = this.adService.list('sidebar');
  protected readonly loading = this.adService.loading;

  /** Re-picked only if the live list itself changes, so the box stays put while the visitor reads. */
  protected readonly ad = computed(() => pickWeighted(this.ads()));
}
