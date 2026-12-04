import {Component, inject, OnInit} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {TournamentResource} from '../../api/models/tournament.model';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {NAV_IMPORTS} from '../../shared/shared-imports';

@Component({
  standalone: true,
  selector: 'app-tournament-detail',
  imports: [...NAV_IMPORTS],
  template: `
    @if (tournament) {
      <article class="detail">
        <a routerLink="/">← Home</a>
        <p class="eyebrow">Upcoming tournament</p>
        <h1>{{ tournament.name }}</h1>
        <div class="facts">
          <div><small>Date</small><strong>{{ tournament.day }} {{ tournament.month }} 2026</strong></div>
          <div><small>Location</small><strong>{{ tournament.location }}</strong></div>
          <div><small>Registration</small><strong>Open</strong></div>
        </div>
        <a class="action" routerLink="/auth/register">Register</a>
      </article>
    } @else {
      <article class="detail">
        <a routerLink="/">← Home</a>
        <h1>Tournament not found</h1>
        <p>That tournament may have been removed or the link may be incorrect.</p>
      </article>
    }
  `,
  styles: `
    .detail { max-width: 980px; min-height: 600px; margin: auto; padding: 72px 24px; }
    a { color: var(--abcin-brand); font-weight: 800; text-decoration: none; }
    .eyebrow { margin-top: 48px; color: var(--abcin-brand); text-transform: uppercase; font-weight: 800; }
    h1 { font-size: clamp(2.5rem, 7vw, 5rem); letter-spacing: -.05em; }
    .facts { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin: 36px 0; }
    .facts div { display:flex; flex-direction:column; gap:8px; padding:24px; border-radius:12px; background:white; }
    .facts small { color:#6b7280; text-transform:uppercase; }
    .action { display:inline-flex; margin-top:20px; padding:14px 22px; border-radius:6px; background:var(--abcin-brand); color:white; }
    @media (max-width:760px) { .facts { grid-template-columns:1fr; } }
  `,
})
export class TournamentDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly tournamentEndpoint = inject(TournamentEndpoint);
  protected tournament: TournamentResource | null = null;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.tournamentEndpoint.details(slug).subscribe((response) => (this.tournament = response.data));
  }
}
