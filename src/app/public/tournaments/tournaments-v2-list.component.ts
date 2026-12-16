import {Component, OnInit, computed, inject, input, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentScope, TournamentV2} from '../../api/models/tournament-v2.model';
import {formatLongDateRange} from '../../shared/date-formats';

type ScopeFilter = 'all' | TournamentScope;

@Component({
  selector: 'app-tournaments-v2-list',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="list" [class.list--embedded]="embedded()">
      @if (!embedded()) {
        <header>
          <p>ABCIN calendar</p>
          <h1>Tournaments</h1>
          <p>Find an event and enter with your player account.</p>
        </header>
      }

      <!-- Client-side: the whole calendar is already in memory, so filtering
           costs nothing and keeps this component usable inside the player
           portal, which has no routing of its own. -->
      @if (counts().all > 0) {
        <div class="chips" role="group" aria-label="Filter tournaments by scope">
          @for (chip of chips(); track chip.value) {
            <button
              type="button"
              class="chip"
              [class.chip--on]="scope() === chip.value"
              [attr.aria-pressed]="scope() === chip.value"
              [disabled]="chip.count === 0"
              (click)="scope.set(chip.value)"
            >
              {{ chip.label }} <span class="chip__count">{{ chip.count }}</span>
            </button>
          }
        </div>
      }

      <p class="sr-only" role="status">{{ visible().length }} tournaments shown.</p>

      <div class="cards">
        @for (event of visible(); track event.id) {
          <article>
            <time>{{ formatRange(event.start_date, event.end_date) }}</time>
            <div>
              <h2>
                {{ event.name }}
                @if (event.scope === 'international') {
                  <span class="tag">International</span>
                }
              </h2>
              <p>{{ event.venue }}{{ event.state ? ', ' + event.state : '' }}</p>
              <small>
                {{ event.events.length }} events ·
                {{ event.fee_model === 'free' ? 'Free entry' : 'Entry fee applies' }}
              </small>
            </div>
            <a [routerLink]="[baseRoute(), event.slug]">View tournament</a>
          </article>
        } @empty {
          <p class="empty">
            @if (counts().all === 0) {
              No tournaments are published yet. Check back soon.
            } @else {
              No {{ scope() }} tournaments yet.
            }
          </p>
        }
      </div>
    </main>
  `,
  styles: [
    `
      .list{max-width:1100px;margin:auto;padding:3rem 1rem 5rem;color:#17233b}
      .list--embedded{max-width:none;margin:0;padding:0}
      .list header{margin-bottom:2rem}
      .list header p:first-child{color:#137d40;font-weight:700}
      .list h1{font-size:clamp(2.5rem,5vw,4rem);margin:.2rem 0;letter-spacing:-.05em}
      .chips{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.25rem}
      .chip{
        display:inline-flex;align-items:center;gap:.45rem;
        min-height:2.25rem;padding:.45rem .9rem;
        border:1px solid #ccd5dd;border-radius:999px;
        background:#fff;color:#17233b;font:inherit;font-size:.86rem;font-weight:700;
        cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease;
      }
      /* :not(.chip--on) matters: the hover rule out-specifies .chip--on, so
         without it the selected chip renders green-on-green — invisible for
         as long as the pointer rests on the chip the user just clicked. */
      .chip:hover:not(:disabled):not(.chip--on){border-color:#137d40;color:#137d40}
      .chip:focus-visible{outline:2px solid #137d40;outline-offset:2px}
      .chip:disabled{opacity:.45;cursor:not-allowed}
      .chip--on,
      .chip--on:hover{background:#137d40;border-color:#137d40;color:#fff}
      .chip__count{
        padding:.05rem .4rem;border-radius:999px;
        background:#eef2f5;color:#596676;font-size:.74rem;font-weight:800;
      }
      .chip--on .chip__count{background:rgb(255 255 255 / 22%);color:#fff}
      .cards{border-top:2px solid #17233b}
      .cards article{display:grid;grid-template-columns:8rem 1fr auto;align-items:center;gap:1.5rem;padding:1.5rem 0;border-bottom:1px solid #ccd5dd}
      .cards time{font-weight:800;font-size:1.05rem;line-height:1.35;color:#137d40}
      .cards h2{margin:0;display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}
      .tag{
        padding:.15rem .5rem;border-radius:999px;
        background:#e8f1ff;color:#1d4ed8;
        font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;
      }
      .cards p{margin:.3rem 0;color:#596676}
      .cards small{color:#596676}
      .cards a{background:#137d40;color:white;padding:.7rem 1rem;border-radius:.45rem;text-decoration:none}
      .empty{padding:3rem 0;color:#596676}
      .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
      @media(max-width:700px){.cards article{grid-template-columns:1fr;gap:.5rem}.cards a{width:max-content}}
    `,
  ],
})
export class TournamentsV2ListComponent implements OnInit {
  // Rendered inside the player portal (which supplies its own header and
  // padding), so the public page head and outer spacing are dropped.
  readonly embedded = input(false);
  readonly baseRoute = input('/tournaments');
  private readonly api = inject(TournamentV2Endpoint);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly scope = signal<ScopeFilter>('all');
  protected readonly formatRange = formatLongDateRange;

  protected readonly counts = computed(() => {
    const all = this.tournaments();

    return {
      all: all.length,
      local: all.filter((event) => event.scope !== 'international').length,
      international: all.filter((event) => event.scope === 'international').length,
    };
  });

  protected readonly chips = computed(() => {
    const counts = this.counts();

    return [
      {value: 'all' as const, label: 'All', count: counts.all},
      {value: 'local' as const, label: 'Local', count: counts.local},
      {value: 'international' as const, label: 'International', count: counts.international},
    ];
  });

  protected readonly visible = computed(() => {
    const scope = this.scope();
    // Rows written before `scope` existed default to local server-side, but
    // treat anything that isn't explicitly international as local here too.
    return scope === 'all'
      ? this.tournaments()
      : this.tournaments().filter((event) =>
          scope === 'international' ? event.scope === 'international' : event.scope !== 'international',
        );
  });

  ngOnInit(): void {
    this.api.publicList().subscribe((data) => this.tournaments.set(data));
  }
}
