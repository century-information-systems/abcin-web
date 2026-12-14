import {Component, HostListener, OnInit, computed, inject, signal} from '@angular/core';
import {Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {Observable, catchError, map, of, shareReplay, switchMap, take} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {PlayerEndpoint} from '../api/endpoints/player.endpoint';
import {ClubResource, MembershipType} from '../api/models/club.model';
import {PlayerResource} from '../api/models/player.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../shared/portal-header/portal-header.component';
import {NAV_IMPORTS} from '../shared/shared-imports';
import {AuthActions} from '../store/auth/auth.actions';
import {NotificationActions} from '../store/notification/notification.actions';
import {selectUser} from '../store/auth/auth.reducer';

type Step = 'primary' | 'secondary' | 'review';
type SlidePosition = 'center' | 'left1' | 'left2' | 'right1' | 'right2';
interface RequestOutcome {
  ok: boolean;
  message: string;
}

interface CarouselSlide {
  club: ClubResource;
  offset: number;
  position: SlidePosition;
}

/**
 * Post-registration onboarding: a new player picks a primary club and an
 * optional secondary club from a FIFA-style logo carousel before the player
 * dashboard opens. Requests are sent sequentially (primary then secondary) so
 * the membership rules see them in a stable order.
 */
@Component({
  selector: 'app-player-club-onboarding',
  standalone: true,
  imports: [...NAV_IMPORTS, PortalHeaderComponent],
  template: `
    <div class="onboarding">
      <header class="topbar">
        <a class="topbar__brand" routerLink="/" aria-label="ABCIN home">
          <img src="images/abcin-logo.png" alt="" width="52" height="52" />
          <span class="topbar__marks">
            <strong>ABCIN</strong>
            <em>Player onboarding</em>
          </span>
        </a>

        <div class="topbar__account">
          <span class="topbar__who">{{ player()?.name ?? 'Your account' }}</span>
          <button type="button" class="topbar__signout" (click)="logout()">Log out</button>
        </div>
      </header>

      <main class="onboarding__body">
        <app-portal-header
          [logoUrl]="player()?.photo_url"
          eyebrow="Welcome to ABCIN"
          title="Choose your clubs"
          lede="Pick the club you will represent as your primary club, then an optional secondary club. The clubs will review your request on their dashboard."
          [details]="headerDetails()"
        >
          <span heroMeta class="onboarding__step">Step {{ stepNumber() }} of 3</span>
        </app-portal-header>

        @if (loadError()) {
          <section class="card card--error" role="alert">
            <p>{{ loadError() }}</p>
            <button type="button" class="btn btn--sm" [disabled]="loading()" (click)="loadClubs()">
              {{ loading() ? 'Trying again…' : 'Try again' }}
            </button>
          </section>
        } @else if (loading()) {
          <p class="onboarding__status" role="status">Loading the clubs…</p>
        } @else if (clubs().length === 0) {
          <section class="card card--error">
            <p>No active clubs are available to join right now. Please check back later.</p>
          </section>
        } @else if (step() === 'review') {
          <section class="review" aria-label="Review your clubs">
            <article class="review__card">
              <span class="review__role">Primary club</span>
              @if (selectedPrimary(); as club) {
                <span class="review__club">
                  <span class="review__logo">
                    @if (club.logo_url) {
                      <img [src]="club.logo_url" alt="" />
                    } @else {
                      <span aria-hidden="true">{{ initialsOf(club.name) }}</span>
                    }
                  </span>
                  <span>
                    <strong>{{ club.name }}</strong>
                    <em>{{ club.state ?? 'Nigeria' }} · {{ club.club_code }}</em>
                  </span>
                </span>
              }
              <button type="button" class="btn" (click)="backToPrimary()">Change</button>
            </article>

            <article class="review__card">
              <span class="review__role">Secondary club</span>
              @if (selectedSecondary(); as club) {
                <span class="review__club">
                  <span class="review__logo">
                    @if (club.logo_url) {
                      <img [src]="club.logo_url" alt="" />
                    } @else {
                      <span aria-hidden="true">{{ initialsOf(club.name) }}</span>
                    }
                  </span>
                  <span>
                    <strong>{{ club.name }}</strong>
                    <em>{{ club.state ?? 'Nigeria' }} · {{ club.club_code }}</em>
                  </span>
                </span>
              } @else {
                <span class="review__none">No secondary club</span>
              }
              <button type="button" class="btn" (click)="backToSecondary()">Change</button>
            </article>

            @if (submitError()) {
              <p class="onboarding__error" role="alert">{{ submitError() }}</p>
            }

            <div class="onboarding__actions">
              <button [class.is-loading]="submitting()" type="button" class="btn btn--primary" [disabled]="submitting()" (click)="submit()">
                {{ submitting() ? 'Sending requests…' : 'Continue to dashboard' }}
              </button>
            </div>
          </section>
        } @else {
          <section class="picker" aria-label="Club carousel">
            <div class="picker__head">
              <h2>
                @if (step() === 'primary') {
                  Select your primary club
                } @else {
                  Select an optional secondary club
                }
              </h2>
              <p>
                @if (step() === 'primary') {
                  This is the club you represent first. Use the arrows or click a side club to browse.
                } @else {
                  Choose a different club, or skip this step. Both choices go to the clubs for approval.
                }
              </p>
            </div>

            <div class="carousel" role="region" aria-roledescription="carousel" aria-label="Clubs">
              <button
                type="button"
                class="carousel__arrow carousel__arrow--prev"
                aria-label="Previous club"
                [disabled]="clubs().length < 2"
                (click)="prev()"
              >
                ‹
              </button>

              <div class="carousel__stage">
                @for (slide of slides(); track slide.club.id) {
                  <button
                    type="button"
                    class="club-card"
                    [class]="'club-card club-card--' + slide.position"
                    [class.club-card--disabled]="step() === 'secondary' && slide.club.id === primaryId()"
                    [attr.data-club-id]="slide.club.id"
                    [attr.data-position]="slide.position"
                    [attr.aria-label]="slide.club.name"
                    [attr.aria-current]="slide.offset === 0 ? 'true' : null"
                    (click)="focusClub(slide.club.id)"
                  >
                    <span class="club-card__logo">
                      @if (slide.club.logo_url) {
                        <img [src]="slide.club.logo_url" [alt]="slide.club.name + ' logo'" />
                      } @else {
                        <span class="club-card__initials" aria-hidden="true">{{ initialsOf(slide.club.name) }}</span>
                      }
                    </span>
                    <strong class="club-card__name">{{ slide.club.name }}</strong>
                    <span class="club-card__meta">{{ slide.club.state ?? 'Nigeria' }} · {{ slide.club.club_code }}</span>
                    @if (step() === 'secondary' && slide.club.id === primaryId()) {
                      <span class="club-card__badge">Your primary club</span>
                    } @else if (slide.club.id === primaryId()) {
                      <span class="club-card__badge">&check; Selected as primary</span>
                    }
                  </button>
                }
              </div>

              <button
                type="button"
                class="carousel__arrow carousel__arrow--next"
                aria-label="Next club"
                [disabled]="clubs().length < 2"
                (click)="next()"
              >
                ›
              </button>
            </div>

            <p class="carousel__count" role="status" aria-live="polite">
              {{ index() + 1 }} / {{ clubs().length }}
            </p>

            <div class="onboarding__actions">
              @if (step() === 'primary') {
                <button type="button" class="btn btn--primary" [disabled]="!activeClub()" (click)="choosePrimary()">
                  Select as primary club
                </button>
              } @else {
                <button type="button" class="btn" (click)="backToPrimary()">Back</button>
                <button type="button" class="btn" (click)="skipSecondary()">Skip secondary club</button>
                <button
                  type="button"
                  class="btn btn--primary"
                  [disabled]="!activeClub() || activeClub()!.id === primaryId()"
                  (click)="chooseSecondary()"
                >
                  Select as secondary club
                </button>
              }
            </div>
          </section>
        }
      </main>
    </div>
  `,
  styleUrl: './player-club-onboarding.component.scss',
})
export class PlayerClubOnboardingComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private playerRequest$?: Observable<PlayerResource | null>;

  protected readonly step = signal<Step>('primary');
  protected readonly clubs = signal<ClubResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly index = signal(0);
  protected readonly primaryId = signal<number | null>(null);
  protected readonly secondaryId = signal<number | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly player = signal<PlayerResource | null>(null);

  protected readonly activeClub = computed(() => this.clubs()[this.index()] ?? null);
  protected readonly selectedPrimary = computed(() => this.findClub(this.primaryId()));
  protected readonly selectedSecondary = computed(() => this.findClub(this.secondaryId()));

  protected readonly stepNumber = computed(() => {
    if (this.step() === 'primary') return 1;
    if (this.step() === 'secondary') return 2;
    return 3;
  });

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => [
    {
      label: 'Step',
      value: this.step() === 'primary' ? 'Primary club' : this.step() === 'secondary' ? 'Secondary club (optional)' : 'Review',
    },
    {label: 'Primary club', value: this.selectedPrimary()?.name ?? 'Not selected yet'},
    {
      label: 'Secondary club',
      value: this.step() === 'review' ? (this.selectedSecondary()?.name ?? 'None') : 'Optional',
    },
    {label: 'Account', value: this.player()?.email ?? this.player()?.phone ?? '—'},
  ]);

  protected readonly slides = computed<CarouselSlide[]>(() => {
    const list = this.clubs();
    const total = list.length;
    const active = this.index();

    if (total === 0) {
      return [];
    }

    const slides: CarouselSlide[] = [];
    for (let i = 0; i < total; i++) {
      let diff = (i - active) % total;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      if (Math.abs(diff) <= 2) {
        slides.push({club: list[i], offset: diff, position: this.positionFor(diff)});
      }
    }

    return slides;
  });

  ngOnInit(): void {
    this.loadPlayer();
    this.loadClubs();
  }

  protected loadClubs(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.clubEndpoint.list({status: 'active', per_page: 100}).subscribe({
      next: ({data}) => {
        this.clubs.set(data.filter((club) => club.status === 'active'));
        this.index.set(0);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err.error?.message ?? 'The clubs could not be loaded. Check your connection and try again.');
      },
    });
  }

  protected prev(): void {
    if (this.clubs().length < 2) return;
    const total = this.clubs().length;
    this.index.update((index) => (index - 1 + total) % total);
  }

  protected next(): void {
    if (this.clubs().length < 2) return;
    const total = this.clubs().length;
    this.index.update((index) => (index + 1) % total);
  }

  @HostListener('document:keydown.arrowleft')
  protected onArrowLeft(): void {
    if (this.step() !== 'review') this.prev();
  }

  @HostListener('document:keydown.arrowright')
  protected onArrowRight(): void {
    if (this.step() !== 'review') this.next();
  }

  protected focusClub(clubId: number): void {
    const found = this.clubs().findIndex((club) => club.id === clubId);
    if (found >= 0) {
      this.index.set(found);
    }
  }

  protected choosePrimary(): void {
    const club = this.activeClub();
    if (!club) return;
    this.primaryId.set(club.id);
    if (this.secondaryId() === club.id) {
      this.secondaryId.set(null);
    }
    this.step.set('secondary');
    this.focusFirstSecondary();
  }

  protected chooseSecondary(): void {
    const club = this.activeClub();
    if (!club || club.id === this.primaryId()) return;
    this.secondaryId.set(club.id);
    this.step.set('review');
  }

  protected skipSecondary(): void {
    this.secondaryId.set(null);
    this.step.set('review');
  }

  protected backToPrimary(): void {
    this.step.set('primary');
    const primary = this.selectedPrimary();
    if (primary) {
      this.focusClub(primary.id);
    }
  }

  protected backToSecondary(): void {
    this.step.set('secondary');
    const secondary = this.selectedSecondary();
    if (secondary) {
      this.focusClub(secondary.id);
    } else {
      this.focusFirstSecondary();
    }
  }

  protected submit(): void {
    const primary = this.primaryId();
    const secondary = this.secondaryId();

    if (!primary || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.submitError.set('');

    const player = this.player();
    if (player) {
      this.sendRequests(player, primary, secondary);
      return;
    }

    // The profile fetch may still be in flight (the carousel only waits for
    // the clubs), so wait for it and send as soon as it arrives.
    this.playerDetails$()
      .pipe(take(1))
      .subscribe((loaded) => {
        this.player.set(loaded);
        if (!loaded) {
          this.submitting.set(false);
          this.submitError.set('Your player profile could not be loaded — please refresh and try again.');
          return;
        }
        this.sendRequests(loaded, primary, secondary);
      });
  }

  private sendRequests(player: PlayerResource, primary: number, secondary: number | null): void {
    const request = (clubId: number, type: MembershipType): Observable<RequestOutcome> =>
      this.playerEndpoint.requestMembership(player.id, {club_id: clubId, type}).pipe(
        map((): RequestOutcome => ({ok: true, message: ''})),
        catchError((err: {error?: {message?: string}}) =>
          of<RequestOutcome>({ok: false, message: err.error?.message ?? 'That request could not be sent.'}),
        ),
      );

    const primary$ = request(primary, 'primary');
    const outcome$: Observable<{first: RequestOutcome; second: RequestOutcome | null}> = secondary
      ? primary$.pipe(
          switchMap((first) =>
            first.ok
              ? request(secondary, 'secondary').pipe(map((second) => ({first, second})))
              : of({first, second: null}),
          ),
        )
      : primary$.pipe(map((first) => ({first, second: null})));

    outcome$.subscribe(({first, second}) => {
      this.submitting.set(false);

      if (!first.ok) {
        this.submitError.set(first.message);
        return;
      }

      if (second && !second.ok) {
        this.store.dispatch(
          NotificationActions.show({
            level: 'info',
            message: `Primary club requested. Secondary request could not be sent: ${second.message}`,
          }),
        );
      }

      this.router.navigateByUrl('/player');
    });
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  private focusFirstSecondary(): void {
    const primary = this.primaryId();
    const list = this.clubs();
    const nextIndex = list.findIndex((club) => club.id !== primary);
    if (nextIndex >= 0) {
      this.index.set(nextIndex);
    } else {
      this.index.set(0);
    }
  }

  private playerDetails$(): Observable<PlayerResource | null> {
    if (!this.playerRequest$) {
      this.playerRequest$ = this.store.select(selectUser).pipe(
        take(1),
        switchMap((user) => {
          const knownId = user?.player?.id;
          if (knownId) {
            return this.playerEndpoint.details(knownId);
          }

          return this.authEndpoint.me().pipe(
            switchMap(({user: account}) => {
              const id = account.player?.id;
              return id ? this.playerEndpoint.details(id) : of(null);
            }),
          );
        }),
        catchError(() => {
          // Allow the next caller (e.g. submit) to retry the fetch.
          this.playerRequest$ = undefined;
          return of(null);
        }),
        shareReplay(1),
      );
    }
    return this.playerRequest$;
  }

  private loadPlayer(): void {
    this.playerDetails$().subscribe((player) => {
      this.player.set(player);
      // A player who already belongs to a club skips onboarding.
      const onboardingDone = (player?.memberships ?? []).some((membership) => membership.status !== 'rejected');
      if (onboardingDone) {
        this.router.navigateByUrl('/player');
      }
    });
  }

  private findClub(id: number | null): ClubResource | null {
    if (id === null) return null;
    return this.clubs().find((club) => club.id === id) ?? null;
  }

  private positionFor(offset: number): SlidePosition {
    if (offset === 0) return 'center';
    if (offset === -1) return 'left1';
    if (offset === 1) return 'right1';
    return offset < 0 ? 'left2' : 'right2';
  }
}
