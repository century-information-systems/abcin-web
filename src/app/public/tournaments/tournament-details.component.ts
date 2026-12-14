import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  EventRegistrationResource,
  TournamentResource,
  formatDateRange,
  formatDay,
  formatLabel,
} from '../../api/models/tournament.model';
import {formatNaira} from '../../api/models/payment.model';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {selectUser} from '../../store/auth/auth.reducer';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * Public tournament page (M10a). It carries the club/player "Register for
 * Event" flow: the registrant comes from the auth token in the real API, and
 * the entry lands as pending until an administrator approves it. The draw link
 * opens M10b's read-only bracket.
 */
@Component({
  selector: 'app-tournament-detail',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <article class="detail">
      <a class="back" routerLink="/tournaments">← All tournaments</a>

      @if (tournament(); as event) {
        <p class="eyebrow">{{ formatLabel(event.format) }}</p>
        <h1>{{ event.name }}</h1>

        <dl class="facts">
          <div>
            <dt>Dates</dt>
            <dd>{{ formatDateRange(event.start_date, event.end_date) }}</dd>
          </div>
          <div>
            <dt>Venue</dt>
            <dd>{{ event.location }}</dd>
          </div>
          <div>
            <dt>Prize pool</dt>
            <dd>{{ formatNaira(event.prize_pool) }}</dd>
          </div>
          <div>
            <dt>Registration closes</dt>
            <dd>{{ formatDay(event.registration_deadline) }}</dd>
          </div>
        </dl>

        <section class="block">
          <h2>Categories</h2>
          <ul class="cats">
            @for (category of event.categories; track category) {
              <li>{{ category }}</li>
            }
          </ul>
        </section>

        <section class="block">
          <h2>The draw</h2>
          <p class="muted">
            The bracket generated for this event, viewable read-only once the Content Manager has
            made the draw.
          </p>
          <a class="link" [routerLink]="['/tournaments', event.slug, 'chart']">View bracket →</a>
        </section>

        <section class="block enter" id="register">
          <h2>Register for this event</h2>

          @if (receipt(); as done) {
            <p class="done" role="status">
              Entry received for {{ done.category }} — pending approval. Reference #{{ done.id }}.
            </p>
          } @else if (!user()) {
            <p class="muted">Sign in with a club or player account to enter.</p>
            <a class="action" routerLink="/auth/login">Sign in</a>
          } @else if (canEnter()) {
            <label class="field">
              <span>Category</span>
              <select [value]="category()" (change)="category.set($any($event.target).value)">
                @for (category of event.categories; track category) {
                  <option [value]="category">{{ category }}</option>
                }
              </select>
            </label>
            <button type="button" class="action" [class.is-loading]="entering()" [disabled]="entering()" (click)="enter(event)">
              {{ entering() ? 'Registering…' : 'Register' }}
            </button>
          } @else {
            <p class="muted">Only club and player accounts can enter a tournament.</p>
          }
        </section>
      } @else {
        <h1>Tournament not found</h1>
        <p class="muted">That tournament may have been removed or the link may be incorrect.</p>
      }
    </article>
  `,
  styleUrl: './tournament-details.component.scss',
})
export class TournamentDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly endpoint = inject(TournamentEndpoint);
  private readonly store = inject(Store);

  protected readonly tournament = signal<TournamentResource | null>(null);
  protected readonly receipt = signal<EventRegistrationResource | null>(null);
  protected readonly category = signal('');
  protected readonly entering = signal(false);

  protected readonly user = this.store.selectSignal(selectUser);
  protected readonly canEnter = computed(() => {
    const role = this.user()?.role;

    return role === 'club' || role === 'player';
  });

  protected readonly formatDateRange = formatDateRange;
  protected readonly formatDay = formatDay;
  protected readonly formatLabel = formatLabel;
  protected readonly formatNaira = formatNaira;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';

    this.endpoint.details(slug).subscribe(({data}) => {
      this.tournament.set(data);
      this.category.set(data?.categories[0] ?? '');
    });
  }

  protected enter(event: TournamentResource): void {
    const user = this.user();

    if (!user) {
      return;
    }

    this.entering.set(true);

    this.endpoint
      .register(event.id, {
        category: this.category(),
        registrant_type: user.role === 'club' ? 'club' : 'player',
        registrant_id: user.id,
        registrant_name: user.club?.name ?? user.name,
      })
      .subscribe({
        next: ({data}) => {
          this.entering.set(false);
          this.receipt.set(data);
          this.store.dispatch(
            NotificationActions.show({
              level: 'success',
              message: `Entry for ${data.category} received — pending approval.`,
            }),
          );
        },
        error: (err) => {
          this.entering.set(false);
          this.store.dispatch(
            NotificationActions.show({
              level: 'error',
              message: err.error?.message ?? 'That entry could not be submitted.',
            }),
          );
        },
      });
  }
}
