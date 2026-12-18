import {Component, computed, input} from '@angular/core';
import {NewsArticleResource} from '../../api/models/news.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';

/**
 * "Latest Stories" band. Data comes in through an input so M8 only has to
 * change what the landing page passes in, not this component.
 *
 * The layout adapts to how many stories actually arrive, rather than
 * assuming the editorial "lead + three feed rows" shape this band was
 * originally built for:
 *  - None: the band doesn't render — an empty "Latest Stories" heading
 *    with nothing under it reads as broken, not as "nothing to show yet".
 *  - One: a single full-width, centered hero card — squeezing one story
 *    into the lead's ~60%-wide column left a bare, empty gap beside it.
 *  - Two or more: the original lead-plus-stacked-feed bento, but the lead
 *    now spans exactly as many rows as there are feed stories (via the
 *    --feed-rows custom property) instead of a hardcoded 3, so a lead
 *    paired with only one or two feed rows no longer leaves empty track
 *    space below them.
 *
 * Capped at 5 (one lead + four feed rows): this band is a landing-page
 * teaser with its own "All news" link, not the full archive, and the
 * bento composition stops reading as "bento" once it's a tall stack of
 * squeezed rows beside one lead card.
 */
@Component({
  selector: 'app-latest-stories',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    @if (visibleStories().length) {
      <section class="stories-band" [class.stories-band--after-banner]="afterBanner()">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Stay in the game</p>
            <h2>Latest Stories</h2>
          </div>
          <a routerLink="/news">All news <span>→</span></a>
        </div>

        @if (visibleStories().length === 1) {
          @let story = visibleStories()[0];
          <article class="story-hero">
            <div class="story-image">
              @if (story.coverImageUrl; as coverImageUrl) {
                <img [src]="coverImageUrl" [alt]="story.title" loading="lazy" />
              }
              <span class="eyebrow primary-action featured-badge">Featured</span>
            </div>
            <div class="story-copy">
              <p>{{ story.publishedAt }} · {{ story.category }}</p>
              <h3>{{ story.title }}</h3>
              <a [routerLink]="['/news', story.slug]">Read story →</a>
            </div>
          </article>
        } @else {
          <div class="news-grid" [style.--feed-rows]="visibleStories().length - 1">
            @for (story of visibleStories(); track story.slug; let featured = $first) {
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
        }
      </section>
    }
  `,
  styleUrl: './latest-stories.component.scss',
})
export class LatestStoriesComponent {
  readonly stories = input.required<NewsArticleResource[]>();
  /** True when the advert banner sits directly above: only room for its dots is kept. */
  readonly afterBanner = input(false);

  protected readonly visibleStories = computed(() => this.stories().slice(0, 5));
}
