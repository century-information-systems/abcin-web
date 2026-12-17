import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {SettingEndpoint} from '../../api/endpoints/setting.endpoint';
import {
  SettingGroup,
  SettingResource,
  koboToNaira,
  nairaToKobo,
} from '../../api/models/setting.model';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {NotificationActions} from '../../store/notification/notification.actions';

interface SettingSection {
  group: SettingGroup;
  settings: SettingResource[];
}

/**
 * M11 Settings. One flat key/value payload, grouped into three sections; the
 * whole form saves in a single PATCH, and money inputs show naira while the
 * store keeps kobo.
 *
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Platform Settings"
        lede="Set the new club registration and annual renewal fees. Changes apply to future payments."
      >
        @if (dirty()) {
          <span heroMeta class="count" data-action="dirty">Unsaved changes</span>
        }
        <button heroActions type="button" class="btn" [disabled]="!dirty() || busy()" (click)="discard()">
          Discard
        </button>
        <button
          heroActions
          type="button"
          class="btn btn--primary"
          data-action="save-settings"
          [disabled]="!dirty() || busy()"
          (click)="save()"
        >
          {{ busy() ? 'Saving…' : 'Save changes' }}
        </button>
      </app-portal-header>

      @if (loading()) {
        <p class="muted">Loading settings…</p>
      } @else if (loadError()) {
        <p class="muted" role="alert">{{ loadError() }} <button type="button" class="btn" (click)="load()">Retry</button></p>
      } @else {
        @for (section of sections(); track section.group) {
          <section class="card" [attr.data-group]="section.group">
            <h2>{{ section.group }}</h2>

            <div class="fields">
              @for (setting of section.settings; track setting.key) {
                <div class="field" [attr.data-setting]="setting.key">
                  <span class="field__label">{{ setting.label }}</span>

                  @if (setting.type === 'lines') {
                    <textarea
                      rows="6"
                      [attr.aria-label]="setting.label"
                      [value]="values()[setting.key]"
                      (input)="update(setting.key, $any($event.target).value)"
                    ></textarea>
                  } @else {
                    <input
                      [type]="setting.type === 'money' || setting.type === 'number' ? 'number' : 'text'"
                      [attr.min]="setting.type === 'money' || setting.type === 'number' ? 0 : null"
                      [attr.aria-label]="setting.label"
                      [value]="values()[setting.key]"
                      (input)="update(setting.key, $any($event.target).value)"
                    />
                  }

                  <span class="field__hint">
                    {{ setting.hint }}
                    @if (setting.type === 'money') {
                      <em>Shown here in naira; stored as kobo.</em>
                    }
                  </span>
                </div>
              }
            </div>
          </section>
        }
      }
    </section>
  `,
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  private readonly endpoint = inject(SettingEndpoint);
  private readonly store = inject(Store);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly busy = signal(false);
  protected readonly settings = signal<SettingResource[]>([]);
  protected readonly values = signal<Record<string, string>>({});
  private readonly initial = signal<Record<string, string>>({});

  protected readonly sections = computed<SettingSection[]>(() => {
    const order: SettingGroup[] = ['Fees'];

    return order.map((group) => ({
      group,
      settings: this.settings().filter((setting) => setting.group === group),
    }));
  });

  protected readonly dirty = computed(() => {
    const initial = this.initial();
    const values = this.values();

    return Object.keys(values).some((key) => values[key] !== initial[key]);
  });

  ngOnInit(): void {
    this.load();
  }

  protected update(key: string, value: string): void {
    this.values.update((current) => ({...current, [key]: value}));
  }

  protected discard(): void {
    this.values.set({...this.initial()});
  }

  protected save(): void {
    const items: {key: string; value: string}[] = [];
    let problem: string | null = null;

    for (const setting of this.settings()) {
      const value = this.values()[setting.key] ?? '';

      if (setting.type === 'money') {
        const kobo = nairaToKobo(value);

        if (kobo === null) {
          problem = `${setting.label} must be an amount in naira.`;
          break;
        }

        items.push({key: setting.key, value: String(kobo)});
        continue;
      }

      items.push({key: setting.key, value});
    }

    if (problem) {
      this.store.dispatch(NotificationActions.show({level: 'error', message: problem}));
      return;
    }

    this.busy.set(true);

    this.endpoint.save({settings: items}).subscribe({
      next: ({data}) => {
        this.busy.set(false);
        this.apply(data);
        this.store.dispatch(
          NotificationActions.show({level: 'success', message: 'Settings saved across the platform.'}),
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.store.dispatch(
          NotificationActions.show({
            level: 'error',
            message: err.error?.message ?? 'The settings could not be saved.',
          }),
        );
      },
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');

    this.endpoint.list().subscribe({
      next: ({data}) => {
        this.apply(data);
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.loadError.set('The platform fees could not be loaded.'); },
    });
  }

  /** Seeds both the display values and the dirty baseline. */
  private apply(data: SettingResource[]): void {
    const values: Record<string, string> = {};

    for (const setting of data) {
      values[setting.key] = setting.type === 'money' ? koboToNaira(setting.value) : setting.value;
    }

    this.settings.set(data);
    this.values.set({...values});
    this.initial.set({...values});
  }
}
