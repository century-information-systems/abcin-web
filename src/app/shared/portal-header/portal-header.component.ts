import {Component, ViewEncapsulation, computed, input} from '@angular/core';

/** One label/value pair shown in the white details grid under the dark band. */
export interface PortalHeaderDetail {
  label: string;
  value: string | number | null | undefined;
}

/**
 * The dark identity band first built for the club dashboard, shared by every
 * portal page. Each page supplies its own identity (optional logo, eyebrow,
 * title), descriptive copy, a details grid, and projects its own status pills
 * (`[heroMeta]`), action buttons (`[heroActions]`) and footer banners
 * (`[heroFooter]`) into the same top container.
 *
 * ViewEncapsulation.None is deliberate: projected buttons and pills belong to
 * the host page's template, but the dark-band styling lives here. Every rule
 * is prefixed with `.portal-header` so nothing leaks into the rest of the app.
 */
@Component({
  selector: 'app-portal-header',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  template: `
    <section class="portal-header">
      <header class="hero">
        <div class="hero__top">
          <div class="hero__identity">
            @if (logoUrl()) {
              <img class="hero__logo" [src]="logoUrl()!" alt="" />
            }

            <div class="hero__copy">
              <p class="eyebrow">{{ eyebrow() }}</p>
              <h1>
                {{ title() }}
                @if (count() !== null && count() !== undefined) {
                  <span class="count">{{ count() }}</span>
                }
              </h1>
              <div class="hero__meta"><ng-content select="[heroMeta]" /></div>
            </div>
          </div>

          <div class="hero__actions"><ng-content select="[heroActions]" /></div>
        </div>

        @if (lede()) {
          <p class="hero__lede">{{ lede() }}</p>
        }
      </header>

      @if (details().length > 0) {
        <dl [class]="infoClass()">
          @for (detail of details(); track detail.label) {
            <div>
              <dt>{{ detail.label }}</dt>
              <dd>{{ detail.value === null || detail.value === undefined || detail.value === '' ? '—' : detail.value }}</dd>
            </div>
          }
        </dl>
      }

      <ng-content select="[heroFooter]" />
    </section>
  `,
  styleUrl: './portal-header.component.scss',
})
export class PortalHeaderComponent {
  readonly logoUrl = input<string | null | undefined>(null);
  readonly eyebrow = input.required<string>();
  readonly title = input.required<string>();
  readonly count = input<string | number | null | undefined>(null);
  readonly lede = input<string>('');
  readonly details = input<PortalHeaderDetail[]>([]);

  /**
   * Square grids (2x2, 3x3, 4x4) for perfect-square detail counts; every other
   * count lays out as one horizontal row.
   */
  protected readonly infoClass = computed(() => {
    const count = this.details().length;
    const root = Math.sqrt(count);
    const layout = count > 1 && Number.isInteger(root) ? `info--${root}x${root}` : 'info--row';

    return `info ${layout}`;
  });
}
