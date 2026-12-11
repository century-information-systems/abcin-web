import {Component, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {GalleryEndpoint} from '../../api/endpoints/gallery.endpoint';
import {GALLERY_COLLECTIONS, GalleryCollection, GalleryPhotoResource} from '../../api/models/gallery.model';
import {FORM_IMPORTS, TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * Content Manager CRUD for the photo gallery — the page behind the public
 * gallery and the landing page's bento strip. Mirrors LeadersManager:
 * list/editor views, publish toggle, inline delete confirmation, reorder.
 */
@Component({
  selector: 'app-gallery-manager',
  standalone: true,
  imports: [...FORM_IMPORTS, ...TABLE_IMPORTS],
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
  /** Object URL of the picked file, and the file itself (kept out of the form). */
  protected readonly imagePreview = signal<string | null>(null);
  private imageFile: File | null = null;

  protected readonly form = this.fb.nonNullable.group({
    alt: ['', [Validators.required]],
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
    this.releasePreview();
    this.editingId.set(null);
    this.imageFile = null;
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
    this.releasePreview();
    this.editingId.set(Number(photo.id));
    this.imageFile = null;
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
    this.releasePreview();
    this.imageFile = null;
    this.view.set('list');
  }

  protected onImageSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.item(0) ?? null;

    this.releasePreview();
    this.imageFile = file;
    this.imagePreview.set(file ? URL.createObjectURL(file) : null);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const id = this.editingId();

    if (!id && !this.imageFile) {
      this.store.dispatch(NotificationActions.show({level: 'error', message: 'Choose a photo to upload.'}));

      return;
    }

    const {alt, caption, event, year, collection} = this.form.getRawValue();
    const payload = {
      alt,
      caption: caption || null,
      event: event || null,
      year: Number(year) || null,
      collection,
      image: this.imageFile,
    };

    this.saving.set(true);

    const request$ = id ? this.galleryEndpoint.update(id, payload) : this.galleryEndpoint.create(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.releasePreview();
        this.imageFile = null;
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: id ? 'Photo updated.' : 'Photo uploaded.'}),
        );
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

  private releasePreview(): void {
    const url = this.imagePreview();

    if (url) {
      URL.revokeObjectURL(url);
      this.imagePreview.set(null);
    }
  }
}
