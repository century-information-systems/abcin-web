import {Component, inject, OnInit} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {NewsArticleResource} from '../../api/models/news.model';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

@Component({
  standalone: true,
  selector: 'app-news-detail',
  imports: [...NAV_IMPORTS],
  template: `
    @if (article) {
      <article class="detail">
        <a routerLink="/news">← All news</a>
        <p class="eyebrow">{{ article.category }} · {{ article.publishedAt }}</p>
        <h1>{{ article.title }}</h1>
        <p class="summary">{{ article.summary }}</p>
        <p class="content">{{ article.content }}</p>
      </article>
    } @else {
      <article class="detail">
        <a routerLink="/news">← All news</a>
        <h1>Story not found</h1>
        <p>That story may have been removed or the link may be incorrect.</p>
      </article>
    }
  `,
  styles: `
    .detail { max-width: 820px; min-height: 600px; margin: auto; padding: 72px 24px; }
    a { color: var(--abcin-brand); font-weight: 800; text-decoration: none; }
    .eyebrow { margin-top: 48px; color: var(--abcin-brand); text-transform: uppercase; font-weight: 800; }
    h1 { font-size: clamp(2.5rem, 7vw, 5rem); letter-spacing: -.05em; }
    .summary { font-size: 1.25rem; line-height: 1.7; color: #4b5563; }
    .content { font-size: 1.05rem; line-height: 1.8; color: #374151; }
  `,
})
export class NewsDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly newsEndpoint = inject(NewsEndpoint);
  protected article: NewsArticleResource | null = null;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.newsEndpoint.details(slug).subscribe((response) => (this.article = response.data));
  }
}
