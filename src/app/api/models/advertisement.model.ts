// Mirrors App\Http\Resources\AdvertisementResource (admin) and
// PublicAdvertisementResource (public site) on abcin-api. The placement
// sizes are NOT hard-coded here: they come from
// GET /admin/advertisements/placements (App\Enums\AdPlacement).

/** Kept in sync with App\Enums\AdPlacement. */
export type AdPlacement = 'homepage_banner' | 'sidebar' | 'footer_strip' | 'sponsor_logo';

/** Computed by the API from is_active and the start/end dates. */
export type AdStatus = 'scheduled' | 'live' | 'paused' | 'expired';

export const AD_STATUSES: {value: AdStatus; label: string}[] = [
  {value: 'live', label: 'Live'},
  {value: 'scheduled', label: 'Scheduled'},
  {value: 'paused', label: 'Paused'},
  {value: 'expired', label: 'Expired'},
];

export interface AdImageSize {
  width: number;
  height: number;
}

/** One row of GET /admin/advertisements/placements. */
export interface AdPlacementSpec {
  key: AdPlacement;
  label: string;
  description: string;
  desktop: AdImageSize;
  /** null when the placement reuses the desktop image on phones. */
  mobile: AdImageSize | null;
  mobile_required: boolean;
  /** The most adverts shown at once, or null for no cap. */
  max_live: number | null;
}

/** An advert as the admin page sees it. */
export interface AdvertisementResource {
  id: number;
  title: string;
  advertiser: string;
  placement: AdPlacement;
  placement_label: string;
  image_url: string | null;
  mobile_image_url: string | null;
  alt_text: string;
  link_url: string | null;
  /** Lagos calendar days (YYYY-MM-DD) the admin typed. */
  starts_on: string;
  ends_on: string;
  /** The exact UTC instants. */
  starts_at: string;
  ends_at: string;
  priority: number;
  is_active: boolean;
  status: AdStatus;
  /** Internal only (e.g. payment reference); never reaches the public site. */
  notes: string | null;
  created_at: string | null;
}

/** An advert as the public site draws it. */
export interface PublicAdvertisement {
  id: number;
  placement: AdPlacement;
  alt_text: string;
  image_url: string | null;
  mobile_image_url: string | null;
  link_url: string | null;
  /** Weights the random pick for the sidebar and the strip. */
  priority: number;
}

/** GET /advertisements — every placement present, empty when nothing is live. */
export type PublicAdvertisements = Record<AdPlacement, PublicAdvertisement[]>;

/** Field names match StoreAdvertisementRequest / UpdateAdvertisementRequest. */
export interface SaveAdvertisementDto {
  title: string;
  advertiser: string;
  placement: AdPlacement;
  alt_text: string;
  link_url?: string | null;
  starts_on: string;
  ends_on: string;
  priority?: number;
  is_active?: boolean;
  notes?: string | null;
  /** Required on create, or when an edit changes the placement. */
  image?: File | null;
  mobile_image?: File | null;
}

export interface AdvertisementListParams {
  placement?: AdPlacement | '';
  status?: AdStatus | '';
  search?: string;
  page?: number;
}
