import {Component, HostListener, OnInit, computed, inject, signal} from '@angular/core';
import {GalleryEndpoint} from '../../api/endpoints/gallery.endpoint';
import {GalleryCollection, GalleryPhotoResource} from '../../api/models/gallery.model';

type GalleryFilter = 'all' | GalleryCollection;

/**
 * Public photo gallery. Content-managed since the gallery API landed:
 * everything here is read from GET /gallery (published photos only) and
 * laid out in a bento grid — mixed tile sizes instead of a uniform wall.
 */
@Component({
  standalone: true,
  selector: 'app-gallery-page',
  imports: [],
  template: `
    <section class="gallery">
      <header class="gallery__hero">
        <p class="eyebrow">ABCIN Gallery</p>
        <h1>Gallery</h1>
        <p class="gallery__lede">
          Championship finals, zonal events and community sessions — the season in pictures.
        </p>
      </header>

      <div class="gallery__filters" role="group" aria-label="Filter photos">
        @for (option of filters; track option.value) {
          <button
            type="button"
            [attr.aria-pressed]="filter() === option.value"
            (click)="setFilter(option.value)"
          >{{ option.label }}</button>
        }
      </div>

      @if (!loading() && visible().length) {
        <p class="gallery__count">{{ visible().length }} photo{{ visible().length === 1 ? '' : 's' }}</p>
      }

      @if (loading()) {
        <div class="gallery__bento" aria-hidden="true">
          @for (tile of [0, 1, 2, 3, 4, 5]; track tile) {
            <div class="shot shot--skeleton" [class.shot--hero]="isHero(tile)" [class.shot--wide]="isWide(tile)"></div>
          }
        </div>
      } @else if (loadError()) {
        <p class="gallery__empty">
          The gallery could not load. Check your connection and
          <button type="button" class="gallery__retry" (click)="reload()">try again</button>.
        </p>
      } @else if (visible().length) {
        <div class="gallery__bento">
          @for (photo of visible(); track photo.id; let index = $index) {
            <figure class="shot" [class.shot--hero]="isHero(index)" [class.shot--wide]="isWide(index)">
              <button
                type="button"
                class="shot__button"
                [attr.aria-label]="'Open photo: ' + (photo.alt || photo.caption)"
                (click)="open(index)"
              >
                <img [src]="photo.imageUrl" [alt]="photo.alt" loading="lazy" />
                <span class="shot__zoom" aria-hidden="true">View</span>
              </button>
              <figcaption>
                <strong>{{ photo.caption || photo.alt }}</strong>
                <span>{{ photo.event }}{{ photo.event && photo.year ? ' · ' : '' }}{{ photo.year ?? '' }}</span>
              </figcaption>
            </figure>
          }
        </div>
      } @else {
        <p class="gallery__empty">No photos in this collection yet — check back after the next event.</p>
      }
    </section>

    @if (active(); as photo) {
      <div class="lightbox" role="dialog" aria-modal="true" [attr.aria-label]="photo.caption || photo.alt">
        <button type="button" class="lightbox__scrim" aria-label="Close photo" (click)="close()"></button>

        <div class="lightbox__panel">
          <button type="button" class="lightbox__close" aria-label="Close photo" (click)="close()">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>

          <img [src]="photo.imageUrl" [alt]="photo.alt" />

          <div class="lightbox__meta">
            <div class="lightbox__caption">
              <strong>{{ photo.caption || photo.alt }}</strong>
              <span>{{ photo.event }}{{ photo.event && photo.year ? ' · ' : '' }}{{ photo.year ?? '' }}</span>
            </div>

            <div class="lightbox__nav">
              <button type="button" aria-label="Previous photo" (click)="step(-1)">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
              </button>
              <span class="lightbox__counter">{{ counter() }}</span>
              <button type="button" aria-label="Next photo" (click)="step(1)">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './gallery-page.component.scss',
})
export class GalleryPageComponent implements OnInit {
  private readonly galleryEndpoint = inject(GalleryEndpoint);

  protected readonly filters: {value: GalleryFilter; label: string}[] = [
    {value: 'all', label: 'All photos'},
    {value: 'championships', label: 'Championships'},
    {value: 'international', label: 'International'},
    {value: 'para', label: 'Para badminton'},
    {value: 'community', label: 'Community'},
  ];

  protected readonly photos = signal<GalleryPhotoResource[]>([]);
  protected readonly filter = signal<GalleryFilter>('all');
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  // Index into the *filtered* list, so prev/next never leaves what's on screen.
  private readonly openIndex = signal<number | null>(null);

  protected readonly visible = computed(() => {
    const filter = this.filter();
    return filter === 'all' ? this.photos() : this.photos().filter((photo) => photo.collection === filter);
  });

  protected readonly active = computed(() => {
    const index = this.openIndex();
    return index === null ? null : (this.visible()[index] ?? null);
  });

  protected readonly counter = computed(() => {
    const index = this.openIndex();
    return index === null ? '' : `${index + 1} / ${this.visible().length}`;
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.loadError.set(false);

    this.galleryEndpoint.list().subscribe({
      next: (response) => {
        this.photos.set(response.data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  /** Every seventh tile is a 2x2 hero in the bento grid. */
  protected isHero(index: number): boolean {
    return index % 7 === 0;
  }

  /** Two wide 2x1 tiles per seven break the row rhythm. */
  protected isWide(index: number): boolean {
    return index % 7 === 3 || index % 7 === 5;
  }

  protected setFilter(value: GalleryFilter): void {
    this.filter.set(value);
    this.openIndex.set(null);
  }

  protected open(index: number): void {
    this.openIndex.set(index);
  }

  protected close(): void {
    this.openIndex.set(null);
  }

  /** Wraps around, so the last photo's "next" is the first one. */
  protected step(delta: number): void {
    const total = this.visible().length;
    const index = this.openIndex();
    if (index === null || total === 0) {
      return;
    }
    this.openIndex.set((index + delta + total) % total);
  }

  // Document-level so the keys work wherever focus sits inside the dialog.
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.close();
  }

  @HostListener('document:keydown.arrowright')
  protected onNext(): void {
    this.step(1);
  }

  @HostListener('document:keydown.arrowleft')
  protected onPrev(): void {
    this.step(-1);
  }
}
