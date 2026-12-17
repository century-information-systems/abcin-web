import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {LeaderEndpoint} from '../../api/endpoints/leader.endpoint';
import {LeaderResource} from '../../api/models/leader.model';
import {formatTermRange} from '../../shared/date-formats';
import {NAV_IMPORTS} from '../../shared/shared-imports';

interface MandateCard {
  title: string;
  body: string;
}

/**
 * Public "About Us" page — ABCIN's story and mandate, its leadership, the
 * competition format, and the secretariat.
 *
 * Governance used to be a section of its own, three cards of prose above a
 * separate leadership roster that repeated the same subject. The two are now
 * one section: a line of context per group, then the faces. The affiliations
 * and flagship-tournament sections were dropped here as well — affiliations
 * still run on the landing page (shared/affiliations.ts), and tournaments
 * have their own pages.
 */
@Component({
  standalone: true,
  selector: 'app-about-page',
  imports: [...NAV_IMPORTS],
  template: `
    <section class="about-hero">
      <div class="about-hero__inner">
        <p class="eyebrow">About ABCIN</p>
        <h1>Uniting Badminton Clubs in Nigeria</h1>
        <p class="about-hero__lede">
          The Association of Badminton Clubs in Nigeria (ABCIN) is the organization uniting
          independent, institutional, and community badminton clubs across all six geopolitical
          zones of Nigeria. Operating from its secretariat at the Package B Gymnasium of the
          Moshood Abiola National Stadium in Abuja, ABCIN serves as a vital bridge between
          recreational club players, veterans, and the national governing body, the Badminton
          Federation of Nigeria (BFN).
        </p>
        <div class="about-hero__actions">
          <a class="btn btn--primary" routerLink="/clubs">Explore clubs</a>
          <a class="btn btn--ghost" routerLink="/tournaments">View tournaments</a>
        </div>
      </div>

      <div class="about-hero__stats">
        <article>
          <strong>140+</strong>
          <span>Affiliated clubs nationwide</span>
        </article>
        <article>
          <strong>6</strong>
          <span>Geopolitical zones covered</span>
        </article>
        <article>
          <strong>2013</strong>
          <span>Founded with ~35 clubs</span>
        </article>
        <article>
          <strong>70+</strong>
          <span>Clubs at the national festival</span>
        </article>
      </div>
    </section>

    <section class="section section--intro">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Origins, growth &amp; core mandate</p>
        <h2>A national home for club badminton</h2>
        <p class="section__lede">
          Founded to foster camaraderie, national unity, and sustained domestic competition,
          ABCIN has grown steadily from roughly 35 registered clubs in 2013 to over 140 affiliated
          clubs nationwide. Guided by its motto, <strong>“Uniting Badminton Clubs in Nigeria,”</strong>
          the association fulfils several core functions:
        </p>
      </div>

      <div class="intro-gallery">
        <figure class="intro-gallery__item">
          <img
            src="/images/hero/festival-final-celebration.jpg"
            alt="Clubs from across Nigeria celebrating together at the national badminton festival"
            loading="lazy"
          />
          <figcaption>Clubs from every zone at the national festival</figcaption>
        </figure>
        <figure class="intro-gallery__item">
          <img
            src="/images/hero/plateau-governors-cup-arena.jpg"
            alt="Players competing on court at the Plateau Governors’ Cup"
            loading="lazy"
          />
          <figcaption>Match day at the Plateau Governors’ Cup</figcaption>
        </figure>
        <figure class="intro-gallery__item">
          <img
            src="/images/news/africa-para-badminton-championship-2025.jpg"
            alt="Two para athletes mid-rally at the Africa Para Badminton Championship"
            loading="lazy"
          />
          <figcaption>Africa Para Badminton Championship, 2025</figcaption>
        </figure>
        <figure class="intro-gallery__item">
          <img
            src="/images/news/team-nigeria-beach-badminton.jpg"
            alt="Team Nigeria players contesting a rally on the sand court"
            loading="lazy"
          />
          <figcaption>Team Nigeria at Air Badminton Dubai</figcaption>
        </figure>
      </div>

      <div class="mandate-grid">
        @for (card of mandateCards; track card.title; let i = $index) {
          <article class="mandate-card">
            <span class="mandate-card__index" aria-hidden="true">{{ (i + 1).toString().padStart(2, '0') }}</span>
            <h3>{{ card.title }}</h3>
            <p>{{ card.body }}</p>
          </article>
        }
      </div>
    </section>

    <section class="section section--leadership" aria-labelledby="about-leadership-title">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Governance &amp; leadership</p>
        <h2 id="about-leadership-title">The people behind ABCIN</h2>
      </div>

      @if (leadersLoading()) {
        <div class="leadership-grid">
          @for (i of [1, 2, 3, 4]; track i) {
            <article class="leader-card leader-card--skeleton" aria-hidden="true">
              <span class="skeleton skeleton--photo"></span>
              <span class="skeleton skeleton--line"></span>
              <span class="skeleton skeleton--line skeleton--short"></span>
            </article>
          }
        </div>
        <p class="sr-only" role="status">Loading leadership profiles…</p>
      } @else {
        @for (group of leadershipGroups(); track group.key) {
          <div class="leadership-group">
            <h3>{{ group.title }}</h3>
            <p class="leadership-group__lede">{{ group.lede }}</p>

            @if (group.members.length) {
              <div class="leadership-grid">
                @for (leader of group.members; track leader.id) {
                  <article class="leader-card">
                    @if (leader.photo_url) {
                      <img
                        class="leader-card__photo"
                        [src]="leader.photo_url"
                        [alt]="leader.name"
                        loading="lazy"
                      />
                    } @else {
                      <span class="leader-card__photo leader-card__photo--empty" aria-hidden="true">
                        {{ initialsOf(leader.name) }}
                      </span>
                    }
                    <strong class="leader-card__name">{{ leader.name }}</strong>
                    @if (leader.position) {
                      <span class="leader-card__role">{{ leader.position }}</span>
                    }
                    @if (termOf(leader); as term) {
                      <span class="leader-card__term">{{ term }}</span>
                    }
                    @if (leader.bio) {
                      <p class="leader-card__bio">{{ leader.bio }}</p>
                    }
                  </article>
                }
              </div>
            } @else {
              <p class="leadership-empty">Leadership profiles are being updated.</p>
            }
          </div>
        }
      }

      <p class="leadership-more">
        <a routerLink="/leadership">View the full leadership page →</a>
      </p>
    </section>

    <section class="section section--divisions">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Competition format &amp; age brackets</p>
        <h2>Competitive across generations</h2>
        <p class="section__lede">
          A defining feature of ABCIN tournaments is their structured age-grade categorization,
          designed to keep matches competitive and physically safe across generations. Events
          typically split into two main divisions:
        </p>
      </div>

      <div class="division-grid">
        <article class="division-card division-card--active">
          <img
            class="division-card__photo"
            src="/images/news/all-stars-single-final-2025.jpg"
            alt="Player stretching for a smash during the All Stars singles final"
            loading="lazy"
          />
          <div class="division-card__body">
            <p class="division-card__label">Active Division</p>
            <h3>Open, high-tempo club play</h3>
            <p>
              Open to younger, high-tempo club players competing across all five disciplines:
            </p>
            <ul class="division-card__events">
              <li>Men’s Singles</li>
              <li>Women’s Singles</li>
              <li>Men’s Doubles</li>
              <li>Women’s Doubles</li>
              <li>Mixed Doubles</li>
            </ul>
          </div>
        </article>

        <article class="division-card division-card--veteran">
          <img
            class="division-card__photo"
            src="/images/news/all-stars-mixed-doubles-veterans.jpg"
            alt="Veteran mixed doubles pair walking off court together"
            loading="lazy"
          />
          <div class="division-card__body">
            <p class="division-card__label">Veteran Division</p>
            <h3>Lifelong participation, fairly matched</h3>
            <p>
              Divided into distinct age brackets that allow older enthusiasts and former national
              stars to compete against peers of similar physical conditioning:
            </p>
            <div class="division-card__brackets">
              <span>35 – 45</span>
              <span>46 – 55</span>
              <span>56+</span>
            </div>
            <p class="division-card__note">All veteran brackets compete in doubles events.</p>
          </div>
        </article>
      </div>
    </section>

    <section class="section section--secretariat">
      <div class="secretariat">
        <div class="secretariat__copy">
          <p class="eyebrow eyebrow--brand">Secretariat &amp; contact</p>
          <h2>Visit the ABCIN secretariat</h2>
          <p>
            Updates, tournament fixtures, and club notices are regularly posted on the
            Abcin Badminton Facebook Page, with directory details listed on Finelib.
          </p>
          <dl class="secretariat__details">
            <div>
              <dt>Headquarters</dt>
              <dd>National Stadium Package B Gymnasium, Kukwaba, Abuja, FCT.</dd>
            </div>
            <div>
              <dt>Official channels</dt>
              <dd>Abcin Badminton Facebook Page · Finelib</dd>
            </div>
          </dl>
        </div>
        <div class="secretariat__mark" aria-hidden="true">
          <img src="images/abcin-logo.png" alt="" width="148" height="148" />
        </div>
      </div>
    </section>
  `,
  styleUrl: './about-page.component.scss',
})
export class AboutPageComponent implements OnInit {
  private readonly leaderEndpoint = inject(LeaderEndpoint);

