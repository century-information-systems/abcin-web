import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {LeaderEndpoint} from '../../api/endpoints/leader.endpoint';
import {LeaderGroup, LeaderResource} from '../../api/models/leader.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS, TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/** CR-13 — Content Manager CRUD for ABCIN's leadership page, mirroring NewsManager's shape. */
@Component({
  selector: 'app-leaders-manager',
  standalone: true,
  imports: [...FORM_IMPORTS, ...TABLE_IMPORTS, PortalHeaderComponent],
  templateUrl: './leaders-manager.html',
  styleUrl: './leaders-manager.scss',
})
export class LeadersManager implements OnInit {
  private readonly leaderEndpoint = inject(LeaderEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly groups: {value: LeaderGroup; label: string}[] = [
    {value: 'exco', label: 'Executive Committee'},
    {value: 'past_chairman', label: 'Past Chairmen'},
    {value: 'bot', label: 'Board of Trustees'},
  ];

  protected readonly leaders = signal<LeaderResource[]>([]);
  protected readonly loading = signal(false);
  protected readonly view = signal<'list' | 'editor'>('list');
  protected readonly editingId = signal<number | null>(null);
  protected readonly groupFilter = signal<LeaderGroup | ''>('');
  protected readonly confirmingDeleteId = signal<number | null>(null);
  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const list = this.leaders();
    const published = list.filter((leader) => leader.is_published).length;
    const filter = this.groupFilter();

    return [
      {label: 'Leaders listed', value: list.length},
      {label: 'Published', value: published},
      {label: 'Drafts', value: list.length - published},
      {label: 'Group', value: filter ? this.groupLabel(filter) : 'All groups'},
    ];
  });
  protected photoFile: File | null = null;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    group: ['exco' as LeaderGroup, [Validators.required]],
    position: [''],
    bio: [''],
    term_start: [''],
    term_end: [''],
  });

  ngOnInit(): void {
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);
    this.leaderEndpoint.adminList({group: this.groupFilter() || undefined}).subscribe({
      next: ({data}) => {
        this.leaders.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected groupLabel(group: LeaderGroup): string {
    return this.groups.find((option) => option.value === group)?.label ?? group;
  }

  protected setGroupFilter(group: LeaderGroup | ''): void {
    this.groupFilter.set(group);
    this.refresh();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.photoFile = null;
    this.form.reset({name: '', group: this.groupFilter() || 'exco', position: '', bio: '', term_start: '', term_end: ''});
    this.view.set('editor');
  }

  protected startEdit(leader: LeaderResource): void {
    this.editingId.set(leader.id);
    this.photoFile = null;
    this.form.reset({
      name: leader.name,
      group: leader.group,
      position: leader.position ?? '',
      bio: leader.bio ?? '',
      term_start: leader.term_start ?? '',
      term_end: leader.term_end ?? '',
    });
    this.view.set('editor');
  }

  protected cancelEdit(): void {
    this.view.set('list');
  }

  protected onPhotoSelected(event: Event): void {
    this.photoFile = (event.target as HTMLInputElement).files?.item(0) ?? null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {name, group, position, bio, term_start, term_end} = this.form.getRawValue();
    const payload = {
      name,
      group,
      position: position || null,
      bio: bio || null,
      term_start: term_start || null,
      term_end: term_end || null,
      photo: this.photoFile,
    };
    const id = this.editingId();

    const request$ = id ? this.leaderEndpoint.update(id, payload) : this.leaderEndpoint.create(payload);

    request$.subscribe({
      next: () => {
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: id ? 'Leader updated.' : 'Leader added.'}),
        );
        this.view.set('list');
        this.refresh();
      },
      error: (err) => {
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not save this leader.'}),
        );
      },
    });
  }

  protected togglePublish(leader: LeaderResource): void {
    const request$ = leader.is_published ? this.leaderEndpoint.unpublish(leader.id) : this.leaderEndpoint.publish(leader.id);

    request$.subscribe({
      next: () => this.refresh(),
      error: (err) => {
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not update this leader.'}),
        );
      },
    });
  }

  /** Swaps this row with its neighbour and saves the new order for the whole filtered list. */
  protected move(leader: LeaderResource, direction: -1 | 1): void {
    const current = this.leaders();
    const index = current.findIndex((item) => item.id === leader.id);
    const swapWith = index + direction;

    if (index < 0 || swapWith < 0 || swapWith >= current.length) {
      return;
    }

    const reordered = [...current];
    [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
    this.leaders.set(reordered);

    this.leaderEndpoint.reorder(reordered.map((item) => item.id)).subscribe({
      error: (err) => {
        this.leaders.set(current);
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not save the new order.'}),
        );
      },
    });
  }

  /** First click arms the row's inline confirmation; a second click (confirmRemove) actually deletes. */
  protected askRemove(leader: LeaderResource): void {
    this.confirmingDeleteId.set(leader.id);
  }

  protected cancelRemove(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmRemove(leader: LeaderResource): void {
    this.leaderEndpoint.remove(leader.id).subscribe({
      next: () => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(NotificationActions.show({level: 'success', message: 'Leader deleted.'}));
        this.refresh();
      },
      error: (err) => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not delete this leader.'}),
        );
      },
    });
  }
}
