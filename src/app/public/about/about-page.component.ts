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
                  </article>
                }
              </div>
            } @else {
              <p class="leadership-empty">These profiles are being updated.</p>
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
        </article>

        <article class="division-card division-card--veteran">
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
  styles: `
    :host { display: block; background: #fff; color: var(--abcin-bg); }
    .eyebrow {
      margin: 0 0 .75rem;
      color: #34d399;
      font-size: .75rem;
      font-weight: 800;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .eyebrow--brand { color: var(--abcin-brand); }
    .eyebrow--light { color: #86efac; }

    /* Hero ---------------------------------------------------------------- */
    .about-hero {
      background:
        radial-gradient(circle at 82% 18%, rgb(22 163 74 / 38%), transparent 46%),
        radial-gradient(circle at 8% 90%, rgb(22 163 74 / 22%), transparent 42%),
        linear-gradient(135deg, #06281a 0%, #0b3b26 45%, #111827 100%);
      color: #fff;
      padding: 88px 24px 64px;
    }
    .about-hero__inner { max-width: 980px; margin: 0 auto; text-align: center; }
    .about-hero h1 {
      margin: 0 0 1.25rem;
      font-size: clamp(2.6rem, 6vw, 4.6rem);
      line-height: 1.02;
      letter-spacing: -.045em;
    }
    .about-hero__lede {
      margin: 0 auto;
      max-width: 780px;
      color: rgb(255 255 255 / 82%);
      font-size: 1.08rem;
      line-height: 1.7;
    }
    .about-hero__actions {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 2rem;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: .8rem 1.5rem;
      border-radius: 999px;
      font-weight: 700;
      font-size: .92rem;
      text-decoration: none;
      transition: transform .15s ease, background .15s ease;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn--primary { background: var(--abcin-brand); color: #fff; }
    .btn--primary:hover { background: #15803d; }
    .btn--ghost {
      color: #fff;
      border: 1px solid rgb(255 255 255 / 38%);
      background: rgb(255 255 255 / 6%);
    }
    .btn--ghost:hover { background: rgb(255 255 255 / 14%); }

    .about-hero__stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      max-width: 1080px;
      margin: 56px auto 0;
    }
    .about-hero__stats article {
      padding: 22px 18px;
      border-radius: 16px;
      background: rgb(255 255 255 / 8%);
      border: 1px solid rgb(255 255 255 / 12%);
      backdrop-filter: blur(6px);
      text-align: center;
    }
    .about-hero__stats strong {
      display: block;
      font-size: clamp(1.8rem, 4vw, 2.5rem);
      letter-spacing: -.03em;
      color: #86efac;
    }
    .about-hero__stats span {
      display: block;
      margin-top: .35rem;
      color: rgb(255 255 255 / 76%);
      font-size: .85rem;
    }

    /* Shared section shell ------------------------------------------------ */
    .section { max-width: 1180px; margin: 0 auto; padding: 76px 24px; }
    .section__head { max-width: 800px; margin-bottom: 2.5rem; }
    .section__head h2 {
      margin: 0 0 .8rem;
      font-size: clamp(1.9rem, 3.6vw, 2.8rem);
      line-height: 1.1;
      letter-spacing: -.035em;
    }
    .section__lede { margin: 0; color: #4b5563; line-height: 1.7; }
    .section--intro { padding-bottom: 32px; }

    /* Mandate cards ------------------------------------------------------- */
    .mandate-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .mandate-card {
      position: relative;
      padding: 28px;
      border-radius: 20px;
      background: var(--abcin-panel-tint);
      border: 1px solid #dfece4;
      overflow: hidden;
    }
    .mandate-card__index {
      font-size: .78rem;
      font-weight: 800;
      letter-spacing: .12em;
      color: var(--abcin-brand);
    }
    .mandate-card h3 { margin: .5rem 0 .6rem; font-size: 1.2rem; letter-spacing: -.01em; }
    .mandate-card p { margin: 0; color: #4b5563; line-height: 1.65; font-size: .95rem; }

    /* Divisions ----------------------------------------------------------- */
    .division-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .division-card {
      padding: 32px;
      border-radius: 22px;
      border: 1px solid #e5e7eb;
    }
    .division-card--active { background: #f0fdf4; border-color: #bbf7d0; }
    .division-card--veteran { background: #111827; color: #fff; border-color: #1f2937; }
    .division-card__label {
      margin: 0 0 .5rem;
      font-size: .74rem;
      font-weight: 800;
      letter-spacing: .15em;
      text-transform: uppercase;
      color: var(--abcin-brand);
    }
    .division-card--veteran .division-card__label { color: #86efac; }
    .division-card h3 { margin: 0 0 .75rem; font-size: 1.45rem; letter-spacing: -.02em; }
    .division-card > p { margin: 0 0 1rem; line-height: 1.65; font-size: .95rem; color: #4b5563; }
    .division-card--veteran > p { color: rgb(255 255 255 / 74%); }
    .division-card__events {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .division-card__events li {
      padding: 10px 12px;
      border-radius: 10px;
      background: #fff;
      border: 1px solid #d1fae5;
      font-size: .88rem;
      font-weight: 600;
    }
    .division-card__brackets {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 1rem;
    }
    .division-card__brackets span {
      padding: 10px 18px;
      border-radius: 999px;
      background: rgb(22 163 74 / 18%);
      border: 1px solid rgb(134 239 172 / 35%);
      color: #86efac;
      font-weight: 800;
      font-size: .95rem;
    }
    .division-card__note { margin: 0; font-size: .85rem; color: rgb(255 255 255 / 60%) !important; }

    /* Secretariat --------------------------------------------------------- */
    .section--secretariat { padding-top: 40px; }
    .secretariat {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 28px;
      align-items: center;
      padding: 40px;
      border-radius: 26px;
      background: var(--abcin-panel-tint);
      border: 1px solid #dfece4;
    }
    .secretariat__copy h2 { margin: 0 0 .8rem; font-size: clamp(1.7rem, 3vw, 2.3rem); letter-spacing: -.03em; }
    .secretariat__copy > p { margin: 0 0 1.5rem; color: #4b5563; line-height: 1.65; }
    .secretariat__details { display: grid; gap: 14px; margin: 0; }
    .secretariat__details div { padding-left: 14px; border-left: 3px solid var(--abcin-brand); }
    .secretariat__details dt {
      font-size: .72rem;
      font-weight: 800;
      letter-spacing: .12em;
      text-transform: uppercase;
      color: #6b7280;
    }
    .secretariat__details dd { margin: 4px 0 0; font-weight: 600; }
    .secretariat__mark { display: grid; place-items: center; }
    .secretariat__mark img { width: min(180px, 60vw); height: auto; filter: drop-shadow(0 16px 28px rgb(17 24 39 / 18%)); }

    /* Leadership ---------------------------------------------------------- */
    .section--leadership { border-top: 1px solid #eef2f7; }
    .leadership-group { margin-bottom: 2.5rem; }
    .leadership-group { text-align: center; }
    .leadership-group h3 {
      margin: 0 0 .5rem;
      font-size: 1.2rem;
      letter-spacing: -.01em;
    }
    /* One line of context per group — this is what the three governance
       cards used to say at length. */
    .leadership-group__lede {
      max-width: 62ch;
      margin: 0 auto 1.4rem;
      color: #4b5563;
      font-size: .93rem;
      line-height: 1.65;
    }
    /* auto-fit + justify-content centres the row rather than letting two
       trustees hug the left edge of a four-column track. Caps each card so a
       full roster still reads as a grid, not stretched tiles. */
    .leadership-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 212px));
      justify-content: center;
      gap: 18px;
    }
    .leader-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 24px 18px;
      border-radius: 18px;
      background: #fff;
      border: 1px solid #e5e7eb;
      box-shadow: 0 14px 34px rgb(17 24 39 / 7%);
      text-align: center;
    }
    .leader-card__photo {
      width: 132px;
      height: 132px;
      border-radius: 50%;
      object-fit: cover;
      background: #f3f4f6;
      border: 3px solid #dcfce7;
      margin-bottom: .35rem;
    }
    .leader-card__photo--empty {
      display: grid;
      place-items: center;
      color: var(--abcin-brand);
      font-weight: 800;
      font-size: 1.5rem;
    }
    .leader-card__name { font-size: 1.02rem; line-height: 1.3; }
    .leader-card__role { color: var(--abcin-brand); font-size: .82rem; font-weight: 700; }
    .leader-card__term {
      color: #6b7280;
      font-size: .78rem;
      text-align: center;
    }
    .leader-card--skeleton { align-items: center; }
    .skeleton { display: block; background: #e5e7eb; border-radius: 8px; }
    .skeleton--photo { width: 132px; height: 132px; border-radius: 50%; margin-bottom: 8px; }
    .skeleton--line { width: 70%; height: 14px; margin-top: 6px; }
    .skeleton--short { width: 45%; }
    .leadership-empty { margin: 0; color: #6b7280; font-size: .9rem; font-style: italic; }
    .leadership-more { margin: 2rem 0 0; text-align: center; }
    .leadership-more a {
      color: var(--abcin-brand);
      font-weight: 700;
      text-decoration: none;
    }
    .leadership-more a:hover { text-decoration: underline; }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    /* Responsive ---------------------------------------------------------- */
    @media (max-width: 1024px) {
      .about-hero__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 820px) {
      .mandate-grid,
      .division-grid,
      .secretariat { grid-template-columns: 1fr; }
      .section { padding: 56px 20px; }
      .secretariat { padding: 28px 22px; }
    }
    @media (max-width: 540px) {
      .division-card__events { grid-template-columns: 1fr; }
      .about-hero { padding: 64px 18px 48px; }
    }
  `,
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
