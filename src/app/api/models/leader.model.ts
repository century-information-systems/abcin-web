// Mirrors App\Http\Resources\LeaderResource on abcin-api — one shared
// shape for both the public leadership page and the Content Manager's
// own admin list (same reasoning as NewsArticleResource).

/** CR-13 — the three sections of ABCIN's public leadership page. */
export type LeaderGroup = 'exco' | 'past_chairman' | 'bot';

export interface LeaderResource {
  id: number;
  name: string;
  group: LeaderGroup;
  position: string | null;
  photo_url: string | null;
  bio: string | null;
  term_start: string | null;
  term_end: string | null;
  sort_order: number;
  is_published: boolean;
}

/** Field names match StoreLeaderRequest / UpdateLeaderRequest. */
export interface SaveLeaderDto {
  name: string;
  group: LeaderGroup;
  position?: string | null;
  bio?: string | null;
  term_start?: string | null;
  term_end?: string | null;
  sort_order?: number;
  photo?: File | null;
}
