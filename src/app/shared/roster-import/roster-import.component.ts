import {Component, EventEmitter, Output, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {ImportReport} from '../../api/models/club.model';
import {NotificationActions} from '../../store/notification/notification.actions';

type ImportType = 'club' | 'player' | 'combined';

interface NewClubChoice {
  name: string;
  keep: boolean;
}

/**
 * Admin bulk-import entry point, shared by Clubs Management and Players
 * Management: pick what the file contains (club list / player list /
 * combined), then — only for a combined file whose club columns name a club
 * ABCIN doesn't know yet — confirm which of those new clubs to actually
 * create before anything is written (PlayerController::previewImport).
 * A club-only or player-only file skips straight to import: a club list is
 * deliberately all clubs (nothing to confirm), and a player list never
 * creates a club at all (an unmatched name just skips that membership).
 */
@Component({
  selector: 'app-roster-import',
  standalone: true,
  imports: [],
  template: `
    <button [class.is-loading]="busy()" type="button" class="btn" [class.is-disabled]="busy()" [disabled]="busy()" (click)="openDialog()">
      Import roster
    </button>

    @if (open()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="close()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="roster-import-title">
          <div class="modal__head">
            <div>
              <h2 id="roster-import-title">Import roster</h2>
              <p class="modal__meta">Choose what this file contains.</p>
            </div>
            <button type="button" class="modal__close" aria-label="Close" (click)="close()">×</button>
          </div>

          @if (step() === 'type') {
            <div class="type-grid">
              <button type="button" class="type-card" (click)="chooseType('club')">
                <strong>Club list</strong>
                <span>Club name, state, address, chairman. Creates or updates clubs only.</span>
              </button>
              <button type="button" class="type-card" (click)="chooseType('player')">
                <strong>Player list</strong>
                <span>Players joining clubs that already exist. Never creates a new club.</span>
              </button>
              <button type="button" class="type-card" (click)="chooseType('combined')">
                <strong>Combined</strong>
                <span>Players and their clubs together. Confirms any new club before creating it.</span>
              </button>
            </div>
          }

          @if (step() === 'file') {
            <div class="file-step">
              <p class="file-step__hint">{{ hintFor(type()) }}</p>
              <label class="btn btn--primary">
                {{ previewing() ? 'Reading file…' : 'Choose file' }}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  hidden
                  [disabled]="previewing()"
                  (change)="onFileSelected($event)"
                />
              </label>
              <button type="button" class="link-btn" (click)="step.set('type')">Back</button>
            </div>
          }

          @if (step() === 'confirm') {
            <div class="confirm-step">
              <p>
                This file names {{ newClubs().length }} club{{ newClubs().length === 1 ? '' : 's' }} ABCIN doesn't
                have yet. Keep the ones to create — unchecked clubs are skipped, along with any membership that only
                referenced them.
              </p>
              <ul class="confirm-list">
                @for (club of newClubs(); track club.name) {
                  <li>
                    <label>
                      <input type="checkbox" [checked]="club.keep" (change)="toggleKeep(club)" />
                      {{ club.name }}
                    </label>
                  </li>
                }
              </ul>
              @if (error()) {
                <p class="field-error">{{ error() }}</p>
              }
              <div class="modal__actions">
                <button type="button" class="btn" (click)="step.set('type')">Cancel</button>
                <button [class.is-loading]="importing()" type="button" class="btn btn--primary" [disabled]="importing()" (click)="confirmAndImport()">
                  {{ importing() ? 'Importing…' : 'Import' }}
                </button>
              </div>
            </div>
          }

          @if (error() && step() !== 'confirm') {
            <p class="field-error">{{ error() }}</p>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './roster-import.component.scss',
})
export class RosterImportComponent {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly store = inject(Store);

  @Output() imported = new EventEmitter<void>();

  protected readonly open = signal(false);
  protected readonly step = signal<'type' | 'file' | 'confirm'>('type');
  protected readonly type = signal<ImportType | null>(null);
  protected readonly previewing = signal(false);
  protected readonly importing = signal(false);
  protected readonly error = signal('');
  protected readonly newClubs = signal<NewClubChoice[]>([]);

  protected readonly busy = signal(false);
  private file: File | null = null;

  protected openDialog(): void {
    this.open.set(true);
    this.step.set('type');
    this.type.set(null);
    this.error.set('');
    this.newClubs.set([]);
    this.file = null;
  }

  protected close(): void {
    this.open.set(false);
  }

  protected chooseType(type: ImportType): void {
    this.type.set(type);
    this.error.set('');
    this.step.set('file');
  }

  protected hintFor(type: ImportType | null): string {
    switch (type) {
      case 'club':
        return 'Columns: name, state, address, chairman_name.';
      case 'player':
        return 'Columns: name, primary_club, secondary_club, phone, category. Club names must already exist.';
      default:
        return 'Columns: name, primary_club, secondary_club, phone, category.';
    }
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    this.file = file;
    this.error.set('');

    if (this.type() === 'combined') {
      this.previewAndMaybeConfirm(file);
    } else {
      this.runImport(file, []);
    }
  }

  private previewAndMaybeConfirm(file: File): void {
    this.previewing.set(true);

    this.playerEndpoint.previewImport(file).subscribe({
      next: (preview) => {
        this.previewing.set(false);

        if (preview.new_clubs.length > 0) {
          this.newClubs.set(preview.new_clubs.map((name) => ({name, keep: true})));
          this.step.set('confirm');
        } else {
          this.runImport(file, []);
        }
      },
      error: (err) => {
        this.previewing.set(false);
        this.error.set(err.error?.message ?? 'That file could not be read.');
      },
    });
  }

  protected toggleKeep(club: NewClubChoice): void {
    this.newClubs.set(this.newClubs().map((c) => (c === club ? {...c, keep: !c.keep} : c)));
  }

  protected confirmAndImport(): void {
    if (!this.file) {
      return;
    }

    const excludeClubs = this.newClubs()
      .filter((c) => !c.keep)
      .map((c) => c.name);

    this.runImport(this.file, excludeClubs);
  }

  private runImport(file: File, excludeClubs: string[]): void {
    this.importing.set(true);
    this.busy.set(true);

    const type = this.type();
    const request =
      type === 'club'
        ? this.clubEndpoint.import(file)
        : this.playerEndpoint.import(file, {mode: type === 'player' ? 'player' : 'combined', excludeClubs});

    request.subscribe({
      next: (report) => {
        this.importing.set(false);
        this.busy.set(false);
        this.open.set(false);
        this.imported.emit();
        this.notify('success', this.summarize(report));
      },
      error: (err) => {
        this.importing.set(false);
        this.busy.set(false);
        this.error.set(err.error?.message ?? 'That file could not be imported.');
      },
    });
  }

  private summarize(report: ImportReport): string {
    const parts: string[] = [`${report.created} created`];

    if (report.updated !== undefined) {
      parts.push(`${report.updated} updated`);
    }

    if (report.matched !== undefined) {
      parts.push(`${report.matched} matched`);
    }

    if (report.memberships !== undefined) {
      parts.push(`${report.memberships} memberships`);
    }

    if (report.skipped.length > 0) {
      parts.push(`${report.skipped.length} skipped`);
    }

    return `Import complete: ${parts.join(', ')}.`;
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
