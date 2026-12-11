import {Component, OnInit, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Store} from '@ngrx/store';
import {GameResultV2, GameResultsV2Endpoint} from '../../api/endpoints/game-results-v2.endpoint';
import {NotificationActions} from '../../store/notification/notification.actions';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';

@Component({selector: 'app-tournament-results', standalone: true, imports: [FormsModule], styleUrl: './tournament-results.component.scss', template: `
  <main class="results"><header><h1>Results</h1><p>Record standalone matches and review results entered from tournament draws.</p></header>
    <section><div class="section-heading"><h2>New standalone result</h2><p>Use this for matches outside a tournament draw.</p></div><div class="fields"><label>Event<select [(ngModel)]="category"><option value="">Choose event</option>@for (event of categories(); track event) { <option [value]="event">{{ event }}</option> }</select></label><label>Side A (names separated by /)<input [(ngModel)]="sideA" placeholder="Player or pair" /></label>
      <label>Side B (names separated by /)<input [(ngModel)]="sideB" placeholder="Player or pair" /></label>
      <label>Winner<select [(ngModel)]="winner"><option value="a">Side A</option><option value="b">Side B</option></select></label>
      <label>Score<input [(ngModel)]="score" placeholder="21-18, 21-15" /></label><label>Date played<input type="date" [(ngModel)]="playedOn" /></label></div>
      <button type="button" (click)="save()">Save result</button></section>
    <section><div class="section-heading"><h2>Recent results</h2><p>Scores recorded across tournaments and standalone matches.</p></div>@for (result of rows(); track result.id) { <article><div><strong>{{ result.side_a.join(' / ') }} vs {{ result.side_b.join(' / ') }}</strong><p>{{ result.category }} · {{ result.played_on }} · {{ result.bracket_match_id ? 'Tournament draw' : 'Standalone' }}</p></div><b>{{ result.score }}</b></article> } @empty { <p class="results-empty">No results recorded yet.</p> }</section>
  </main>`, styles: [`.results{max-width:1000px;margin:auto;padding:2rem 1rem 4rem;color:#17233b}.results h1{font-size:clamp(2rem,4vw,3rem);margin:0}.results header p{color:#5b6574}.results section{background:white;border:1px solid #d7dde5;border-radius:.6rem;padding:1.5rem;margin:1.5rem 0}.fields{display:grid;grid-template-columns:repeat(2,1fr);gap:1rem}.fields label{display:grid;gap:.4rem;font-weight:600}.fields input,.fields select{border:1px solid #b9c4d0;border-radius:.4rem;padding:.65rem;font:inherit}.results button{background:#137d40;color:white;border:0;border-radius:.4rem;padding:.7rem 1rem;margin-top:1rem;cursor:pointer}.results article{display:flex;justify-content:space-between;gap:1rem;border-top:1px solid #d7dde5;padding:1rem 0}.results article p{color:#5b6574;margin:.2rem 0}@media(max-width:650px){.fields{grid-template-columns:1fr}}`]})
export class TournamentResultsComponent implements OnInit {
  private readonly api = inject(GameResultsV2Endpoint); private readonly store = inject(Store);
  private readonly tournaments = inject(TournamentV2Endpoint);
  protected readonly rows = signal<GameResultV2[]>([]);
  protected readonly categories = signal<string[]>([]);
  protected category = ''; protected sideA = ''; protected sideB = ''; protected winner: 'a' | 'b' = 'a'; protected score = ''; protected playedOn = new Date().toISOString().slice(0, 10);
  ngOnInit(): void { this.load(); this.tournaments.catalog().subscribe(data => this.categories.set(Object.values(data).map(event => event.name))); }
  protected save(): void { const side_a = this.sideA.split('/').map(s => s.trim()).filter(Boolean); const side_b = this.sideB.split('/').map(s => s.trim()).filter(Boolean); this.api.create({category: this.category, side_a, side_b, winner: this.winner, score: this.score, played_on: this.playedOn}).subscribe({next: () => { this.load(); this.sideA = ''; this.sideB = ''; this.score = ''; this.store.dispatch(NotificationActions.show({level:'success',message:'Result saved.'})); }, error: err => this.store.dispatch(NotificationActions.show({level:'error',message:err.error?.message ?? 'Could not save result.'}))}); }
  private load(): void { this.api.list().subscribe(data => this.rows.set(data)); }
}
