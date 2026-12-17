import {Component, OnInit, computed, inject, input, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentV2} from '../../api/models/tournament-v2.model';
import {formatLongDateRange, formatLongDay, ordinal} from '../../shared/date-formats';

interface CalendarDay {date: string; day: number; events: TournamentV2[]}
interface CalendarMonth {key: string; label: string; blanks: number[]; days: CalendarDay[]}

const MONTH_FORMAT = new Intl.DateTimeFormat('en-NG', {month: 'long', year: 'numeric', timeZone: 'UTC'});

@Component({
  selector: 'app-tournament-calendar',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="calendar-page" [class.calendar-page--embedded]="embedded()">
      @if (!embedded()) {
        <header class="page-head">
          <div><p class="eyebrow">ABCIN calendar</p><h1>What's coming up</h1><p>Explore published tournaments over the next three months.</p></div>
          <a routerLink="/tournaments" class="all-link">Browse all tournaments</a>
        </header>
      }

      @if (loading()) { <p class="message" role="status">Loading the calendar…</p> }
      @else if (error()) { <div class="message" role="alert">The calendar could not be loaded. <button type="button" (click)="load()">Try again</button></div> }
      @else {
        <div class="calendar-grid">
          @for (month of months(); track month.key) {
            <section class="month" [attr.aria-label]="month.label">
              <h2>{{ month.label }}</h2>
              <div class="weekday" aria-hidden="true"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
              <div class="days">
                @for (blank of month.blanks; track blank) { <span class="blank"></span> }
                @for (day of month.days; track day.date) {
                  <button type="button" [class.has-event]="day.events.length > 0" [class.selected]="selectedDate() === day.date" [attr.aria-label]="dateLabel(day.date) + (day.events.length ? ', ' + day.events.length + ' tournament' + (day.events.length === 1 ? '' : 's') : '')" [attr.aria-pressed]="selectedDate() === day.date" (click)="selectedDate.set(day.date)">
                    <span>{{ day.day }}</span>@if (day.events.length) { <i aria-hidden="true"></i> }
                  </button>
                }
              </div>
            </section>
          }
        </div>

        @if (selectedDate(); as date) {
          <section class="selected-panel" aria-live="polite">
            <div><h2>{{ dateLabel(date) }}</h2><p>{{ selectedEvents().length ? 'Tournament activity on this date' : 'No tournaments scheduled for this date.' }}</p></div>
            @for (event of selectedEvents(); track event.id) { <a [routerLink]="['/tournaments', event.slug]">{{ event.name }} <span>View tournament ›</span></a> }
          </section>
        }

        <section class="agenda"><div class="agenda-head"><h2>Upcoming tournaments</h2><p>Dates shown include every day of a multi-day tournament.</p></div>
          @for (event of visibleEvents(); track event.id) {
            <article class="agenda-event"><div class="date-block"><strong>{{ shortDay(event.start_date) }}</strong><small>{{ monthLabel(event.start_date) }}</small></div><div class="agenda-copy"><h3>{{ event.name }}</h3><p>{{ formatRange(event.start_date, event.end_date) }}</p><p>{{ event.venue }}{{ event.state ? ', ' + event.state : '' }}</p></div><a [routerLink]="['/tournaments', event.slug]">View tournament</a></article>
          } @empty { <p class="empty">No published tournaments are scheduled in these three months. Check back for updates.</p> }
        </section>
      }
    </main>
  `,
  styleUrl: './tournament-calendar.component.scss',
})
export class TournamentCalendarComponent implements OnInit {
  // Rendered inside another shell (the player portal drops its own header
  // and page padding), so the calendar hides its public page head.
  readonly embedded = input(false);
  private readonly api = inject(TournamentV2Endpoint);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly selectedDate = signal<string | null>(null);
  private readonly today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  private readonly firstMonth = this.today.slice(0, 7);
  private readonly endDate = this.monthDate(3);
  protected readonly visibleEvents = computed(() => this.tournaments().filter(event => event.end_date >= this.today && event.start_date < this.endDate).sort((a, b) => a.start_date.localeCompare(b.start_date)));
  protected readonly selectedEvents = computed(() => this.tournaments().filter(event => !!this.selectedDate() && event.start_date <= this.selectedDate()! && event.end_date >= this.selectedDate()!));
  protected readonly months = computed<CalendarMonth[]>(() => [0, 1, 2].map(offset => {
    const key = this.monthDate(offset).slice(0, 7);
    const [year, month] = key.split('-').map(Number);
    const first = new Date(Date.UTC(year, month - 1, 1));
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days = Array.from({length: count}, (_, index) => {
      const date = `${key}-${String(index + 1).padStart(2, '0')}`;
      return {date, day: index + 1, events: this.tournaments().filter(event => event.start_date <= date && event.end_date >= date)};
    });
    return {key, label: MONTH_FORMAT.format(first), blanks: Array.from({length: (first.getUTCDay() + 6) % 7}, (_, index) => index), days};
  }));

  ngOnInit(): void { this.load(); }
  protected load(): void { this.loading.set(true); this.error.set(false); this.api.publicList().subscribe({next: items => { this.tournaments.set(items.filter(item => item.status === 'published')); this.loading.set(false); }, error: () => { this.loading.set(false); this.error.set(true); }}); }
  protected dateLabel(value: string): string { return formatLongDay(value); }
  protected shortDay(value: string): string { return ordinal(Number.parseInt(value.slice(8, 10), 10)); }
  protected monthLabel(value: string): string { return MONTH_FORMAT.format(new Date(`${value}T12:00:00Z`)); }
  protected readonly formatRange = formatLongDateRange;
  private monthDate(offset: number): string { const [year, month] = this.firstMonth.split('-').map(Number); return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10); }
}
