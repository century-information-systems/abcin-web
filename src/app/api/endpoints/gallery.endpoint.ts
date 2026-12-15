import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {GalleryCollection, GalleryPhotoResource, SaveGalleryPhotoDto, SaveGalleryPhotosBatchDto} from '../models/gallery.model';

/**
 * Bundled photos shipped with the app. They are only shown while the
 * Content Manager hasn't published anything yet (`GET /gallery` returns an
 * empty list), so the gallery page and the landing band are never blank on
 * a fresh install. As soon as one photo is published the API wins.
 */
const FALLBACK_PHOTOS: GalleryPhotoResource[] = [
  {
    id: 'all-stars-single-final-2025',
    imageUrl: '/images/news/all-stars-single-final-2025.jpg',
    alt: 'Player stretching for a smash during the All Stars singles final',
    caption: 'Match point in the men’s singles final',
    event: 'All Stars Singles Final Championship',
    year: 2025,
    collection: 'championships',
  },
  {
    id: 'all-stars-mixed-doubles-veterans',
    imageUrl: '/images/news/all-stars-mixed-doubles-veterans.jpg',
    alt: 'Veteran mixed doubles pair walking off court together',
    caption: 'Veterans mixed doubles final, Abuja',
    event: 'All Stars Mixed Doubles Veterans',
    year: 2025,
    collection: 'community',
  },
  {
    id: 'air-badminton-dubai-2025',
    imageUrl: '/images/news/team-nigeria-beach-badminton.jpg',
    alt: 'Team Nigeria players contesting a rally on the sand court',
    caption: 'Team Nigeria at Air Badminton Dubai',
    event: 'Air Badminton Dubai',
    year: 2025,
    collection: 'international',
  },
  {
    id: 'africa-para-badminton-abia-2025',
    imageUrl: '/images/news/africa-para-badminton-championship-2025.jpg',
    alt: 'Two para athletes mid-rally on an indoor court',
    caption: 'Africa Para Badminton Championship',
    event: 'Africa Para Badminton Championship',
    year: 2025,
    collection: 'para',
  },
];

/** The photo gallery — public reads plus the Content Manager's own CRUD. */
@Injectable({providedIn: 'root'})
export class GalleryEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  /** GET /gallery?collection=&limit= — public, published only. */
  list(params: {collection?: GalleryCollection; limit?: number} = {}): Observable<{data: GalleryPhotoResource[]}> {
    let query = new HttpParams();

    // No empty-string option on this overload, so nullish is the whole test.
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<GalleryPhotoResource[]>>(`${this.baseUrl}/gallery`, {params: query})
      .pipe(map((res) => ({data: res.data?.length ? res.data : FALLBACK_PHOTOS})));
  }

  /** GET /admin/gallery?collection=&page= — Content Manager / Super Admin, every status. */
  adminList(params: {collection?: GalleryCollection | ''; page?: number} = {}): Observable<{
    data: GalleryPhotoResource[];
    meta: PaginationMeta;
  }> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<GalleryPhotoResource[]>>(`${this.baseUrl}/admin/gallery`, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** POST /admin/gallery (multipart) */
  create(dto: SaveGalleryPhotoDto): Observable<GalleryPhotoResource> {
    return this.http
      .post<ApiEnvelope<GalleryPhotoResource>>(`${this.baseUrl}/admin/gallery`, this.photoForm(dto))
      .pipe(map((res) => res.data!));
  }

  /** POST /admin/gallery/batch (multipart) — several photos in one request. */
  createMany(dto: SaveGalleryPhotosBatchDto): Observable<GalleryPhotoResource[]> {
    const form = new FormData();

    for (const file of dto.images) {
      form.append('images[]', file, file.name);
    }

    for (const [key, value] of Object.entries({
      alt: dto.alt,
      caption: dto.caption,
      event: dto.event,
      year: dto.year,
      collection: dto.collection,
    })) {
      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return this.http
      .post<ApiEnvelope<GalleryPhotoResource[]>>(`${this.baseUrl}/admin/gallery/batch`, form)
      .pipe(map((res) => res.data ?? []));
  }

  /**
   * PATCH /admin/gallery/{id}. When a replacement image travels with the
   * request we POST with `_method=PATCH` — same workaround as the club
   * logo and leader photos.
   */
  update(id: number, dto: SaveGalleryPhotoDto): Observable<GalleryPhotoResource> {
    if (!dto.image) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- discarded on purpose
      const {image: _image, ...fields} = dto;

      return this.http
        .patch<ApiEnvelope<GalleryPhotoResource>>(`${this.baseUrl}/admin/gallery/${id}`, fields)
        .pipe(map((res) => res.data!));
    }

    const form = this.photoForm(dto);
    form.append('_method', 'PATCH');

    return this.http
      .post<ApiEnvelope<GalleryPhotoResource>>(`${this.baseUrl}/admin/gallery/${id}`, form)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /admin/gallery/{id} */
  remove(id: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/admin/gallery/${id}`)
      .pipe(map(() => undefined));
  }

  /** POST /admin/gallery/{id}/publish */
  publish(id: number): Observable<GalleryPhotoResource> {
    return this.http
      .post<ApiEnvelope<GalleryPhotoResource>>(`${this.baseUrl}/admin/gallery/${id}/publish`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /admin/gallery/{id}/unpublish */
  unpublish(id: number): Observable<GalleryPhotoResource> {
    return this.http
      .post<ApiEnvelope<GalleryPhotoResource>>(`${this.baseUrl}/admin/gallery/${id}/unpublish`, {})
      .pipe(map((res) => res.data!));
  }

  /** PATCH /admin/gallery/reorder */
  reorder(orderedIds: number[]): Observable<void> {
    return this.http
      .patch<ApiEnvelope<null>>(`${this.baseUrl}/admin/gallery/reorder`, {ordered_ids: orderedIds})
      .pipe(map(() => undefined));
  }

  private photoForm(dto: SaveGalleryPhotoDto): FormData {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'image') {
        if (value) {
          form.append('image', value as File, (value as File).name);
        }

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return form;
  }
}
