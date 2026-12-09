import {Component, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {take} from 'rxjs';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  DUAL_CLUB_EXPLAINER,
  PLAYER_CATEGORIES,
  PlayerCategory,
  PlayerGender,
  PlayerResource,
  RegisterPlayerDto,
} from '../../api/models/player.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationsBellComponent} from '../../shared/notifications-bell/notifications-bell.component';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';
import {NotificationActions} from '../../store/notification/notification.actions';

type WizardStep = 'info' | 'clubs' | 'category' | 'events' | 'extra' | 'review';

/**
 * M4 player registration wizard. Six steps, one submit: the API's own split
 * across POST /players, PATCH …/club-selection and PATCH …/category is a
 * backend detail, so a half-finished registration cannot exist on this side.
 *
 * The account already exists by the time this page opens (M1 registration +
 * OTP), which is why the email is pre-filled and the step after Review is the
 * dashboard rather than an OTP screen.
 *
 * TODO(M4-backend): POST /players with the whole payload; the three-request
 * split is described on PlayerEndpoint.
 */
@Component({
  selector: 'app-player-register',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, NotificationsBellComponent],
  templateUrl: './player-register.html',
  styleUrl: './player-register.scss',
})
export class PlayerRegister implements OnInit {
  private readonly players = inject(PlayerEndpoint);
  private readonly tournaments = inject(TournamentEndpoint);
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly explainer = DUAL_CLUB_EXPLAINER;
  protected readonly categories = PLAYER_CATEGORIES;

  protected readonly steps: {key: WizardStep; label: string; hint: string}[] = [
    {key: 'info', label: 'Personal info', hint: 'Who you are and how ABCIN reaches you'},
    {key: 'clubs', label: 'Club selection', hint: 'Primary club, plus an optional second one'},
    {key: 'category', label: 'Category', hint: 'Active, veteran or junior'},
    {key: 'events', label: 'Events', hint: 'The draws you want to be entered for'},
    {key: 'extra', label: 'Additional', hint: 'Emergency contact and anything we should know'},
    {key: 'review', label: 'Review', hint: 'Check everything, then submit'},
  ];

  protected readonly step = signal<WizardStep>('info');
  protected readonly stepIndex = signal(0);
  protected readonly clubs = signal<{id: number; name: string}[]>([]);
  protected readonly eventOptions = signal<string[]>([]);
  protected readonly player = signal<PlayerResource | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly submitError = signal('');