  private readonly leaders = signal<LeaderResource[]>([]);
  protected readonly leadersLoading = signal(true);

  /**
   * The three leadership groups, each with the one line of context the old
   * governance section used to spend three cards on. Rendered in this order
   * whether or not anyone has been published into them yet: an empty group
   * says so, rather than vanishing and leaving the reader to wonder whether
   * ABCIN has a Board of Trustees at all.
   */
  protected readonly leadershipGroups = computed(() =>
    [
      {
        key: 'bot',
        title: 'Board of Trustees',
        lede: 'The traditional and institutional patrons who safeguard the association and its direction.',
      },
      {
        key: 'exco',
        title: 'Executive Committee',
        lede: 'The elected officers who run ABCIN day to day — club registration, tournament sanctioning and the association’s partnerships.',
      },
      {
        key: 'past_chairman',
        title: 'Past Chairmen',
        lede: 'The chairmen who led the association before the current executive.',
      },
    ].map((group) => ({
      ...group,
      members: this.leaders().filter((leader) => leader.group === group.key),
    })),
  );

  protected readonly mandateCards: MandateCard[] = [
    {
      title: 'Grassroots Talent Discovery',
      body: 'By bringing together community, university, and paramilitary clubs across the country, ABCIN creates a competitive feeder system that identifies emerging players before they transition to state and national selections.',
    },
    {
      title: 'Inter-Club Cohesion & Networking',
      body: 'The association breaks down regional barriers by hosting rotational tournaments across different states, encouraging players from northern and southern clubs to travel, compete, and build lasting sporting relationships.',
    },
    {
      title: 'Active and Veteran Inclusion',
      body: 'Unlike purely elite federations focused solely on rankings, ABCIN champions lifelong participation. It structures competitions to accommodate both active elite players and veteran athletes whose experience and sponsorship sustain local clubs.',
    },
    {
      title: 'Recognition of Stakeholders',
      body: 'Through special awards during its national festivals, ABCIN honors administrators, patrons, coaches, and corporate supporters who fund and promote badminton at the local level.',
    },
  ];

  ngOnInit(): void {
    this.leaderEndpoint.list().subscribe({
      next: (leaders) => {
        this.leaders.set(leaders);
        this.leadersLoading.set(false);
      },
      error: () => this.leadersLoading.set(false),
    });
  }

  /** "March 2021 – Present" — terms read in words, never as ISO strings. */
  protected termOf(leader: LeaderResource): string {
    return formatTermRange(leader.term_start, leader.term_end);
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }
}
