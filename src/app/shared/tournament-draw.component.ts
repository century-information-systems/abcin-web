import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {Store} from '@ngrx/store';
import {BracketMatchV2, BracketV2Endpoint, BracketViewV2} from '../api/endpoints/bracket-v2.endpoint';
import {NotificationActions} from '../store/notification/notification.actions';

@Component({selector: 'app-tournament-draw', standalone: true, imports: [RouterLink, FormsModule], template: `
  <main class="draw"><a [routerLink]="editable() ? '/admin/tournaments' : '/tournaments'">Back to tournaments</a>
    <header><div><span>Event draw</span><h1>{{ view()?.bracket?.format?.replaceAll('_', ' ') || 'Tournament draw' }}</h1><p class="draw-subtitle">{{ view()?.bracket?.status === 'draft' ? 'Review the matches before publishing.' : view() ? 'Follow rounds and record match results.' : 'Generate a draw to arrange the approved entries.' }}</p></div>
      @if (editable()) { <div class="actions">@if (!view()) { <button class="action-primary" type="button" (click)="generate('random')">Generate random draw</button><button type="button" (click)="generate('manual')">Use entry order</button> }
        @if (view()?.bracket?.status === 'draft') { <button type="button" (click)="reseed()">Reseed</button><button class="action-primary" type="button" (click)="publish()">Publish draw</button> }</div> }
        @if (editable() && view()?.bracket?.format === 'round_robin' && !view()?.bracket?.knockout_seeded) { <button type="button" (click)="seedKnockout()">Seed knockout</button> }
    </header>
    @if (view(); as draw) {
      @if (draw.bracket.status === 'draft') { <p class="draft">Draft draw. Review each match before publishing.</p> }
      <div class="sections">@for (side of sides(); track side) { <section><h2>{{ side.replaceAll('_', ' ') }}</h2>
        <div class="rounds">@for (round of rounds(side); track round) { <div class="round"><h3>Round {{ round }}</h3>
          @for (match of matches(side, round); track match.id) { <article class="match" [class.complete]="match.winner_entry_id">
            <small>{{ match.group_name ? 'Group ' + match.group_name + ' · ' : '' }}Match {{ match.slot }}{{ match.is_bye ? ' · Bye' : '' }}</small>
            <div [class.winner]="match.winner_entry_id === match.entry_a_id && match.entry_a_id">{{ name(match.entry_a_id) }}</div>
            <div [class.winner]="match.winner_entry_id === match.entry_b_id && match.entry_b_id">{{ name(match.entry_b_id) }}</div>
            @if (match.score) { <p>{{ match.score }} <span>{{ match.outcome }}</span></p> }
            @if (editable() && !match.is_bye && match.entry_a_id && match.entry_b_id) {
              <button type="button" (click)="match.winner_entry_id ? correct(match) : result(match)">{{ match.winner_entry_id ? 'Correct result' : 'Record result' }}</button>
            }
          </article> }
        </div> }
        </div>
      </section> }</div>
      @if (groups().length) { <section class="standings"><h2>Group standings</h2>@for (group of groups(); track group) { <h3>Group {{ group }}</h3><table><thead><tr><th>Entry</th><th>Played</th><th>Won</th><th>Lost</th><th>Points</th></tr></thead><tbody>@for (row of draw.standings[group]; track row.entry_id) { <tr><td>{{ name(row.entry_id) }}</td><td>{{ row.played }}</td><td>{{ row.won }}</td><td>{{ row.lost }}</td><td>{{ row.points }}</td></tr> }</tbody></table> }</section> }
    } @else { <div class="draw-empty"><h2>No draw yet</h2><p>Approved entries will appear here once you generate the draw.</p></div> }
    @if (picked(); as match) { <div class="dialog" role="dialog" aria-modal="true" aria-label="Match result"><div class="dialog__panel">
      <h2>{{ correctionMode() ? 'Correct result' : 'Record result' }}</h2>
      <p>{{ name(match.entry_a_id) }} vs {{ name(match.entry_b_id) }}</p>
      @if (correctionMode()) {
        <p>Correcting this match will clear its result and any later matches it fed.</p>
        <ul>@for (item of impact(); track item.id) { <li>{{ item.side.replaceAll('_', ' ') }} round {{ item.round }}, match {{ item.slot }}{{ item.has_result ? ' — recorded result will be cleared' : '' }}</li> }</ul>
        <label>Reason for correction<textarea [(ngModel)]="reasonInput" rows="3"></textarea></label>
      } @else {
        <label>Winner<select [(ngModel)]="winnerInput"><option [ngValue]="match.entry_a_id">{{ name(match.entry_a_id) }}</option><option [ngValue]="match.entry_b_id">{{ name(match.entry_b_id) }}</option></select></label>
        <label>Outcome<select [(ngModel)]="outcomeInput"><option value="played">Played</option><option value="walkover">Walkover</option><option value="retirement">Retirement</option></select></label>
        <label>Score<input [(ngModel)]="scoreInput" placeholder="21-18, 21-15" /></label>
      }
      <footer><button type="button" (click)="picked.set(null)">Cancel</button><button [class.is-loading]="busy()" type="button" [disabled]="busy()" (click)="correctionMode() ? saveCorrection(match) : saveResult(match)">{{ correctionMode() ? 'Confirm correction' : 'Save result' }}</button></footer>
    </div></div> }
  </main>`, styleUrl: './tournament-draw.component.scss', styles: [`
    .draw{max-width:1200px;margin:auto;padding:2rem 1rem 5rem;color:#17233b}.draw>a{color:#137d40;font-weight:700}.draw header{display:flex;justify-content:space-between;align-items:end;gap:1rem;padding:2rem 0;border-bottom:2px solid #17233b}.draw header span{color:#137d40;font-weight:700}.draw h1{font-size:clamp(2rem,4vw,3.5rem);text-transform:capitalize;margin:.2rem 0}.draw h2{text-transform:capitalize}.actions{display:flex;gap:.5rem;flex-wrap:wrap}button{border:1px solid #137d40;color:#137d40;background:white;border-radius:.4rem;padding:.55rem .8rem;cursor:pointer}.rounds{display:flex;gap:1.3rem;overflow-x:auto;padding-bottom:1rem}.round{min-width:230px;max-width:260px;flex:1}.match{background:white;border:1px solid #ccd5dd;border-left:4px solid #97a9ba;border-radius:.4rem;padding:.75rem;margin:.75rem 0}.match.complete{border-left-color:#137d40}.match small{color:#667080}.match div{padding:.5rem 0;border-bottom:1px solid #e3e8ee}.match .winner{color:#0d773b;font-weight:800}.match p{font-weight:700}.match p span{font-weight:400;color:#667080}.match button{margin-top:.5rem}.draft{background:#fff3cd;padding:1rem}.standings table{width:100%;border-collapse:collapse}.standings th,.standings td{text-align:left;padding:.65rem;border-bottom:1px solid #ccd5dd}.dialog{position:fixed;inset:0;z-index:30;background:#0c192ac9;display:grid;place-items:center;padding:1rem}.dialog__panel{width:min(100%,520px);max-height:90vh;overflow:auto;background:white;padding:2rem;border-radius:.6rem}.dialog label{display:grid;gap:.4rem;margin:1rem 0;font-weight:700}.dialog input,.dialog select,.dialog textarea{padding:.65rem;border:1px solid #99a6b3;border-radius:.4rem;font:inherit}.dialog footer{display:flex;justify-content:flex-end;gap:.5rem}.dialog footer button:last-child{background:#137d40;color:white}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #68c788;outline-offset:2px}@media(max-width:700px){.draw header{align-items:start;flex-direction:column}}`]
})
export class TournamentDrawComponent implements OnInit {
  private readonly api = inject(BracketV2Endpoint);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  protected readonly view = signal<BracketViewV2 | null>(null);
  protected readonly editable = signal(false);
  protected readonly sides = computed(() => [...new Set(this.view()?.matches.map(m => m.side) ?? [])]);
  protected readonly groups = computed(() => Object.keys(this.view()?.standings ?? {}));
  protected readonly picked = signal<BracketMatchV2 | null>(null);
  protected readonly correctionMode = signal(false);
  protected readonly impact = signal<{id: number; side: string; round: number; slot: number; has_result: boolean}[]>([]);
  protected readonly busy = signal(false);
  protected winnerInput: number | null = null;
  protected scoreInput = '';
  protected outcomeInput: 'played' | 'walkover' | 'retirement' = 'played';
  protected reasonInput = '';
  private eventId = 0;
  ngOnInit(): void { this.eventId = Number(this.route.snapshot.paramMap.get('eventId')); this.editable.set(!!this.route.snapshot.data['editable']); this.reload(); }
  protected rounds(side: string): number[] { return [...new Set(this.view()?.matches.filter(m => m.side === side).map(m => m.round) ?? [])].sort((a,b) => a-b); }
  protected matches(side: string, round: number): BracketMatchV2[] { return this.view()?.matches.filter(m => m.side === side && m.round === round).sort((a,b) => a.slot-b.slot) ?? []; }
  protected name(id: number | null): string { return id ? this.view()?.entrants.find(e => e.id === id)?.name ?? `Entry ${id}` : 'To be decided'; }
  protected generate(seeding: 'manual' | 'random'): void { this.api.generate(this.eventId, seeding).subscribe({next: data => this.view.set(data), error: err => this.error(err)}); }
  protected publish(): void { const draw = this.view(); if (draw) this.api.publish(draw.bracket.id).subscribe({next: data => this.view.set(data), error: err => this.error(err)}); }
  protected seedKnockout(): void { const draw = this.view(); if (draw) this.api.seedKnockout(draw.bracket.id).subscribe({next: data => this.view.set(data), error: err => this.error(err)}); }
  protected reseed(): void { const draw = this.view(); if (draw && window.confirm('Reseed this unplayed draft draw?')) this.api.reseed(draw.bracket.id).subscribe({next: data => this.view.set(data), error: err => this.error(err)}); }
  protected result(match: BracketMatchV2): void { this.picked.set(match); this.correctionMode.set(false); this.winnerInput = match.entry_a_id; this.scoreInput = ''; this.outcomeInput = 'played'; }
  protected correct(match: BracketMatchV2): void { this.picked.set(match); this.correctionMode.set(true); this.reasonInput = ''; this.api.correctionImpact(match.id).subscribe({next: data => this.impact.set(data), error: err => this.error(err)}); }
  protected saveResult(match: BracketMatchV2): void { if (!this.winnerInput || !this.scoreInput.trim()) return; this.busy.set(true); this.api.record(match.id, this.winnerInput, this.scoreInput.trim(), this.outcomeInput).subscribe({next: data => { this.busy.set(false); this.view.set(data); this.picked.set(null); }, error: err => { this.busy.set(false); this.error(err); }}); }
  protected saveCorrection(match: BracketMatchV2): void { if (this.reasonInput.trim().length < 5) return; this.busy.set(true); this.api.correct(match.id, this.reasonInput.trim()).subscribe({next: data => { this.busy.set(false); this.view.set(data); this.picked.set(null); }, error: err => { this.busy.set(false); this.error(err); }}); }
  private reload(): void { (this.editable() ? this.api.adminView(this.eventId) : this.api.publicView(this.eventId)).subscribe({next: data => this.view.set(data), error: err => this.error(err)}); }
  private error(err: {error?: {message?: string}}): void { this.store.dispatch(NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not update the draw.'})); }
}