  /**
   * One form for the whole wizard. `primary_club_id` / `secondary_club_id` are
   * numbers from <option [ngValue]>, so no string parsing is needed later.
   */
  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required, Validators.minLength(3)]}),
    email: new FormControl('', {nonNullable: true, validators: [Validators.required, Validators.email]}),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\+?[0-9\s-]{7,16}$/)],
    }),
    gender: new FormControl<PlayerGender | ''>('', {nonNullable: true, validators: [Validators.required]}),
    date_of_birth: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    nin: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\d{11}$/)],
    }),
    primary_club_id: new FormControl<number | null>(null, {validators: [Validators.required]}),
    secondary_club_id: new FormControl<number | null>(null),
    category: new FormControl<PlayerCategory | ''>('', {nonNullable: true, validators: [Validators.required]}),
    preferred_events: new FormControl<string[]>([], {nonNullable: true}),
    emergency_contact: new FormControl('', {nonNullable: true}),
    medical_notes: new FormControl('', {nonNullable: true}),
  });

  ngOnInit(): void {
    this.players.clubOptions().pipe(take(1)).subscribe({
      next: (clubs) => this.clubs.set(clubs),
      error: () => this.clubs.set([]),
    });

    // The Events step offers the categories the published tournaments actually
    // run, so the list cannot drift from M10's draws.
    this.tournaments.list().pipe(take(1)).subscribe({
      next: ({data}) => this.eventOptions.set(
        [...new Set(data.filter((row) => row.status === 'published').flatMap((row) => row.categories))].sort(),
      ),
      error: () => this.eventOptions.set([]),
    });

    this.players.me().pipe(take(1)).subscribe({
      next: (player) => {
        this.player.set(player);
        this.prefill(player);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    this.store.select(selectUser).pipe(take(1)).subscribe((user) => {
      if (user && !this.form.controls.email.value) {
        this.form.controls.email.setValue(user.email);
        this.form.controls.name.setValue(user.name);
        this.form.controls.phone.setValue(user.phone ?? '');
      }
    });
  }

  /** True when the two club picks collide — the plan's one hard rule. */
  protected sameClub(): boolean {
    const {primary_club_id, secondary_club_id} = this.form.getRawValue();

    return primary_club_id !== null && secondary_club_id !== null && primary_club_id === secondary_club_id;
  }

  protected clubName(clubId: number | null | undefined): string {
    return this.clubs().find((club) => club.id === clubId)?.name ?? '—';
  }

  protected toggleEvent(event: string): void {
    const current = this.form.controls.preferred_events.value;
    this.form.controls.preferred_events.setValue(
      current.includes(event) ? current.filter((item) => item !== event) : [...current, event],
    );
  }

  protected isEventPicked(event: string): boolean {
    return this.form.controls.preferred_events.value.includes(event);
  }

  protected invalid(control: keyof typeof this.form.controls): boolean {
    const field = this.form.controls[control];

    return field.touched && field.invalid;
  }

  protected goTo(index: number): void {
    if (index <= this.stepIndex()) {
      this.stepIndex.set(index);
      this.step.set(this.steps[index].key);
    }
  }

  protected continue(): void {
    if (!this.stepValid()) {
      this.touchStep();

      return;
    }

    const next = Math.min(this.stepIndex() + 1, this.steps.length - 1);
    this.stepIndex.set(next);
    this.step.set(this.steps[next].key);
  }

  protected back(): void {
    const previous = Math.max(this.stepIndex() - 1, 0);
    this.stepIndex.set(previous);
    this.step.set(this.steps[previous].key);
  }

  /** Per-step gate: the footer's Continue is disabled until the step passes. */
  protected stepValid(): boolean {
    switch (this.step()) {
      case 'info':
        return ['name', 'email', 'phone', 'gender', 'date_of_birth', 'nin'].every(
          (key) => this.form.controls[key as keyof typeof this.form.controls].valid,
        );
      case 'clubs':
        return this.form.controls.primary_club_id.valid && !this.sameClub();
      case 'category':
        return this.form.controls.category.valid;
      default:
        return true;
    }
  }

  protected submit(): void {
    if (!this.stepValid() || this.saving()) {
      if (this.step() !== 'review') {
        this.touchStep();
      }

      return;
    }

    const raw = this.form.getRawValue();
    const dto: RegisterPlayerDto = {
      name: raw.name.trim(),
      email: raw.email.trim(),
      phone: raw.phone.trim(),
      gender: raw.gender as PlayerGender,
      date_of_birth: raw.date_of_birth,
      nin: raw.nin,
      primary_club_id: raw.primary_club_id!,
      secondary_club_id: raw.secondary_club_id,
      primary_club_name: this.clubName(raw.primary_club_id),
      secondary_club_name: raw.secondary_club_id ? this.clubName(raw.secondary_club_id) : null,
      category: raw.category as PlayerCategory,
      preferred_events: raw.preferred_events,
      emergency_contact: raw.emergency_contact.trim() || null,
      medical_notes: raw.medical_notes.trim() || null,
    };

    this.saving.set(true);
    this.submitError.set('');

    this.players.register(dto).subscribe({
      next: (player) => {
        this.saving.set(false);
        this.player.set(player);
        this.store.dispatch(
          NotificationActions.show({
            level: 'success',
            message: 'Registration submitted — your club approvals are pending.',
          }),
        );
        void this.router.navigateByUrl('/player');
      },
      error: (err) => {
        this.saving.set(false);
        this.submitError.set(err.error?.message ?? 'The registration could not be submitted.');
        this.store.dispatch(
          NotificationActions.show({
            level: 'error',
            message: err.error?.message ?? 'The registration could not be submitted.',
          }),
        );
      },
    });
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  /** A re-opened wizard shows what is already on file, so nothing is lost. */
  private prefill(player: PlayerResource | null): void {
    if (!player) {
      return;
    }

    const primary = player.memberships.find((membership) => membership.type === 'primary');
    const secondary = player.memberships.find((membership) => membership.type === 'secondary');

    this.form.patchValue({
      name: player.name,
      email: player.email ?? '',
      phone: player.phone ?? '',
      gender: player.gender ?? '',
      date_of_birth: player.date_of_birth ?? '',
      nin: player.nin ?? '',
      primary_club_id: primary?.club_id ?? null,
      secondary_club_id: secondary?.club_id ?? null,
      category: player.category ?? '',
      preferred_events: player.preferred_events,
      emergency_contact: player.emergency_contact ?? '',
      medical_notes: player.medical_notes ?? '',
    });
  }

  private touchStep(): void {
    const keys: Record<WizardStep, (keyof typeof this.form.controls)[]> = {
      info: ['name', 'email', 'phone', 'gender', 'date_of_birth', 'nin'],
      clubs: ['primary_club_id'],
      category: ['category'],
      events: [],
      extra: [],
      review: [],
    };

    for (const key of keys[this.step()]) {
      this.form.controls[key].markAsTouched();
    }
  }
}
