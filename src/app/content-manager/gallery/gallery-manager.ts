import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {GalleryEndpoint} from '../../api/endpoints/gallery.endpoint';
import {GALLERY_COLLECTIONS, GalleryCollection, GalleryPhotoResource} from '../../api/models/gallery.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS, TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

interface SelectedPhoto {
  file: File;
  preview: string;
}

/**
 * Content Manager CRUD for the photo gallery — the page behind the public
 * gallery and the landing page's bento strip. Mirrors LeadersManager:
 * list/editor views, publish toggle, inline delete confirmation, reorder.
 */
@Component({
  selector: 'app-gallery-manager',
  standalone: true,
  imports: [...FORM_IMPORTS, ...TABLE_IMPORTS, PortalHeaderComponent],
  templateUrl: './gallery-manager.html',
  styleUrl: './gallery-manager.scss',
})
export class GalleryManager implements OnInit {
  private readonly galleryEndpoint = inject(GalleryEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly collections = GALLERY_COLLECTIONS;

  protected readonly photos = signal<GalleryPhotoResource[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly view = signal<'list' | 'editor'>('list');
  protected readonly editingId = signal<number | null>(null);
  protected readonly collectionFilter = signal<GalleryCollection | ''>('');
  protected readonly confirmingDeleteId = signal<number | null>(null);
  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const list = this.photos();
    const published = list.filter((photo) => photo.is_published).length;
    const filter = this.collectionFilter();

    return [
      {label: 'Photos listed', value: list.length},
      {label: 'Published', value: published},
      {label: 'Drafts', value: list.length - published},
      {label: 'Collection', value: filter ? this.collectionLabel(filter) : 'All collections'},
    ];
  });
  /** Picked files with their object URLs (kept out of the reactive form). */
  protected readonly selectedPhotos = signal<SelectedPhoto[]>([]);
  protected readonly isMultipleSelection = computed(
    () => this.editingId() === null && this.selectedPhotos().length > 1,
  );
  protected readonly altRequired = computed(
    () => this.editingId() !== null || this.selectedPhotos().length <= 1,
  );
  protected readonly submitLabel = computed(() => {
    if (this.saving()) {
      return 'Saving…';
    }

    if (this.editingId()) {
      return 'Save changes';
    }

    const count = this.selectedPhotos().length;
    return count > 1 ? `Upload ${count} photos` : 'Upload photo';
  });

  protected readonly form = this.fb.nonNullable.group({
    alt: [''],
    caption: [''],
    event: [''],
    year: [new Date().getFullYear(), [Validators.min(1990), Validators.max(2100)]],
    collection: ['championships' as GalleryCollection, [Validators.required]],
  });

  ngOnInit(): void {
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);

