import {Injectable, Signal, computed, inject, signal} from '@angular/core';
import {catchError, of} from 'rxjs';
import {AdvertisementEndpoint} from '../../api/endpoints/advertisement.endpoint';
import {AdPlacement, PublicAdvertisement, PublicAdvertisements} from '../../api/models/advertisement.model';

const EMPTY: PublicAdvertisements = {
  homepage_banner: [],
  sidebar: [],
  footer_strip: [],
  sponsor_logo: [],
};

/**
 * What is live on the public site, fetched once per visit (a root service,
 * so every slot on every page shares the one request). A failed request
 * simply leaves every slot empty: an advert problem must never break a page.
 */
@Injectable({providedIn: 'root'})
export class AdService {
  private readonly endpoint = inject(AdvertisementEndpoint);
  private readonly data = signal<PublicAdvertisements>(EMPTY);
  private readonly pending = signal(true);

  /** True until the advert list has arrived (or failed): slots show a skeleton meanwhile. */
  readonly loading = this.pending.asReadonly();

  constructor() {
    this.endpoint
      .listPublic()
      .pipe(catchError(() => of(EMPTY)))
      .subscribe((grouped) => {
        this.data.set(grouped);
        this.pending.set(false);
      });
  }

  /** The live adverts for one placement, highest priority first. Adverts without an image are dropped. */
  list(placement: AdPlacement): Signal<PublicAdvertisement[]> {
    return computed(() => this.data()[placement].filter((ad) => !!ad.image_url));
  }
}

/**
 * One advert picked at random, weighted by priority (priority 0 still has a
 * chance: every advert counts as priority + 1).
 */
export function pickWeighted(ads: readonly PublicAdvertisement[]): PublicAdvertisement | null {
  if (ads.length === 0) {
    return null;
  }

  const total = ads.reduce((sum, ad) => sum + ad.priority + 1, 0);
  let roll = Math.random() * total;

  for (const ad of ads) {
    roll -= ad.priority + 1;

    if (roll < 0) {
      return ad;
    }
  }

  return ads[ads.length - 1];
}
