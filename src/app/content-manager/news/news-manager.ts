import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {NewsArticleAdminResource, NewsArticleStatus} from '../../api/models/news.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS, TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

// M8 — News. The body field is a plain textarea for now; a rich-text
// editor (Quill/TipTap, per the Build Plan) is a fast-follow, not blocking
// the CRUD/publish workflow this screen exists to cover.
@Component({
  selector: 'app-news-manager',
  standalone: true,
  imports: [...FORM_IMPORTS, ...TABLE_IMPORTS, PortalHeaderComponent],
  templateUrl: './news-manager.html',
  styleUrl: './news-manager.scss',
})
export class NewsManager implements OnInit {
  private readonly newsEndpoint = inject(NewsEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly articles = signal<NewsArticleAdminResource[]>([]);
  protected readonly loading = signal(false);
  protected readonly view = signal<'list' | 'editor'>('list');
  protected readonly editingId = signal<number | null>(null);
  protected readonly statusFilter = signal<NewsArticleStatus | ''>('');
  protected readonly confirmingDeleteId = signal<number | null>(null);
  // Always unfiltered — shown as the stat row regardless of the active
  // status filter, so it never implies "0 published" just because the
  // Draft tab happens to be selected.
  protected readonly stats = signal({published: 0, draft: 0});
  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => [
    {label: 'Published', value: this.stats().published},
    {label: 'Drafts', value: this.stats().draft},
    {label: 'Total articles', value: this.stats().published + this.stats().draft},
    {label: 'Status filter', value: this.statusFilter() || 'All'},
  ]);
  protected coverImageFile: File | null = null;

  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    category: [''],
    body: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.refresh();
    this.refreshStats();
  }

  protected refresh(): void {
    this.loading.set(true);
    this.newsEndpoint
      .adminList({status: this.statusFilter() || undefined})
      .subscribe({
        next: (page) => {
          this.articles.set(page.items);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  private refreshStats(): void {
    this.newsEndpoint
      .adminList({status: 'published', perPage: 1})
      .subscribe((page) => this.stats.update((s) => ({...s, published: page.total})));
    this.newsEndpoint
      .adminList({status: 'draft', perPage: 1})
      .subscribe((page) => this.stats.update((s) => ({...s, draft: page.total})));
  }

  protected setStatusFilter(status: NewsArticleStatus | ''): void {
    this.statusFilter.set(status);
    this.refresh();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.coverImageFile = null;
    this.form.reset({title: '', category: '', body: ''});
    this.view.set('editor');
  }

  protected startEdit(article: NewsArticleAdminResource): void {
    this.editingId.set(article.id);
    this.coverImageFile = null;
    this.form.reset({title: article.title, category: article.category ?? '', body: article.body});
    this.view.set('editor');
  }

  protected cancelEdit(): void {
    this.view.set('list');
  }

  protected onCoverImageSelected(event: Event): void {
    this.coverImageFile = (event.target as HTMLInputElement).files?.item(0) ?? null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const {title, category, body} = this.form.getRawValue();
    const payload = {title, body, category: category || undefined, coverImage: this.coverImageFile};
    const id = this.editingId();

    const request$ = id ? this.newsEndpoint.update(id, payload) : this.newsEndpoint.create(payload);

    request$.subscribe({
      next: () => {
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: id ? 'Article updated.' : 'Article created.'}),
        );
        this.view.set('list');
        this.refresh();
        this.refreshStats();
      },
      error: (err) => {
        this.store.dispatch(
          NotificationActions.show({
            level: 'error',
            message: err.error?.message ?? 'Could not save the article.',
          }),
        );
      },
    });
  }

  protected togglePublish(article: NewsArticleAdminResource): void {
    const request$ =
      article.status === 'published' ? this.newsEndpoint.unpublish(article.id) : this.newsEndpoint.publish(article.id);

    request$.subscribe({
      next: () => {
        this.refresh();
        this.refreshStats();
      },
      error: (err) => {
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not update the article.'}),
        );
      },
    });
  }

  /** First click arms the row's inline confirmation; a second click (confirmRemove) actually deletes. */
  protected askRemove(article: NewsArticleAdminResource): void {
    this.confirmingDeleteId.set(article.id);
  }

  protected cancelRemove(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmRemove(article: NewsArticleAdminResource): void {
    this.newsEndpoint.remove(article.id).subscribe({
      next: () => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(NotificationActions.show({level: 'success', message: 'Article deleted.'}));
        this.refresh();
        this.refreshStats();
      },
      error: (err) => {
        this.confirmingDeleteId.set(null);
        this.store.dispatch(
          NotificationActions.show({level: 'error', message: err.error?.message ?? 'Could not delete the article.'}),
        );
      },
    });
  }
}
