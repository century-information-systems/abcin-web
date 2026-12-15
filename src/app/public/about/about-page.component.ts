import {NgTemplateOutlet} from '@angular/common';
import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {LeaderEndpoint} from '../../api/endpoints/leader.endpoint';
import {LeaderResource} from '../../api/models/leader.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {AFFILIATIONS} from '../../shared/affiliations';

interface MandateCard {
  title: string;
  body: string;
}

interface FlagshipTournament {
  name: string;
  venue: string;
  detail: string;
}

/**
 * Public "About Us" page — ABCIN's story, mandate, governance, competition
 * format, flagship tournaments, secretariat, and the uploaded leadership
 * roster (Board of Trustees, Executive Committee, Past Chairmen).
 */
@Component({
  standalone: true,
  selector: 'app-about-page',
  imports: [...NAV_IMPORTS, NgTemplateOutlet],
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

    <section class="section section--governance">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Governance &amp; leadership structure</p>
        <h2>Steered by clubs, for clubs</h2>
        <p class="section__lede">
          ABCIN operates through an executive management committee and a Board of Trustees that
          coordinate club registration, tournament sanctioning, and partnerships with the BFN and
          state sports commissions.
        </p>
      </div>

      <div class="governance-grid">
        <article class="governance-card">
          <div class="governance-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 3 3 7.5 12 12l9-4.5L12 3zm-6 7.7V16c0 1.9 2.7 3.5 6 3.5s6-1.6 6-3.5v-5.3L12 14 6 10.7z"/></svg>
          </div>
          <h3>Board of Trustees</h3>
          <p>
            Headed by traditional and institutional patrons — including His Royal Highness,
            Alhaji Abubakar Umar Ibn Suleiman (the Mai Bade), who serves as Chairman of the Board
            of Trustees and Royal Father of Nigerian badminton players.
          </p>
        </article>

        <article class="governance-card">
          <div class="governance-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 1a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-5 1.3-5 3v2h6v-2c0-.7.3-1.4.8-2H8zm8 0c-3.1 0-6 1.6-6 3.5V20h12v-2.5c0-1.9-2.9-3.5-6-3.5z"/></svg>
          </div>
          <h3>Executive Leadership</h3>
          <p>
            Managed by an elected Chairman, Vice Chairman, Secretary General, and Treasurer.
            Notable figures who have steered the association include Chairman Alhaji Mohammed
            Lawal Bello (widely known as “BOSS”) and Secretary General Kolo Jibrin Mamman.
          </p>
        </article>

        <article class="governance-card">
          <div class="governance-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3zm-1 14-3-3 1.4-1.4L11 13.2l4.6-4.6L17 10l-6 6z"/></svg>
          </div>
          <h3>Membership &amp; Compliance</h3>
          <p>
            To participate in ABCIN-sanctioned events, athletes must belong to a financially
            up-to-date, registered member club and undergo strict age-verification screening
            (using NIN, driver’s licenses, or international passports) to maintain fair play
            across veteran brackets.
          </p>
        </article>
      </div>
    </section>

    <section class="section section--affiliations" aria-labelledby="about-affiliations-title">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Affiliations &amp; governing bodies</p>
        <h2 id="about-affiliations-title">Connected to the game worldwide</h2>
        <p class="section__lede">
          ABCIN works alongside the national, continental and world bodies that govern,
          sanction and grow badminton.
        </p>
      </div>

      <div class="affiliations-grid">
        @for (affiliation of affiliations; track affiliation.short) {
          <article class="affiliation-card">
            <div class="affiliation-card__top">
              <span class="affiliation-card__logo">
                <img [src]="affiliation.logo" [alt]="affiliation.name + ' logo'" loading="lazy" />
              </span>
              <span class="affiliation-card__role">{{ affiliation.role }}</span>
            </div>
            <h3>{{ affiliation.name }}</h3>
            <p>{{ affiliation.description }}</p>
            <a
              class="affiliation-card__link"
              [href]="affiliation.website"
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit website
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 5h8v8M15 5l-9 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </a>
          </article>
        }
      </div>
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

    <section class="section section--flagship">
      <div class="section__head">
        <p class="eyebrow eyebrow--light">Flagship tournaments &amp; partnerships</p>
        <h2>Where the best of Nigerian club badminton meets</h2>
        <p class="section__lede">
          Beyond its own annual national championships, ABCIN co-hosts and sanctions major
          regional tournaments in partnership with host clubs, state associations, and
          traditional institutions.
        </p>
      </div>

      <div class="flagship-grid">
        @for (event of flagshipTournaments; track event.name; let i = $index) {
          <article class="flagship-card">
            <span class="flagship-card__index" aria-hidden="true">{{ (i + 1).toString().padStart(2, '0') }}</span>
            <h3>{{ event.name }}</h3>
            <p class="flagship-card__venue">{{ event.venue }}</p>
            <p class="flagship-card__detail">{{ event.detail }}</p>
          </article>
        }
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

    <section class="section section--leadership" aria-labelledby="about-leadership-title">
      <div class="section__head">
        <p class="eyebrow eyebrow--brand">Leadership</p>
        <h2 id="about-leadership-title">The people behind ABCIN</h2>
        <p class="section__lede">
          Meet the Executive Committee, Past Chairmen, and Board of Trustees guiding the
          association.
        </p>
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
      } @else if (hasLeaders()) {
        @if (boardOfTrustees().length) {
          <div class="leadership-group">
            <h3>Board of Trustees</h3>
            <div class="leadership-grid">
              @for (leader of boardOfTrustees(); track leader.id) {
                <ng-container *ngTemplateOutlet="leaderCard; context: {$implicit: leader}" />
              }
            </div>
          </div>
        }

        @if (executive().length) {
          <div class="leadership-group">
            <h3>Executive Committee</h3>
            <div class="leadership-grid">
              @for (leader of executive(); track leader.id) {
                <ng-container *ngTemplateOutlet="leaderCard; context: {$implicit: leader}" />
              }
            </div>
          </div>
        }

        @if (pastChairmen().length) {
          <div class="leadership-group">
            <h3>Past Chairmen</h3>
            <div class="leadership-grid">
              @for (leader of pastChairmen(); track leader.id) {
                <ng-container *ngTemplateOutlet="leaderCard; context: {$implicit: leader}" />
              }
            </div>
          </div>
        }
      } @else {
        <p class="leadership-empty">Leadership profiles will be published here shortly.</p>
      }

      <ng-template #leaderCard let-leader>
        <article class="leader-card">
          @if (leader.photo_url) {
            <img class="leader-card__photo" [src]="leader.photo_url" [alt]="leader.name" />
          } @else {
            <span class="leader-card__photo leader-card__photo--empty" aria-hidden="true">
              {{ initialsOf(leader.name) }}
            </span>
          }
          <strong class="leader-card__name">{{ leader.name }}</strong>
          @if (leader.position) {
            <span class="leader-card__role">{{ leader.position }}</span>
          }
          @if (leader.term_start || leader.term_end) {
            <span class="leader-card__term">
              {{ leader.term_start ?? '—' }} – {{ leader.term_end ?? 'Present' }}
            </span>
          }
          @if (leader.bio) {
            <p class="leader-card__bio">{{ leader.bio }}</p>
          }
        </article>
      </ng-template>

      <p class="leadership-more">
        <a routerLink="/leadership">View the full leadership page →</a>
      </p>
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

    /* Governance ---------------------------------------------------------- */
    .section--governance { background: var(--abcin-panel-tint); max-width: none; }
    .section--governance > * { max-width: 1180px; margin-left: auto; margin-right: auto; }
    .section--governance .section__head { margin-left: auto; margin-right: auto; }
    .governance-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      max-width: 1180px;
      margin: 0 auto;
    }
    .governance-card {
      padding: 28px;
      border-radius: 20px;
      background: #fff;
      box-shadow: 0 18px 44px rgb(17 24 39 / 7%);
      border: 1px solid #e5e7eb;
    }
    .governance-card__icon {
      display: inline-grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: #dcfce7;
      margin-bottom: 1.1rem;
    }
    .governance-card__icon svg { width: 26px; height: 26px; fill: var(--abcin-brand); }
    .governance-card h3 { margin: 0 0 .6rem; font-size: 1.15rem; }
    .governance-card p { margin: 0; color: #4b5563; line-height: 1.65; font-size: .93rem; }
    
    /* Affiliations -------------------------------------------------------- */
    .section--affiliations { padding-top: 40px; }
    .affiliations-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
    }
    .affiliation-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 26px;
      border-radius: 18px;
      background: #fff;
      border: 1px solid #e5e7eb;
      box-shadow: 0 12px 28px rgb(17 24 39 / 5%);
    }
    .affiliation-card__top { display: flex; align-items: center; gap: 12px; }
    .affiliation-card__logo {
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      width: 92px;
      height: 56px;
      padding: 7px 10px;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      background: #fff;
      box-shadow: 0 1px 2px rgb(17 24 39 / 4%);
    }
    .affiliation-card__logo img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .affiliation-card__role {
      color: #6b7280;
      font-size: .68rem;
      font-weight: 800;
      letter-spacing: .12em;
      text-transform: uppercase;
    }
    .affiliation-card h3 { margin: 2px 0 0; font-size: 1.08rem; line-height: 1.3; letter-spacing: -.01em; }
    .affiliation-card p { flex: 1; margin: 0; color: #4b5563; font-size: .9rem; line-height: 1.65; }
    .affiliation-card__link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      align-self: flex-start;
      color: var(--abcin-brand);
      font-size: .84rem;
      font-weight: 800;
      text-decoration: none;
    }
    .affiliation-card__link svg { width: 15px; height: 15px; transition: transform .15s ease; }
    .affiliation-card__link:hover { text-decoration: underline; }
    .affiliation-card__link:hover svg { transform: translate(2px, -2px); }
    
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

    /* Flagship tournaments ------------------------------------------------ */
    .section--flagship {
      max-width: none;
      background: linear-gradient(160deg, #111827 0%, #0b3b26 100%);
      color: #fff;
    }
    .section--flagship > * { max-width: 1180px; margin-left: auto; margin-right: auto; }
    .section--flagship .section__head { margin-left: auto; margin-right: auto; }
    .section--flagship .section__lede { color: rgb(255 255 255 / 74%); }
    .flagship-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 18px;
      max-width: 1180px;
      margin: 0 auto;
    }
    .flagship-card {
      padding: 24px;
      border-radius: 18px;
      background: rgb(255 255 255 / 7%);
      border: 1px solid rgb(255 255 255 / 12%);
    }
    .flagship-card__index {
      font-size: .75rem;
      font-weight: 800;
      letter-spacing: .14em;
      color: #86efac;
    }
    .flagship-card h3 { margin: .55rem 0 .45rem; font-size: 1.05rem; line-height: 1.3; }
    .flagship-card__venue {
      margin: 0 0 .5rem;
      color: #86efac;
      font-size: .8rem;
      font-weight: 700;
    }
    .flagship-card__detail { margin: 0; color: rgb(255 255 255 / 74%); font-size: .86rem; line-height: 1.6; }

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
    .leadership-group h3 {
      margin: 0 0 1rem;
      font-size: 1.2rem;
      letter-spacing: -.01em;
    }
    .leadership-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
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
      width: 104px;
      height: 104px;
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
    .leader-card__term { color: #6b7280; font-size: .78rem; }
    .leader-card__bio {
      margin: .45rem 0 0;
      color: #4b5563;
      font-size: .82rem;
      line-height: 1.55;
    }
    .leader-card--skeleton { align-items: center; }
    .skeleton { display: block; background: #e5e7eb; border-radius: 8px; }
    .skeleton--photo { width: 104px; height: 104px; border-radius: 50%; margin-bottom: 8px; }
    .skeleton--line { width: 70%; height: 14px; margin-top: 6px; }
    .skeleton--short { width: 45%; }
    .leadership-empty { color: #6b7280; }
    .leadership-more { margin: 2rem 0 0; text-align: center; }
    .leadership-more a {
      color: var(--abcin-brand);
      font-weight: 700;
      text-decoration: none;
    }
    .leadership-more a:hover { text-decoration: underline; }

    /* Responsive ---------------------------------------------------------- */
    @media (max-width: 1024px) {
      .about-hero__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .governance-grid { grid-template-columns: 1fr; }
      .flagship-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .leadership-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 820px) {
      .mandate-grid,
      .division-grid,
      .secretariat { grid-template-columns: 1fr; }
      .section { padding: 56px 20px; }
      .secretariat { padding: 28px 22px; }
      .leadership-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .affiliations-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 540px) {
      .flagship-grid { grid-template-columns: 1fr; }
      .leadership-grid { grid-template-columns: 1fr; }
      .division-card__events { grid-template-columns: 1fr; }
      .about-hero { padding: 64px 18px 48px; }
    }
  `,
})
export class AboutPageComponent implements OnInit {
  private readonly leaderEndpoint = inject(LeaderEndpoint);

  private readonly leaders = signal<LeaderResource[]>([]);
  protected readonly leadersLoading = signal(true);
  protected readonly affiliations = AFFILIATIONS;

  protected readonly boardOfTrustees = computed(() =>
    this.leaders().filter((leader) => leader.group === 'bot'),
  );
  protected readonly executive = computed(() =>
    this.leaders().filter((leader) => leader.group === 'exco'),
  );
  protected readonly pastChairmen = computed(() =>
    this.leaders().filter((leader) => leader.group === 'past_chairman'),
  );
  protected readonly hasLeaders = computed(() => this.leaders().length > 0);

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

  protected readonly flagshipTournaments: FlagshipTournament[] = [
    {
      name: 'ABCIN National Badminton Championship & Festival',
      venue: 'Moshood Abiola National Stadium, Abuja',
      detail: 'The association’s premier annual gathering — frequently staged in Abuja — drawing over 70 clubs for a week of competition and stakeholder awards.',
    },
    {
      name: 'Lamido Fombina Badminton Championship',
      venue: 'FCE Yola Badminton Hall, Yola',
      detail: 'Organized in collaboration with Fombina Badminton Club at the Federal College of Education (FCE) Yola Badminton Hall, featuring active and veteran categories.',
    },
    {
      name: 'Governor Caleb Mutfwang Badminton Championship',
      venue: 'National Sports Commission Indoor Hall, Jos',
      detail: 'Staged alongside Rockcity Badminton Club and the Plateau State Badminton Association.',
    },
    {
      name: 'Regional & Peace Tournaments',
      venue: 'Kaduna · Bauchi (Yankari)',
      detail: 'Includes collaborations on the Arewa Badminton Championships and community peace-and-unity tournaments across states like Kaduna and Bauchi (Yankari).',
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

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }
}
