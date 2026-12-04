export interface NewsArticleResource {
  slug: string;
  title: string;
  category: string;
  publishedAt: string;
  coverImageUrl?: string;
  summary?: string;
  content?: string;
}
