import {Component, inject} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {map} from 'rxjs';

// M0 wiring proof only — each module replaces its section's route(s) with
// real page components as it lands (see the Technical Build Plan). Not
// meant to still be referenced once a module is actually built out.
@Component({
  selector: 'app-placeholder-page',
  template: `
    <div class="placeholder-page">
      <h1>{{ title() }}</h1>
      <p>This section is scaffolded — its pages land with their own module.</p>
    </div>
  `,
  styles: [
    `
      .placeholder-page {
        padding: 2rem;
        font-family: var(--abcin-font-family);
        color: var(--abcin-bg);
      }
    `,
  ],
})
export class PlaceholderPage {
  private readonly route = inject(ActivatedRoute);

  protected readonly title = toSignal(this.route.data.pipe(map((data) => (data['title'] as string) ?? 'ABCIN')), {
    initialValue: 'ABCIN',
  });
}
