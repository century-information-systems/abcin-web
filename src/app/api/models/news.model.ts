// Public shape (consumed by the M2 public pages — landing page's Latest
// Stories band, All News, and the news detail page). Camel-cased so those
// already-built components never had to change when M8's real API landed;
// NewsEndpoint maps the API's snake_case response into this shape.
export interface NewsArticleResource {
  slug: string;
  title: string;
  category: string;
  publishedAt: string;
  coverImageUrl?: string;
  summary?: string;
  content?: string;
}

export type NewsArticleStatus = 'draft' | 'published';

/** Content Manager's own view of an article — every status, full detail. */
export interface NewsArticleAdminResource {
  id: number;
  slug: string;
  title: string;
  body: string;
  category: string | null;
  status: NewsArticleStatus;
  coverImageUrl?: string;
  authorName?: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListNewsArticlesParams {
  search?: string;
  status?: NewsArticleStatus;
  category?: string;
  page?: number;
  perPage?: number;
}

/** Create/update payload — sent as multipart/form-data when a cover image is attached. */
export interface NewsArticleFormValue {
  title: string;
  body: string;
  category?: string;
  coverImage?: File | null;
}

export interface Paginated<T> {
  items: T[];
  currentPage: number;
  lastPage: number;
  total: number;
}
