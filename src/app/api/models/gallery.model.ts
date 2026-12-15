// Mirrors App\Http\Resources\GalleryImageResource on abcin-api — one shared
// shape for the public gallery/landing band and the Content Manager's own
// manager (same reasoning as leader.model).

/** Kept in sync with App\Enums\GalleryCollection. */
export type GalleryCollection = 'championships' | 'international' | 'para' | 'community';

export const GALLERY_COLLECTIONS: {value: GalleryCollection; label: string}[] = [
  {value: 'championships', label: 'Championships'},
  {value: 'international', label: 'International'},
  {value: 'para', label: 'Para badminton'},
  {value: 'community', label: 'Community'},
];

export interface GalleryPhotoResource {
  id: number | string;
  imageUrl: string;
  /** Describes the picture for screen readers — the caption is separate. */
  alt: string;
  caption: string | null;
  /** Event the photo was taken at, e.g. "Air Badminton Dubai". */
  event: string | null;
  year: number | null;
  collection: GalleryCollection;
  sort_order?: number;
  is_published?: boolean;
}

/** Field names match StoreGalleryImageRequest / UpdateGalleryImageRequest. */
export interface SaveGalleryPhotoDto {
  image?: File | null;
  alt: string;
  caption?: string | null;
  event?: string | null;
  year?: number | null;
  collection: GalleryCollection;
  sort_order?: number;
}

/** POST /admin/gallery/batch — several files share one metadata set. */
export interface SaveGalleryPhotosBatchDto {
  images: File[];
  alt?: string;
  caption?: string | null;
  event?: string | null;
  year?: number | null;
  collection: GalleryCollection;
}
