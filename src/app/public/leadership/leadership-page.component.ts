import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {LeaderResource} from '../../api/models/leader.model';
import {LeaderEndpoint} from '../../api/endpoints/leader.endpoint';

/** CR-13 — ABCIN's leadership page: current Exco, Past Chairmen, Board of Trustees. */
@Component({
  standalone: true,
  selector: 'app-leadership-page',
  imports: [],
  template: `
    <section class="leadership-page">
      <p class="eyebrow">ABCIN Leadership</p>
      <h1>Leadership</h1>
      <p class="lede">The people who run and have run the Association of Badminton Clubs in Nigeria.</p>

      <section class="group">
        <h2>Executive Committee</h2>
        @if (exco().length) {
          <div class="grid">
            @for (leader of exco(); track leader.id) {
              <div class="leader-card">
                @if (leader.photo_url) {
                  <img class="leader-card__photo" [src]="leader.photo_url" alt="" />
                } @else {
                  <span class="leader-card__photo leader-card__photo--empty" aria-hidden="true">{{ initialsOf(leader.name) }}</span>
                }
                <strong>{{ leader.name }}</strong>
                <span class="leader-card__role">{{ leader.position }}</span>
              </div>
            }
          </div>
        } @else {
          <p class="empty">To be announced.</p>
        }
      </section>

      <section class="group">
        <h2>Past Chairmen</h2>
        @if (pastChairmen().length) {
          <div class="grid">
            @for (leader of pastChairmen(); track leader.id) {
              <div class="leader-card">
                @if (leader.photo_url) {
                  <img class="leader-card__photo" [src]="leader.photo_url" alt="" />
                } @else {
                  <span class="leader-card__photo leader-card__photo--empty" aria-hidden="true">{{ initialsOf(leader.name) }}</span>
                }
                <strong>{{ leader.name }}</strong>
                @if (leader.term_start || leader.term_end) {
                  <span class="leader-card__role">{{ leader.term_start ?? '—' }} – {{ leader.term_end ?? 'Present' }}</span>
                }
              </div>
            }
          </div>
        } @else {
          <p class="empty">To be announced.</p>
        }
      </section>

      <section class="group">
        <h2>Board of Trustees</h2>
        @if (bot().length) {
          <div class="grid">
            @for (leader of bot(); track leader.id) {
              <div class="leader-card">
                @if (leader.photo_url) {
                  <img class="leader-card__photo" [src]="leader.photo_url" alt="" />
                } @else {
                  <span class="leader-card__photo leader-card__photo--empty" aria-hidden="true">{{ initialsOf(leader.name) }}</span>
                }
                <strong>{{ leader.name }}</strong>
                <span class="leader-card__role">{{ leader.position }}</span>
              </div>
            }
          </div>
        } @else {
          <p class="empty">To be announced.</p>
        }
      </section>
    </section>
  `,
  styles: `
    .leadership-page { max-width: 1180px; margin: auto; min-height: 600px; padding: 72px 24px; }
    .eyebrow { color: var(--abcin-brand); font-size: .75rem; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: clamp(3rem, 7vw, 5rem); letter-spacing: -.05em; margin: 0 0 .25rem; }
    .lede { color: #6b7280; font-size: 1.05rem; margin: 0 0 2.5rem; }

    .group { margin-bottom: 3rem; }
    .group h2 { font-size: 1.6rem; margin-bottom: 1.25rem; }
    .empty { color: #6b7280; }

    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
    .leader-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 20px;
      border-radius: 12px;
      background: white;
      box-shadow: 0 12px 36px rgb(17 24 39 / 8%);
      text-align: center;
    }
    .leader-card__photo { width: 76px; height: 76px; border-radius: 50%; object-fit: cover; background: #f3f4f6; }
    .leader-card__photo--empty { display: grid; place-items: center; color: var(--abcin-brand); font-weight: 800; font-size: 1.2rem; }
    .leader-card__role { color: #6b7280; font-size: .85rem; }

    @media (max-width: 900px) { .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class LeadershipPageComponent implements OnInit {
  private readonly leaderEndpoint = inject(LeaderEndpoint);

  private readonly leaders = signal<LeaderResource[]>([]);

  protected readonly exco = computed(() => this.leaders().filter((leader) => leader.group === 'exco'));
  protected readonly pastChairmen = computed(() =>
    this.leaders().filter((leader) => leader.group === 'past_chairman'),
  );
  protected readonly bot = computed(() => this.leaders().filter((leader) => leader.group === 'bot'));

  ngOnInit(): void {
    this.leaderEndpoint.list().subscribe((leaders) => this.leaders.set(leaders));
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
