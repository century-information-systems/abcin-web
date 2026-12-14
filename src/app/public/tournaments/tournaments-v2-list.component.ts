import {Component, OnInit, inject, input, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentV2} from '../../api/models/tournament-v2.model';
import {formatLongDateRange} from '../../shared/date-formats';

@Component({selector: 'app-tournaments-v2-list', standalone: true, imports: [RouterLink], template: `
  <main class="list" [class.list--embedded]="embedded()">
    @if (!embedded()) {<header><p>ABCIN calendar</p><h1>Tournaments</h1><p>Find an event and enter with your player account.</p></header>}
    <div class="cards">@for (event of tournaments(); track event.id) {
      <article><time>{{ formatRange(event.start_date, event.end_date) }}</time><div><h2>{{ event.name }}</h2><p>{{ event.venue }}{{ event.state ? ', ' + event.state : '' }}</p>
        <small>{{ event.events.length }} events · {{ event.fee_model === 'free' ? 'Free entry' : 'Entry fee applies' }}</small></div>
        <a [routerLink]="[baseRoute(), event.slug]">View tournament</a></article>
    } @empty { <p class="empty">No tournaments are published yet. Check back soon.</p> }</div>
  </main>`, styles: [`
    .list{max-width:1100px;margin:auto;padding:3rem 1rem 5rem;color:#17233b}.list--embedded{max-width:none;margin:0;padding:0}.list header{margin-bottom:2rem}.list header p:first-child{color:#137d40;font-weight:700}.list h1{font-size:clamp(2.5rem,5vw,4rem);margin:.2rem 0;letter-spacing:-.05em}.cards{border-top:2px solid #17233b}.cards article{display:grid;grid-template-columns:8rem 1fr auto;align-items:center;gap:1.5rem;padding:1.5rem 0;border-bottom:1px solid #ccd5dd}.cards time{font-weight:800;font-size:1.05rem;line-height:1.35;color:#137d40}.cards h2{margin:0}.cards p{margin:.3rem 0;color:#596676}.cards small{color:#596676}.cards a{background:#137d40;color:white;padding:.7rem 1rem;border-radius:.45rem;text-decoration:none}.empty{padding:3rem 0;color:#596676}@media(max-width:700px){.cards article{grid-template-columns:1fr;gap:.5rem}.cards a{width:max-content}}`]
})
export class TournamentsV2ListComponent implements OnInit {
  // Rendered inside the player portal (which supplies its own header and
  // padding), so the public page head and outer spacing are dropped.
  readonly embedded = input(false);
  readonly baseRoute = input('/tournaments');
  private readonly api = inject(TournamentV2Endpoint);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly formatRange = formatLongDateRange;
  ngOnInit(): void { this.api.publicList().subscribe(data => this.tournaments.set(data)); }
}
