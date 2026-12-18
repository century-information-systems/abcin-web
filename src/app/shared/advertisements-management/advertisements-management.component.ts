import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {AdvertisementEndpoint} from '../../api/endpoints/advertisement.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {
  AD_STATUSES,
  AdImageSize,
  AdPlacement,
  AdPlacementSpec,
  AdStatus,
  AdvertisementResource,
} from '../../api/models/advertisement.model';
import {NotificationActions} from '../../store/notification/notification.actions';
import {DATE_LONG} from '../date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../portal-header/portal-header.component';
import {FORM_IMPORTS, TABLE_IMPORTS} from '../shared-imports';

type ImageSlot = 'image' | 'mobile_image';

interface PickedImage {
  file: File;
  preview: string;
}

/** The API checks the same tolerance; checking here too gives instant feedback. */
const RATIO_TOLERANCE = 0.02;

/**
 * Paid adverts: list, filters, create/edit form with a live preview in a
 * mock of the chosen placement, pause/resume and delete. One component for
 * both portals (Content Manager and Super Admin), like the payments and
 * user-management screens. Sizes come from the API's placement
 * specification, never hard-coded here.
 */
@Component({
  selector: 'app-advertisements-management',
  standalone: true,
  imports: [...FORM_IMPORTS, ...TABLE_IMPORTS, PortalHeaderComponent],
  templateUrl: './advertisements-management.component.html',
  styleUrl: './advertisements-management.component.scss',
})
export class AdvertisementsManagementComponent implements OnInit {
  private readonly endpoint = inject(AdvertisementEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly statuses = AD_STATUSES;

  protected readonly specs = signal<AdPlacementSpec[]>([]);
  protected readonly adverts = signal<AdvertisementResource[]>([]);
  protected readonly meta = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly view = signal<'list' | 'editor'>('list');
  protected readonly editing = signal<AdvertisementResource | null>(null);
  protected readonly confirmingDeleteId = signal<number | null>(null);
  protected readonly liveBanners = signal(0);

  protected readonly placementFilter = signal<AdPlacement | ''>('');
  protected readonly statusFilter = signal<AdStatus | ''>('');
  protected readonly search = signal('');
  protected readonly page = signal(1);

  /** The picked replacement images, with object URLs (kept out of the reactive form). */
  protected readonly picked = signal<Record<ImageSlot, PickedImage | null>>({image: null, mobile_image: null});
  /** Errors for the two file inputs, which are not form controls. */
  protected readonly fileErrors = signal<Record<ImageSlot, string | null>>({image: null, mobile_image: null});
  /** The upload zone a file is being dragged over, for the drop highlight. */
  protected readonly dragOver = signal<ImageSlot | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(120)]],
    advertiser: ['', [Validators.required, Validators.maxLength(120)]],
    placement: ['homepage_banner' as AdPlacement, [Validators.required]],
    alt_text: ['', [Validators.required, Validators.maxLength(255)]],
    link_url: ['', [Validators.pattern(/^https:\/\/\S+$/i), Validators.maxLength(2048)]],
    starts_on: ['', [Validators.required]],
    ends_on: ['', [Validators.required]],
    priority: [0, [Validators.min(0), Validators.max(100)]],
    is_active: [true],
    notes: ['', [Validators.maxLength(2000)]],
  });

  private readonly placementValue = toSignal(this.form.controls.placement.valueChanges, {
    initialValue: this.form.controls.placement.value,
  });

  protected readonly spec = computed(() => this.specs().find((item) => item.key === this.placementValue()) ?? null);
  protected readonly bannerSpec = computed(() => this.specs().find((item) => item.key === 'homepage_banner') ?? null);

  /** Editing an advert and moving it: its stored images no longer fit the new placement. */
  protected readonly placementChanged = computed(() => {
    const current = this.editing();

    return current !== null && current.placement !== this.placementValue();
  });

  protected readonly desktopPreview = computed(
    () => this.picked().image?.preview ?? (this.placementChanged() ? null : (this.editing()?.image_url ?? null)),
  );
  protected readonly mobilePreview = computed(
    () =>
      this.picked().mobile_image?.preview ??
      (this.placementChanged() ? null : (this.editing()?.mobile_image_url ?? null)),
  );

  protected readonly overBannerLimit = computed(() => {
    const max = this.bannerSpec()?.max_live ?? null;

    return max !== null && this.liveBanners() > max;
  });

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const list = this.adverts();
    const count = (status: AdStatus) => list.filter((advert) => advert.status === status).length;

    return [
      {label: 'Adverts listed', value: this.meta()?.total ?? list.length},
      {label: 'Live (this page)', value: count('live')},
      {label: 'Scheduled (this page)', value: count('scheduled')},
      {label: 'Expired (this page)', value: count('expired')},
    ];
  });

  ngOnInit(): void {
    this.endpoint.placements().subscribe((specs) => this.specs.set(specs));
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);

    this.endpoint
      .adminList({
        placement: this.placementFilter(),
        status: this.statusFilter(),
        search: this.search().trim(),
        page: this.page(),
      })
      .subscribe({
        next: ({data, meta}) => {
          this.adverts.set(data);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    // The banner carousel shows the top few only; tell the admin when more are live.
    this.endpoint.adminList({placement: 'homepage_banner', status: 'live'}).subscribe({
      next: ({meta}) => this.liveBanners.set(meta.total),
    });
  }

  protected setPlacementFilter(value: string): void {
    this.placementFilter.set(value as AdPlacement | '');
    this.page.set(1);
    this.refresh();
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set(value as AdStatus | '');
    this.page.set(1);
    this.refresh();
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
    this.refresh();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.refresh();
  }

  protected startCreate(): void {
    this.releasePreviews();
    this.editing.set(null);
    this.form.reset({
      title: '',
      advertiser: '',
      placement: (this.placementFilter() || 'homepage_banner') as AdPlacement,
      alt_text: '',
      link_url: '',
      starts_on: this.isoDate(new Date()),
      ends_on: this.isoDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
      priority: 0,
      is_active: true,
      notes: '',
    });
    this.view.set('editor');
  }

  protected startEdit(advert: AdvertisementResource): void {
    this.releasePreviews();
    this.editing.set(advert);
    this.form.reset({
      title: advert.title,
      advertiser: advert.advertiser,
      placement: advert.placement,
      alt_text: advert.alt_text,
      link_url: advert.link_url ?? '',
      starts_on: advert.starts_on,
      ends_on: advert.ends_on,
      priority: advert.priority,
      is_active: advert.is_active,
      notes: advert.notes ?? '',
    });
    this.view.set('editor');
  }

  protected cancelEdit(): void {
    this.releasePreviews();
    this.view.set('list');
  }

  protected sizeLabel(size: AdImageSize | null | undefined): string {
    return size ? `${size.width} × ${size.height} px` : '';
  }

  /** CSS aspect-ratio for the preview frame, e.g. "1200 / 300". */
  protected ratioOf(size: AdImageSize | null | undefined): string {
    return size ? `${size.width} / ${size.height}` : '4 / 1';
  }

  protected async onImagePicked(slot: ImageSlot, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    // Reset so the same file can be picked again after removal.
    input.value = '';

    await this.acceptFile(slot, file);
  }

  protected onDragOver(slot: ImageSlot, event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(slot);
  }

  protected onDragLeave(slot: ImageSlot): void {
    if (this.dragOver() === slot) {
      this.dragOver.set(null);
    }
  }

  protected async onDrop(slot: ImageSlot, event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragOver.set(null);
    await this.acceptFile(slot, event.dataTransfer?.files?.[0]);
  }

  private async acceptFile(slot: ImageSlot, file: File | undefined): Promise<void> {
    if (!file) {
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.setFileError(slot, 'Use a JPG, PNG or WebP image.');

      return;
    }

    const size = slot === 'image' ? this.spec()?.desktop : this.spec()?.mobile;
    const problem = size ? await this.checkImage(file, size) : null;

    if (problem) {
      this.setFileError(slot, problem);

      return;
    }

    this.clearPicked(slot);
    this.picked.update((current) => ({...current, [slot]: {file, preview: URL.createObjectURL(file)}}));
    this.setFileError(slot, null);
  }

  protected removePicked(slot: ImageSlot): void {
    this.clearPicked(slot);
    this.setFileError(slot, null);
  }

  protected submit(): void {
    this.form.markAllAsTouched();

    const current = this.editing();
    const spec = this.spec();
    const {image, mobile_image: mobile} = this.picked();
    let problem = false;

    if (!image && (current === null || this.placementChanged())) {
      this.setFileError(
        'image',
        current === null ? 'Choose the advert image.' : 'The placement changed, so upload a new image for it.',
      );
      problem = true;
    }

    const needsMobile = spec?.mobile_required ?? false;
    const hasStoredMobile = current !== null && !this.placementChanged() && current.mobile_image_url !== null;

    if (needsMobile && !mobile && !hasStoredMobile) {
      this.setFileError('mobile_image', 'This placement needs a mobile image as well.');
      problem = true;
    }

    const {starts_on: startsOn, ends_on: endsOn} = this.form.getRawValue();

    if (startsOn && endsOn && endsOn < startsOn) {
      this.form.controls.ends_on.setErrors({order: true});
    }

    if (this.form.invalid || problem) {
      return;
    }

    const value = this.form.getRawValue();
    const dto = {
      title: value.title.trim(),
      advertiser: value.advertiser.trim(),
      placement: value.placement,
      alt_text: value.alt_text.trim(),
      link_url: value.link_url.trim() || null,
      starts_on: value.starts_on,
      ends_on: value.ends_on,
      priority: Number(value.priority) || 0,
      is_active: value.is_active,
      notes: value.notes.trim() || null,
      image: image?.file ?? null,
      mobile_image: needsMobile ? (mobile?.file ?? null) : null,
    };

    this.saving.set(true);
    const request$ = current ? this.endpoint.update(current.id, dto) : this.endpoint.create(dto);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.releasePreviews();
        this.notify('success', current ? 'Advert updated.' : 'Advert created.');
        this.view.set('list');
        this.refresh();
      },
      error: (err) => {
        this.saving.set(false);
        this.applyServerErrors(err.error?.errors);
        this.notify('error', err.error?.message ?? 'Could not save this advert.');
      },
    });
  }

  protected togglePause(advert: AdvertisementResource): void {
    const request$ = advert.is_active ? this.endpoint.pause(advert.id) : this.endpoint.resume(advert.id);

    request$.subscribe({
      next: () => {
        this.notify('success', advert.is_active ? 'Advert paused.' : 'Advert resumed.');
        this.refresh();
      },
      error: (err) => this.notify('error', err.error?.message ?? 'Could not update this advert.'),
    });
  }

  protected askRemove(advert: AdvertisementResource): void {
    this.confirmingDeleteId.set(advert.id);
  }

  protected cancelRemove(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmRemove(advert: AdvertisementResource): void {
    this.endpoint.remove(advert.id).subscribe({
      next: () => {
        this.confirmingDeleteId.set(null);
        this.notify('success', 'Advert deleted.');
        this.refresh();
      },
      error: (err) => {
        this.confirmingDeleteId.set(null);
        this.notify('error', err.error?.message ?? 'Could not delete this advert.');
      },
    });
  }

  /** Reads the file's pixel size and compares it with the placement's target. */
  private checkImage(file: File, target: AdImageSize): Promise<string | null> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(url);
        const targetRatio = target.width / target.height;
        const actual = img.naturalWidth / Math.max(img.naturalHeight, 1);
        const ratioLabel = this.ratioLabel(target);
        const found = `${img.naturalWidth} × ${img.naturalHeight} px`;

        if (Math.abs(actual - targetRatio) / targetRatio > RATIO_TOLERANCE) {
          resolve(`Must be ${ratioLabel}, e.g. ${this.sizeLabel(target)} (this image is ${found}).`);
        } else if (img.naturalWidth < target.width) {
          resolve(`Must be at least ${target.width} px wide (this image is ${img.naturalWidth} px wide).`);
        } else {
          resolve(null);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve('This file could not be read as an image.');
      };

      img.src = url;
    });
  }

  private ratioLabel(size: AdImageSize): string {
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const divisor = gcd(size.width, size.height);

    return `${size.width / divisor}:${size.height / divisor}`;
  }

  /** Laravel's 422 `errors` object onto the matching form fields / file slots. */
  private applyServerErrors(errors: Record<string, string[]> | undefined): void {
    if (!errors) {
      return;
    }

    for (const [field, messages] of Object.entries(errors)) {
      const message = messages[0];

      if (field === 'image' || field === 'mobile_image') {
        this.setFileError(field, message);
        continue;
      }

      const control = this.form.get(field);

      if (control) {
        control.setErrors({server: message});
        control.markAsTouched();
      }
    }
  }

  protected serverError(field: string): string | null {
    const control = this.form.get(field);

    return control?.touched ? ((control.errors?.['server'] as string | undefined) ?? null) : null;
  }

  private setFileError(slot: ImageSlot, message: string | null): void {
    this.fileErrors.update((current) => ({...current, [slot]: message}));
  }

  private clearPicked(slot: ImageSlot): void {
    const existing = this.picked()[slot];

    if (existing) {
      URL.revokeObjectURL(existing.preview);
    }

    this.picked.update((current) => ({...current, [slot]: null}));
  }

  private releasePreviews(): void {
    this.clearPicked('image');
    this.clearPicked('mobile_image');
    this.fileErrors.set({image: null, mobile_image: null});
  }

  private isoDate(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  private notify(level: 'success' | 'error', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
