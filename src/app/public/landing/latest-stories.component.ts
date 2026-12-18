import {Component, input} from '@angular/core';
import {NewsArticleResource} from '../../api/models/news.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * "Latest Stories" band. Data comes in through an input so M8 only has to
 * change what the landing page passes in, not this component.
 */
@Component({
  selector: 'app-latest-stories',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="stories-band" [class.stories-band--after-banner]="afterBanner()">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Stay in the game</p>
          <h2>Latest Stories</h2>
        </div>
        <a routerLink="/news">All news <span>→</span></a>
      </div>

      <div class="news-grid">
        @for (story of stories(); track story.slug; let featured = $first) {
          <article>
            <div class="story-image">
              @if (story.coverImageUrl; as coverImageUrl) {
                <img [src]="coverImageUrl" [alt]="story.title" loading="lazy" />
              }
              @if (featured) {
                <span class="eyebrow primary-action featured-badge">Featured</span>
              }
            </div>
            <div class="story-copy">
              <p>{{ story.publishedAt }} · {{ story.category }}</p>
              <h3>{{ story.title }}</h3>
              <a [routerLink]="['/news', story.slug]">Read story →</a>
            </div>
          </article>
        }
      </div>
    </section>
  `,
  styleUrl: './latest-stories.component.scss',
})
export class LatestStoriesComponent {
  readonly stories = input.required<NewsArticleResource[]>();
  /** True when the advert banner sits directly above: only room for its dots is kept. */
  readonly afterBanner = input(false);
}
