import {NgTemplateOutlet} from '@angular/common';
import {Component, input, linkedSignal} from '@angular/core';
import {PublicAdvertisement} from '../../api/models/advertisement.model';

/**
 * The picture of one advert, shared by every placement: the phone image
 * below 640px when the advert has one, and a link that opens in a new tab
 * marked `sponsored` (it is paid) when the advert has a link. It fills its
 * parent, which owns the shape (aspect-ratio) so the page does not jump
 * while the image loads.
 */
@Component({
  selector: 'app-ad-image',
  standalone: true,
  imports: [NgTemplateOutlet],
  host: {'[class.ad-skeleton]': '!loaded()'},
  template: `
    @if (ad().link_url) {
      <a class="ad-link" [href]="ad().link_url" target="_blank" rel="sponsored noopener noreferrer">
        <ng-container [ngTemplateOutlet]="picture" />
      </a>
    } @else {
      <ng-container [ngTemplateOutlet]="picture" />
    }

    <ng-template #picture>
      <picture>
        @if (ad().mobile_image_url) {
          <source media="(max-width: 639px)" [srcset]="ad().mobile_image_url!" />
        }
        <img
          [src]="ad().image_url"
          [alt]="ad().alt_text"
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          decoding="async"
          [style.object-fit]="fit()"
          [class.is-loaded]="loaded()"
          (load)="loaded.set(true)"
          (error)="loaded.set(true)"
        />
      </picture>
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .ad-link {
      display: block;
      width: 100%;
      height: 100%;
    }

    .ad-link:focus-visible {
      outline: 3px solid var(--abcin-brand);
      outline-offset: -3px;
    }

    picture {
      display: block;
      width: 100%;
      height: 100%;
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      opacity: 0;
      transition: opacity 0.3s ease;
    }

    img.is-loaded {
      opacity: 1;
    }
  `,
})
export class AdImageComponent {
  readonly ad = input.required<PublicAdvertisement>();
  /** True for an advert above the fold, so it loads at once instead of lazily. */
  readonly eager = input(false);
  /** `cover` fills the slot; `contain` keeps a logo whole. */
  readonly fit = input<'cover' | 'contain'>('cover');

  /** Resets whenever a different advert is shown, so its image shimmers until it arrives. */
  protected readonly loaded = linkedSignal({source: () => this.ad().id, computation: () => false});
}
