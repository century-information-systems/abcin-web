// Century convention: small, themed arrays of standalone-component
// dependencies, spread into each component's own `imports: [...]` — no
// SharedModule, no NgModule. See the `century-angular-conventions` skill,
// references/standalone-shared-imports.md.
//
// ABCIN's design is custom (built against the Figma file, not a UI
// library), so these groups are mostly Angular's own forms/router/pipes —
// add a themed group here (not into an existing one) the first time a
// genuinely reusable *your-own* component needs spreading into several
// pages (e.g. a hand-built DIALOG_IMPORTS once a modal component exists).

import {CommonModule, CurrencyPipe, DatePipe} from '@angular/common';
import {ReactiveFormsModule} from '@angular/forms';
import {RouterLink, RouterLinkActive} from '@angular/router';

export const FORM_IMPORTS = [ReactiveFormsModule, CommonModule];

export const NAV_IMPORTS = [RouterLink, RouterLinkActive];

// TitleCasePipe is not in this list deliberately: @angular/common 21 no longer
// ships it at runtime, so `| titleCase` fails to compile with NG8004. Capitalise
// with CSS `text-transform` instead.
export const FORMAT_IMPORTS = [DatePipe, CurrencyPipe];

export const TABLE_IMPORTS = [CommonModule, ...FORMAT_IMPORTS];

// Combine groups for a recurring page shape (a dashboard list + its
// filters), once that shape actually recurs — don't pre-build this before
// a second page needs it.
// export const CRUD_PAGE_IMPORTS = [...TABLE_IMPORTS, ...FORM_IMPORTS];
