import {Component, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {PublicPlayerProfileResource} from '../../api/models/public-player.model';
import {PublicPlayerEndpoint} from '../../api/endpoints/public-player.endpoint';
import {FORMAT_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {DATE_LONG} from '../../shared/date-formats';

/**
 * Public player profile — identity, approved club history and competitive
 * record from GET /public/players/{player_code}. Reachable from the public
 * players directory; no account or contact details are shown.
 */
@Component({
  standalone: true,
  selector: 'app-player-profile',
  imports: [...NAV_IMPORTS, ...FORMAT_IMPORTS],
  template: `
    <section class="profile-page">
      <a class="back-link" routerLink="/players">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 15 7 10l5.5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        All players
      </a>

      @if (loading()) {
        <p class="state">Loading player…</p>
      } @else if (loadError()) {
        <p class="state">
          {{ loadError() }}
          <a routerLink="/players">Back to the players list</a>
        </p>
      } @else if (player(); as player) {
        <header class="hero">
          <div class="hero__photo">
            @if (player.photo_url) {
              <img [src]="player.photo_url" [alt]="player.name" />
            } @else {
              <span aria-hidden="true">{{ initialsOf(player.name) }}</span>
            }
          </div>

          <div class="hero__copy">
            <p class="eyebrow">ABCIN Player</p>
            <h1>{{ player.name }}</h1>
            <p class="hero__meta">
              <span class="pill pill--code">{{ player.player_code }}</span>
              @if (player.category) {
                <span class="pill">{{ player.category }}</span>
              }
              @if (player.verified_year) {
                <span class="pill">Verified {{ player.verified_year }}</span>
              }
            </p>
            <p class="hero__club">
              @if (player.club; as club) {
                <a [routerLink]="['/clubs', club.id]">{{ club.name }}</a>
                @if (club.state) {
                  <span>· {{ club.state }}</span>
                }
              } @else {
                <span>No approved club yet</span>
              }
            </p>
          </div>

          <dl class="record">
            <div><dt>Wins</dt><dd>{{ player.record.wins }}</dd></div>
            <div><dt>Losses</dt><dd>{{ player.record.losses }}</dd></div>
            <div><dt>Matches</dt><dd>{{ player.record.matches }}</dd></div>
            <div><dt>Points</dt><dd>{{ player.record.points }}</dd></div>
          </dl>
        </header>

        <div class="columns">
          <section class="card">
            <h2>Clubs</h2>
            @if (player.memberships.length) {
              <ul class="clubs">
                @for (membership of player.memberships; track $index) {
                  <li>
                    <strong>{{ membership.club_name ?? 'Club' }}</strong>
                    <span>{{ membership.state ?? 'Nigeria' }} · {{ membership.type ?? 'member' }}</span>
                    @if (membership.approved_at) {
                      <span>Approved {{ membership.approved_at | date: DATE_LONG }}</span>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="muted">No approved club memberships yet.</p>
            }
          </section>

          <section class="card">
            <h2>Recent results</h2>
            @if (player.recent_results.length) {
              <table class="results">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Opponent</th>
                    <th>Tournament</th>
                    <th class="right">Result</th>
                    <th class="right">Points</th>
                  </tr>
                </thead>
                <tbody>
                  @for (result of player.recent_results; track result.id) {
                    <tr>
                      <td>{{ result.played_on ? (result.played_on | date: DATE_LONG) : '—' }}</td>
                      <td>{{ result.opponent_name ?? '—' }}</td>
                      <td>{{ result.tournament_name ?? '—' }}</td>
                      <td class="right">
                        <span class="result" [attr.data-result]="result.result">{{ result.result ?? '—' }}</span>
                      </td>
                      <td class="right">{{ result.points }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <p class="muted">No recorded matches yet.</p>
            }
          </section>
        </div>
      }
    </section>
  `,
  styles: `
    .profile-page { max-width: 1100px; margin: auto; min-height: 600px; padding: 56px 24px 88px; }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: .35rem;
      color: #6b7280;
      font-size: .85rem;
      font-weight: 600;
      text-decoration: none;
      margin-bottom: 1.5rem;
    }
    .back-link svg { width: 16px; height: 16px; }
    .back-link:hover { color: var(--abcin-bg); }

    .state { color: #6b7280; padding: 3rem 0; }
    .state a { color: var(--abcin-brand); font-weight: 700; }
    .muted { color: #6b7280; font-size: .9rem; }

    .hero {
      display: grid;
      grid-template-columns: 220px 1fr;
      gap: 28px;
      align-items: start;
      padding: 28px;
      border-radius: 16px;
      background: var(--abcin-bg);
      color: var(--abcin-white);
    }
    .hero__photo {
      width: 100%;
      aspect-ratio: 4 / 5;
      border-radius: 12px;
      overflow: hidden;
      background: #16202a;
      display: grid;
      place-items: center;
      font-size: 3rem;
      font-weight: 900;
      color: var(--abcin-brand);
    }
    .hero__photo img { width: 100%; height: 100%; object-fit: cover; }

    .eyebrow {
      margin: 0 0 .5rem;
      color: var(--abcin-brand);
      font-size: .72rem;
      font-weight: 800;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    h1 { margin: 0 0 .75rem; font-size: clamp(2rem, 4vw, 3rem); letter-spacing: -.03em; }

    .hero__meta { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 .9rem; }
    .pill {
      padding: .2rem .7rem;
      border-radius: 999px;
      background: rgb(255 255 255 / 12%);
      font-size: .72rem;
      font-weight: 700;
      letter-spacing: .06em;
      text-transform: uppercase;
    }
    .pill--code { background: rgb(22 163 74 / 22%); color: #86efac; }

    .hero__club { margin: 0; color: rgb(255 255 255 / 70%); font-size: .95rem; }
    .hero__club a { color: var(--abcin-white); font-weight: 700; }

    .record {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin: 4px 0 0;
      padding-top: 20px;
      border-top: 1px solid rgb(255 255 255 / 12%);
    }
    .record div { display: grid; gap: 2px; }
    .record dt { color: rgb(255 255 255 / 60%); font-size: .72rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .record dd { margin: 0; font-size: 1.6rem; font-weight: 800; }

    .columns { display: grid; grid-template-columns: 340px 1fr; gap: 20px; margin-top: 24px; }
    .card {
      padding: 22px;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      background: white;
    }
    .card h2 { margin: 0 0 1rem; font-size: 1.05rem; letter-spacing: -.01em; }

    .clubs { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
    .clubs li { display: grid; gap: 2px; padding-bottom: 12px; border-bottom: 1px solid #f1f3f5; }
    .clubs li:last-child { border-bottom: 0; padding-bottom: 0; }
    .clubs span { color: #6b7280; font-size: .82rem; }

    .results { width: 100%; border-collapse: collapse; font-size: .88rem; }
    .results th {
      padding: 0 .5rem .6rem;
      color: #6b7280;
      font-size: .7rem;
      font-weight: 800;
      letter-spacing: .08em;
      text-align: left;
      text-transform: uppercase;
    }
    .results td { padding: .6rem .5rem; border-top: 1px solid #f1f3f5; }
    .results .right { text-align: right; }
    .result {
      padding: .15rem .55rem;
      border-radius: 999px;
      background: #f3f4f6;
      font-size: .7rem;
      font-weight: 800;
      text-transform: uppercase;
    }
    .result[data-result='win'] { background: rgb(22 163 74 / 12%); color: #15803d; }
    .result[data-result='loss'] { background: rgb(220 38 38 / 10%); color: #b91c1c; }

    @media (max-width: 900px) {
      .hero { grid-template-columns: 160px 1fr; }
      .columns { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .hero { grid-template-columns: 1fr; }
      .hero__photo { max-width: 220px; }
      .record { grid-template-columns: repeat(2, 1fr); }
    }
  `,
})
export class PlayerProfileComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly publicPlayerEndpoint = inject(PublicPlayerEndpoint);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly player = signal<PublicPlayerProfileResource | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');

    if (!code) {
      this.loading.set(false);
      this.loadError.set('That player link is missing its player code.');

      return;
    }

    this.publicPlayerEndpoint.details(code).subscribe({
      next: (player) => {
        this.player.set(player);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set('That player could not be found.');
      },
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
