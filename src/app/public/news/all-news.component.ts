import {Component, inject, OnInit, signal} from '@angular/core';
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
      <h1>All News</h1>
      <div class="news-grid">
        @for (story of stories(); track story.slug) {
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
    </section>
  `,
  styles: `
    .news-page { max-width: 1180px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: clamp(3rem, 7vw, 5rem); letter-spacing: -.05em; }
    .news-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
    article { border-radius: 12px; background: white; box-shadow: 0 12px 36px rgb(17 24 39 / 8%); padding-bottom: 24px; overflow: hidden; }
    .image { aspect-ratio: 1.9; overflow: hidden; background: linear-gradient(145deg, #1f2937, #16a34a); }
    .image img { display: block; width: 100%; height: 100%; object-fit: cover; }
    article p, article h2, article a { margin-left: 22px; margin-right: 22px; }
    article p { color: #6b7280; font-size: .75rem; text-transform: uppercase; }
    article h2 { min-height: 58px; }
    article a { color: var(--abcin-brand); font-weight: 800; text-decoration: none; }
    @media (max-width: 760px) { .news-grid { grid-template-columns: 1fr; } }
  `,
})
export class AllNewsComponent implements OnInit {
  private readonly newsEndpoint = inject(NewsEndpoint);
  // A signal, not a plain field: this app runs zoneless, so a plain field
  // mutated from an async HTTP subscribe never triggers a re-render — only
  // a signal write does.
  protected readonly stories = signal<NewsArticleResource[]>([]);

  ngOnInit(): void {
    this.newsEndpoint.list().subscribe((response) => this.stories.set(response.data));
  }
}
