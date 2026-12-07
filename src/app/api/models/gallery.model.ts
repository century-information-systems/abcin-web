// Gallery photos are content-managed from M8 onwards; until that API exists
// the page reads fixtures from GalleryEndpoint (same shape as news.model).
export type GalleryCollection = 'championships' | 'international' | 'para' | 'community';

export interface GalleryPhotoResource {
  id: string;
  imageUrl: string;
  /** Describes the picture for screen readers — the caption is separate. */
  alt: string;
  caption: string;
  /** Event the photo was taken at, e.g. "Air Badminton Dubai". */
  event: string;
  year: number;
  collection: GalleryCollection;
}
