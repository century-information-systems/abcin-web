import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute} from '@angular/router';
import {map} from 'rxjs';
import {NewsArticleResource} from '../../api/models/news.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

@Component({
  standalone: true,
  selector: 'app-news-list',
  imports: [...NAV_IMPORTS],
  template: `
    <section class="news-page">
      <p class="eyebrow">ABCIN News</p>
      <h1>{{ query() ? 'News search' : 'All News' }}</h1>

      @if (query(); as term) {
        <p class="term">
          {{ filtered().length }} {{ filtered().length === 1 ? 'story' : 'stories' }} matching
          “{{ term }}”
          <a routerLink="/news">Clear</a>
        </p>
      }

      @if (filtered().length) {
        <div class="news-grid">
          @for (story of filtered(); track story.slug) {
            <article>
              <div class="image">
                @if (story.coverImageUrl; as coverImageUrl) {
                  <img [src]="coverImageUrl" [alt]="story.title" loading="lazy" />
                }
              </div>
              <p>{{ story.publishedAt }} · {{ story.category }}</p>
              <h2>{{ story.title }}</h2>
              <a [routerLink]="['/news', story.slug]">Read story →</a>
            </article>
          }
        </div>
      } @else {
        <div class="empty">
          <h2>{{ loading() ? 'Loading stories…' : 'No stories found' }}</h2>
          @if (!loading() && query()) {
            <p>
              Nothing published matches “{{ query() }}”. Try a shorter term, or
              <a routerLink="/news">browse everything</a>.
            </p>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .news-page { max-width: 1180px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: clamp(3rem, 7vw, 5rem); letter-spacing: -.05em; }
    .term { color: #6b7280; margin-bottom: 28px; }
    .term a, .empty a { color: var(--abcin-brand); font-weight: 700; text-decoration: none; }
    .news-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
    article { border-radius: 12px; background: white; box-shadow: 0 12px 36px rgb(17 24 39 / 8%); padding-bottom: 24px; overflow: hidden; }
    .image { aspect-ratio: 1.9; overflow: hidden; background: linear-gradient(145deg, #1f2937, #16a34a); }
    .image img { display: block; width: 100%; height: 100%; object-fit: cover; }
    article p, article h2, article a { margin-left: 22px; margin-right: 22px; }
    article p { color: #6b7280; font-size: .75rem; text-transform: uppercase; }
    article h2 { min-height: 58px; }
    article a { color: var(--abcin-brand); font-weight: 800; text-decoration: none; }
    .empty { padding: 48px 0; color: #6b7280; }
    .empty h2 { color: var(--abcin-bg); letter-spacing: -.02em; }
    @media (max-width: 760px) { .news-grid { grid-template-columns: 1fr; } }
  `,
})
export class AllNewsComponent implements OnInit {
  private readonly newsEndpoint = inject(NewsEndpoint);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(true);
  private readonly stories = signal<NewsArticleResource[]>([]);

  /**
   * The header's search box navigates to `/news?q=…`. Reading the parameter
   * here is what makes that search do something — previously the term was put
   * on the URL and then ignored, so every search showed the full list.
   */
  protected readonly query = toSignal(
    this.route.queryParamMap.pipe(map((params) => (params.get('q') ?? '').trim())),
    {initialValue: ''},
  );

  protected readonly filtered = computed(() => {
    const term = this.query().toLowerCase();

    if (!term) {
      return this.stories();
    }

    return this.stories().filter((story) =>
      [story.title, story.category, story.summary ?? ''].some((field) =>
        field.toLowerCase().includes(term),
      ),
    );
  });

  ngOnInit(): void {
    this.newsEndpoint.list().subscribe({
      next: ({data}) => {
        this.stories.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