    this.galleryEndpoint.adminList({collection: this.collectionFilter() || undefined}).subscribe({
      next: ({data}) => {
        this.photos.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected collectionLabel(collection: GalleryCollection): string {
    return this.collections.find((option) => option.value === collection)?.label ?? collection;
  }

  protected setCollectionFilter(collection: GalleryCollection | ''): void {
    this.collectionFilter.set(collection);
    this.refresh();
  }

  protected startCreate(): void {
    this.releasePreviews();
    this.editingId.set(null);
    this.form.reset({
      alt: '',
      caption: '',
      event: '',
      year: new Date().getFullYear(),
      collection: this.collectionFilter() || 'championships',
    });
    this.view.set('editor');
  }

  protected startEdit(photo: GalleryPhotoResource): void {
    this.releasePreviews();
    this.editingId.set(Number(photo.id));
    this.form.reset({
      alt: photo.alt,
      caption: photo.caption ?? '',
      event: photo.event ?? '',
      year: photo.year ?? new Date().getFullYear(),
      collection: photo.collection,
    });
    this.view.set('editor');
  }

  protected cancelEdit(): void {
    this.releasePreviews();
    this.view.set('list');
  }

  protected onPhotosSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    if (!files.length) {
      return;
    }

    if (this.editingId()) {
      this.releasePreviews();
      this.selectedPhotos.set([this.toSelectedPhoto(files[0])]);
    } else {
      const next = [...this.selectedPhotos()];

      for (const file of files) {
        const duplicate = next.some(
          (item) =>
            item.file.name === file.name &&
            item.file.size === file.size &&
            item.file.lastModified === file.lastModified,
        );

        if (!duplicate) {
          next.push(this.toSelectedPhoto(file));
        }
      }

      this.selectedPhotos.set(next);
    }

    // Reset so the same file can be picked again after removal.
    input.value = '';
  }

  protected removeSelected(index: number): void {
    const next = [...this.selectedPhotos()];
    const [removed] = next.splice(index, 1);

    if (removed) {
      URL.revokeObjectURL(removed.preview);
    }

    this.selectedPhotos.set(next);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const id = this.editingId();
    const selected = this.selectedPhotos();
    const {alt, caption, event, year, collection} = this.form.getRawValue();
    const altText = alt.trim();

    if (!id && selected.length === 0) {
      this.store.dispatch(NotificationActions.show({level: 'error', message: 'Choose at least one photo to upload.'}));

      return;
    }

    if ((id || selected.length === 1) && !altText) {
      this.form.controls.alt.setErrors({required: true});
      this.form.controls.alt.markAsTouched();

      return;
    }

    this.saving.set(true);

    if (id) {
      const payload = {
        alt: altText,
        caption: caption || null,
        event: event || null,
        year: Number(year) || null,
        collection,
        image: selected[0]?.file ?? null,
      };

      this.galleryEndpoint.update(id, payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.releasePreviews();
          this.store.dispatch(NotificationActions.show({level: 'success', message: 'Photo updated.'}));
          this.view.set('list');
          this.refresh();
        },
        error: (err) => {
          this.saving.set(false);
          this.store.dispatch(
            NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not save this photo.'}),
          );
        },
      });

      return;
    }

    if (selected.length === 1) {
      this.galleryEndpoint
        .create({
          alt: altText,
          caption: caption || null,
          event: event || null,
          year: Number(year) || null,
          collection,
          image: selected[0].file,
        })
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.releasePreviews();
            this.store.dispatch(NotificationActions.show({level: 'success', message: 'Photo uploaded.'}));
            this.view.set('list');
            this.refresh();
          },
          error: (err) => {
            this.saving.set(false);
            this.store.dispatch(
              NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not upload a photo.'}),
            );
          },
        });

      return;
    }

    this.galleryEndpoint
      .createMany({
        images: selected.map((photo) => photo.file),
        alt: altText,
        caption: caption || null,
        event: event || null,
        year: Number(year) || null,
        collection,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.releasePreviews();
          this.store.dispatch(
            NotificationActions.show({
              level: 'success',
              message: created.length === 1 ? 'Photo uploaded.' : `${created.length} photos uploaded.`,
            }),
          );
          this.view.set('list');
          this.refresh();
        },
        error: (err) => {
          this.saving.set(false);
          this.store.dispatch(
            NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not upload the photos.'}),
          );
        },
      });
  }

  protected togglePublish(photo: GalleryPhotoResource): void {
    const id = Number(photo.id);
    const request$ = photo.is_published ? this.galleryEndpoint.unpublish(id) : this.galleryEndpoint.publish(id);

    request$.subscribe({
      next: () => this.refresh(),
      error: (err) => {
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not update this photo.'}),
        );
      },
    });
  }

  /** Swaps this row with its neighbour and saves the new order for the whole filtered list. */
  protected move(photo: GalleryPhotoResource, direction: -1 | 1): void {
    const current = this.photos();
    const index = current.findIndex((item) => item.id === photo.id);
    const swapWith = index + direction;

    if (index < 0 || swapWith < 0 || swapWith >= current.length) {
      return;
    }

    const reordered = [...current];
    [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
    this.photos.set(reordered);

    this.galleryEndpoint.reorder(reordered.map((item) => Number(item.id))).subscribe({
      error: (err) => {
        this.photos.set(current);
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not save the new order.'}),
        );
      },
    });
  }

  protected askRemove(photo: GalleryPhotoResource): void {
    this.confirmingDeleteId.set(Number(photo.id));
  }

  protected cancelRemove(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmRemove(photo: GalleryPhotoResource): void {
    this.galleryEndpoint.remove(Number(photo.id)).subscribe({
      next: () => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(NotificationActions.show({level: 'success', message: 'Photo deleted.'}));
        this.refresh();
      },
      error: (err) => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not delete this photo.'}),
        );
      },
    });
  }

  private toSelectedPhoto(file: File): SelectedPhoto {
    return {file, preview: URL.createObjectURL(file)};
  }

  private releasePreviews(): void {
    for (const photo of this.selectedPhotos()) {
      URL.revokeObjectURL(photo.preview);
    }

    this.selectedPhotos.set([]);
  }
}
