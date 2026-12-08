import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, catchError, map, of} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';
import {
  ListNewsArticlesParams,
  NewsArticleAdminResource,
  NewsArticleFormValue,
  NewsArticleResource,
  Paginated,
} from '../models/news.model';

/** The API's own wire shape — snake_case, matching every other ABCIN endpoint. */
interface NewsArticleApiResource {
  id: number;
  slug: string;
  title: string;
  category: string | null;
  cover_image_url: string | null;
  body: string;
  status: 'draft' | 'published';
  author_name?: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const SUMMARY_LENGTH = 160;

function toResource(article: NewsArticleApiResource): NewsArticleResource {
  return {
    slug: article.slug,
    title: article.title,
    category: article.category ?? '',
    publishedAt: formatPublishedAt(article.published_at),
    coverImageUrl: article.cover_image_url ?? undefined,
    summary: summarize(article.body),
    content: article.body,
  };
}

// CR-5 — dates read in words everywhere ("8 December 2026"), never an
// abbreviated month.
function formatPublishedAt(iso: string | null): string {
  if (!iso) {
    return '';
  }

  return new Date(iso).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
}

function summarize(body: string): string {
  return body.length > SUMMARY_LENGTH ? `${body.slice(0, SUMMARY_LENGTH).trimEnd()}…` : body;
}

function toAdminResource(article: NewsArticleApiResource): NewsArticleAdminResource {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    body: article.body,
    category: article.category,
    status: article.status,
    coverImageUrl: article.cover_image_url ?? undefined,
    authorName: article.author_name,
    publishedAt: article.published_at,
    createdAt: article.created_at,
    updatedAt: article.updated_at,
  };
}

function toFormData(value: NewsArticleFormValue): FormData {
  const formData = new FormData();
  formData.set('title', value.title);
  formData.set('body', value.body);
  if (value.category) {
    formData.set('category', value.category);
  }
  if (value.coverImage) {
    formData.set('cover_image', value.coverImage);
  }

  return formData;
}

@Injectable({providedIn: 'root'})
export class NewsEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/news`;

  list(category?: string): Observable<{data: NewsArticleResource[]}> {
    const params = category ? {category} : undefined;

    return this.http.get<ApiEnvelope<NewsArticleApiResource[]>>(this.baseUrl, {params}).pipe(
      map((res) => ({data: (res.data ?? []).map(toResource)})),
    );
  }

  details(slug: string): Observable<{data: NewsArticleResource | null}> {
    return this.http.get<ApiEnvelope<NewsArticleApiResource>>(`${this.baseUrl}/${slug}`).pipe(
      map((res) => ({data: res.data ? toResource(res.data) : null})),
      // A draft/unknown slug 404s — that's a normal "not found", not a failure to surface.
      catchError(() => of({data: null})),
    );
  }

  // --- Content Manager (admin) ---------------------------------------------

  adminList(params: ListNewsArticlesParams = {}): Observable<Paginated<NewsArticleAdminResource>> {
    return this.http
      .get<ApiEnvelope<NewsArticleApiResource[]>>(`${environment.apiBaseUrl}/admin/news`, {
        params: {
          ...(params.search ? {search: params.search} : {}),
          ...(params.status ? {status: params.status} : {}),
          ...(params.category ? {category: params.category} : {}),
          ...(params.page ? {page: params.page} : {}),
          ...(params.perPage ? {per_page: params.perPage} : {}),
        },
      })
      .pipe(
        map((res) => ({
          items: (res.data ?? []).map(toAdminResource),
          currentPage: res.meta?.current_page ?? 1,
          lastPage: res.meta?.last_page ?? 1,
          total: res.meta?.total ?? res.data?.length ?? 0,
        })),
      );
  }

  create(value: NewsArticleFormValue): Observable<NewsArticleAdminResource> {
    return this.http
      .post<ApiEnvelope<NewsArticleApiResource>>(`${environment.apiBaseUrl}/admin/news`, toFormData(value))
      .pipe(map((res) => toAdminResource(res.data!)));
  }

  update(id: number, value: Partial<NewsArticleFormValue>): Observable<NewsArticleAdminResource> {
    const formData = toFormData({title: value.title ?? '', body: value.body ?? '', category: value.category, coverImage: value.coverImage});
    // Partial update: drop fields the caller didn't actually set.
    if (value.title === undefined) formData.delete('title');
    if (value.body === undefined) formData.delete('body');
    formData.set('_method', 'PATCH'); // PHP doesn't parse multipart on a real PATCH request.

    return this.http
      .post<ApiEnvelope<NewsArticleApiResource>>(`${environment.apiBaseUrl}/admin/news/${id}`, formData)
      .pipe(map((res) => toAdminResource(res.data!)));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiEnvelope<null>>(`${environment.apiBaseUrl}/admin/news/${id}`).pipe(map(() => undefined));
  }

  publish(id: number): Observable<NewsArticleAdminResource> {
    return this.http
      .post<ApiEnvelope<NewsArticleApiResource>>(`${environment.apiBaseUrl}/admin/news/${id}/publish`, {})
      .pipe(map((res) => toAdminResource(res.data!)));
  }

  unpublish(id: number): Observable<NewsArticleAdminResource> {
    return this.http
      .post<ApiEnvelope<NewsArticleApiResource>>(`${environment.apiBaseUrl}/admin/news/${id}/unpublish`, {})
      .pipe(map((res) => toAdminResource(res.data!)));
  }
}
