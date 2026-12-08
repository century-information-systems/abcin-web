---
title: "ABCIN — Client Change Requests: Implementation Plan"
subtitle: "Merging the Dec 8, 2026 client feedback into the existing build (M0–M12)"
---

# ABCIN — Client Change Requests: Implementation Plan

Dec 8, 2026 · @Daniel Alamba · Companion to the *ABCIN Technical Build Plan*

## How to Use This Document

This plan takes the client feedback received on Dec 8 and maps every item onto (a) what the *Technical Build Plan* already says and (b) what is already built in `abcin-api` and `abcin-web` on `feature/m7-payments`. Each change request (CR) lists the existing code it touches, backend tasks, frontend tasks and a Definition of Done, so it slots into the existing module order instead of becoming a parallel track.

The same Working Agreement applies: frontend-led, API-first, Century Angular conventions (standalone components, `api/models` + `api/endpoints` pairs, NgRx only for auth/loading/notification), amounts in kobo, and every endpoint returning `{ data, message }`.

**Assumptions** (marked ⚠ below) are open questions for the client. Each has a default so work can start; confirm before the CR is merged.

## Summary

| CR | Client request | Extends module | Status in code today | Phase |
|---|---|---|---|---|
| CR-1 | Logo preview + logo validation fix | M3 Clubs | API validates type/size; UI checks size only, no preview | A |
| CR-2 | Phone number validation | M1 Auth / M3 / M4 | Required only; API `max:20` | A |
| CR-3 | Password preview (show/hide) | M1 Auth | Plain password inputs | A |
| CR-4 | Club email mandatory; players optional; club account email = club email | M1 / M3 | Email optional for both | A |
| CR-5 | Dates shown in words | Cross-cutting | Mix of ISO strings and `mediumDate` | A |
| CR-6 | Loader on forms | Cross-cutting | No submit loading state on registration | A |
| CR-7 | NIN rules | M4 / M5 | Player NIN required (11 digits) | A |
| CR-8 | Clubs that are not up to date: dashboard only, no actions | M3 / M7 | Only "add member" gated, and only on first registration fee | B |
| CR-9 | New club ₦60,000 / Old club ₦50,000 annual fee | M7 / M11 | Fees configured, but clubs already in the DB are still asked for the ₦60,000 registration fee | B |
| CR-10 | Member dues can be quarterly | M7 | Monthly / yearly only | B |
| CR-11 | Public list of clubs | M2 / M3 | Admin-only `GET /clubs` | C |
| CR-12 | Club excos on club pages | M3 | Officials: chairman, secretary, treasurer, coach, other | C |
| CR-13 | ABCIN Previous Chairmen + Board of Trustees | New (M8-style content) | Not built | C |
| CR-14 | BFN, BWF, Badminton Confederation of Africa | M2 Public site | Placeholder "BWF"/"BFN" marks on tournament cards | C |

**Phases.** A — form & UX fixes (~1 day). B — payment & access rules (~1–2 days, migration + tests). C — new public content (~2–3 days, new pages, endpoints, Content Manager screens). Branch per phase off `feature/m7-payments`: `feature/cr-a-forms`, `feature/cr-b-payments-access`, `feature/cr-c-public-content`.

# Phase A — Form & UX Fixes

## CR-1 — Logo Preview & Validation

**Build plan:** M3 — "File uploads are validated server-side (type, size) and rejected uploads show a clear Angular form error."

**Existing code**

* API: `RegisterRequest` / `UpdateClubRequest` use `UploadRules::image()` (`jpg,jpeg,png,webp`, size cap) — already correct; `logo` is `nullable` at registration.
* Web: `auth/register-club/register-club.ts` `selectLogo()` checks size only (`LOGO_MAX_BYTES`, 2MB); the upload box shows the file name only. The club edit modal in `club/club-dashboard.component.ts` has the same gap.

**Frontend tasks**

* Add a shared `shared/validators/image-file.ts` helper: checks MIME (`image/png|jpeg|webp`) and size; returns a message string. Use it in register-club and the club edit modal.
* Preview: on select, `URL.createObjectURL(file)` into a `logoPreview` signal; render a round thumbnail inside `upload__box` with a "Change" / "Remove" action; revoke the URL on change/destroy.
* Show `logoError()` under the field and mark the form invalid while it is set.
* Map the API's 422 `errors.logo` onto the same message slot (already partly handled in `register-club.ts`).

**Backend tasks**

* ⚠ If the logo becomes mandatory: `RegisterRequest` → `'logo' => ['required_if:type,club', ...UploadRules::image()]`; add a `ClubTest` case. *Default: keep optional.*

**Definition of Done**

* Selecting a logo shows a preview immediately; a PDF or >2MB file shows an inline error and the submit button stays disabled.
* Same behaviour in the dashboard "Edit club" modal.

## CR-2 — Phone Number Validation

**Existing code:** API `RegisterRequest` `phone => required|string|max:20`; web `register-club.ts` / `register.ts` `Validators.required` only. Club members and coordinators also take phone numbers (`StoreMemberRequest`, `StoreCoordinatorRequest`).

**Rule:** Nigerian mobile — `0` + 10 digits (`08012345678`) or `+234` + 10 digits (`+2348012345678`). Strip spaces/dashes before validating; store normalised as `+234XXXXXXXXXX`.

**Backend tasks**

* New `app/Rules/NigerianPhone.php` (or a regex in `Requests/Concerns`), applied to `RegisterRequest.phone`, `chairman_phone`, member and coordinator phone fields.
* Normalise in a `prepareForValidation()` hook so login-by-phone (`LoginRequest`) matches the stored format — update `AuthService` lookup accordingly.
* Tests: too short, too long, letters, both accepted formats.

**Frontend tasks**

* `shared/validators/phone.validator.ts` (`nigerianPhone()`), used on every phone control; messages: "Phone number is incomplete" (too short) / "Phone number is too long".
* `inputmode="tel"` and `maxlength` on inputs.

**DoD:** an incomplete or over-long number cannot be submitted, from the UI or directly against the API.

## CR-3 — Password Preview

**Existing code:** `type="password"` inputs in `auth/login/login.html`, `auth/register/register.html`, `auth/register-club/register-club.html`, `auth/reset-password`.

**Frontend tasks**

* Small standalone `shared/password-field/password-field.component.ts` (input + eye toggle button, `aria-pressed`, `aria-label="Show password"`) **or** a `showPassword` signal per form — prefer the component so all five fields behave the same.

**DoD:** every password field has a working show/hide toggle that is keyboard-accessible.

## CR-4 — Email Rules (Club vs Player)

**Existing code:** migration `make_email_nullable_on_users_table`; `RegisterRequest.email => nullable|email|unique`; web `email: ['', [Validators.email]]` on both forms; login accepts email or phone.

**Backend tasks**

* `RegisterRequest`: `'email' => ['required_if:type,club', 'nullable', 'email', 'max:255', Rule::unique('users','email')]`. Players stay optional.
* Tests: club without email → 422; player without email → 201.

**Frontend tasks**

* `register-club.ts`: add `Validators.required` to `email`; relabel the field **"Club email"** with helper text "Use the club's official email, not a personal address — this is the club account's login and where receipts go."
* `register.ts` (player): label "Email (optional)".
* Review step of club registration shows the club email under Club Information, not under the chairman.

**DoD:** a club cannot register without an email; a player can.

## CR-5 — Dates in Words

**Existing code:** API resources return `toDateString()` (`registration_date`, `renewal_due_at`, `date_of_birth`, `played_on`); the web renders some raw and some with `date: 'mediumDate'` / `'medium'`.

**Frontend tasks**

* Standard format: **`d MMMM y`** → "8 December 2026" (date-times: `d MMMM y, h:mm a`). Put the strings in `shared/date-formats.ts` (`DATE_LONG`, `DATETIME_LONG`) and use them with the existing `DatePipe` in `FORMAT_IMPORTS`.
* Replace every `mediumDate` / `medium` / raw date in: club dashboard (registration date, renewal due, transfer window), player dashboard, payments, approvals, players management, transfer windows, match results, news manager, `news.endpoint.ts` helper.
* API stays ISO — formatting is a render concern (same rule as kobo → ₦).

**DoD:** no screen shows an ISO date or abbreviated month.

## CR-6 — Loaders

**Existing code:** `club-dashboard.component.ts` already uses `feeBusy()` / `certificateLoading()`; registration and login forms have no visible in-flight state. NgRx `loading` slice exists.

**Frontend tasks**

* Shared button spinner style (`.btn.is-loading`) in `shared/dashboard-shell.scss` / `auth-shell.scss`.
* `submitting` signal on login, register, register-club, OTP verify, forgot/reset password; disable the button and show the spinner while the request runs; re-enable on error.
* Page-level skeleton/loader for the first fetch on club dashboard and the new public clubs page.

**DoD:** double-clicking Submit never sends two requests; every async form shows progress.

## CR-7 — NIN Rules

**Build plan:** M4 — players carry `nin`; M5 — "NIN Verification" approval step.

**Existing code:** player NIN `required_if:type,player|digits:11|unique`; web pattern `^\d{11}$`. Club chairman has no NIN field.

⚠ **Client note was truncated ("NIN SHOULD…").** *Default assumption:* NIN is required (11 digits, unique) for players **and** for the club chairman at club registration; it is masked in lists (`•••••••1234`) and visible in full only to Super Admin/Secretary.

**Backend tasks (default)**

* Migration: `club_officials.nin` (nullable, string 11). `RegisterRequest`: `chairman_nin => required_if:type,club|digits:11`.
* `PlayerResource` / official resources: mask NIN unless the viewer can `viewSensitive`.

**Frontend tasks (default)**

* Chairman NIN field in register-club (same validator as player); masked display in players management and club dashboard.

# Phase B — Payment & Access Rules

## CR-8 — Clubs Not Up to Date: Dashboard Only

**Build plan:** not covered. M7 tracks registration/renewal payments only.

**Existing code**

* `ClubPolicy::addMembers()` = `manageMembers()` **and** `PaymentService::hasPaidRegistration()`.
* `PaymentService::renewalDueDate()` — "No enforcement — display only."
* `ClubResource` exposes `registration_fee_paid`, `renewal_due_at`.

**Backend tasks**

* `PaymentService::isInGoodStanding(Club $club): bool` — registration paid **and** (`renewalDueDate` is null or in the future). Optional grace period `config('payments.renewal_grace_days', 0)`.
* `ClubResource`: add `in_good_standing` (bool) and `standing_reason` (`registration_unpaid` | `renewal_overdue` | null).
* `ClubPolicy`: new `act(User, Club)` = `manageMembers && isInGoodStanding`; use it for `addMembers`, member update/remove/import (`ClubMemberController`), membership approve/reject when the actor is a club (`ApprovalController`), and future event registration (M10).
* ⚠ *Default:* an overdue club **can** still view everything, pay fees, download certificates and edit its own profile (`update`) — so it can fix its standing.
* Tests in `ClubTest` / `ApprovalTest`: overdue club gets 403 on add/edit/remove/import/approve; can still `GET` and initialise a renewal payment.

**Frontend tasks**

* `club-dashboard.component.ts`: `readOnly = computed(() => !club()?.in_good_standing)`; banner at the top — "Your club's annual registration is overdue. Renew to manage members and approvals." with the existing **Pay now** (`payFee('club_renewal')`) action.
* Disable (not hide) Add Member, Import, Edit, Remove, and club approval actions while `readOnly()`; tooltip explains why.
* Club approvals route (`/club/approvals`) shows the same banner and disabled actions.

**DoD:** an overdue club sees all its data but every write action is disabled in the UI and rejected (403) by the API, except paying and editing its profile.

## CR-9 — Registration Fees (New ₦60,000 / Old ₦50,000)

**Confirmed with client:** an **old club** is any club that already exists in the database (e.g. loaded by `AbcinRosterSeeder` from the current ABCIN roster, or created by an admin) before it starts paying on the platform. A **new club** is one that registers itself through the platform.

| Club | First payment | Every following year |
|---|---|---|
| New club (self-registered) | ₦60,000 registration (once) | ₦50,000 annual renewal |
| Old club (already in the DB) | ₦50,000 annual renewal — never charged the ₦60,000 | ₦50,000 annual renewal |

**Existing code:** `config/payments.php` — `club_registration_kobo` 6,000,000 (₦60,000), `club_renewal_kobo` 5,000,000 (₦50,000); `PaymentType::ClubRegistration` (slot `once`) and `ClubRenewal` (slot per year). `PaymentService::hasPaidRegistration()` only checks for a completed `club_registration` payment, so today an old club is shown "Pay now ₦60,000" and cannot add members until it pays it — **this is the bug to fix.**

**Backend tasks**

* Migration: `clubs.is_existing` (bool, default `false`). Backfill `true` for every club present when the migration runs; `AbcinRosterSeeder` and any admin "create club" path set it `true`; self-registration (`ClubService::createForUser`) leaves it `false`.
* `PaymentService::hasPaidRegistration()` → `return $club->is_existing || <completed club_registration payment exists>;`
* `PaymentService::initializePaystack()` / bank-transfer create: reject `club_registration` for an existing club (422 "Existing clubs pay the annual renewal only").
* `renewalDueDate()`: for an existing club with no renewal yet, the renewal is due immediately (anchor = migration/seed date) so the dashboard asks for ₦50,000 straight away; this also feeds CR-8's good-standing check.
* `ClubResource`: expose `is_existing` so the UI picks the right fee tile.
* Tests in `PaymentTest`: existing club → registration counts as paid, registration payment rejected, renewal ₦50,000 allowed; new club → ₦60,000 first, then ₦50,000 next year.

**Frontend tasks**

* `club/club-dashboard.component.ts` fee tile: existing club never sees the registration tile — only "Annual renewal — ₦50,000"; new club sees "New club registration — ₦60,000" until paid, then the renewal tile.
* Clubs Management (admin): "Existing club" badge and a filter; Super Admin can toggle `is_existing` for a club created by mistake through self-registration (audit-logged once M11 lands).

**Definition of Done**

* A club loaded from the roster is never charged ₦60,000, can manage members once its ₦50,000 renewal is paid, and its renewal comes round yearly.
* A self-registered club pays ₦60,000 once, then ₦50,000 yearly.

**Later (M11):** both amounts move from `config/payments.php` into the `settings` table so the Super Admin can change them.

## CR-10 — Quarterly Member Dues

**Existing code:** `App\Enums\DuesCadence` (`monthly`, `yearly`); `clubs.dues_cadence`; `PaymentService::slotKeyFor()` uses `Y-m` (monthly) or `Y` (yearly); web `DuesCadence` type duplicated in `api/models/club.model.ts` and `api/models/payment.model.ts`.

**Backend tasks**

* `DuesCadence::Quarterly = 'quarterly'`; no migration needed if `dues_cadence` is a string column (confirm; otherwise widen the enum column).
* `slotKeyFor()` → `match ($club->dues_cadence)`: monthly `Y-m`, quarterly `Y-\QN` (e.g. `2026-Q4`, via `now()->quarter`), yearly `Y`.
* Anything that shows "dues due for period X" (player dashboard, ledger details) uses a new `DuesCadence::periodLabel()` helper.
* Tests in `PaymentTest`: quarterly slot key, double-payment blocked within a quarter, allowed next quarter.

**Frontend tasks**

* Add `'quarterly'` to `DuesCadence` — and remove the duplicate so `payment.model.ts` imports it from `club.model.ts`.
* Club edit modal cadence select: Monthly / Quarterly / Yearly; player "Pay dues" page shows "Q4 2026" for quarterly.

**DoD:** a club can set quarterly dues; a player pays once per quarter and a second payment in the same quarter is rejected.

# Phase C — New Public Content

## CR-11 — Public List of Clubs

**Build plan:** M3 lists clubs for Super Admin/Secretary only. This CR adds a public read-only view; the admin list is unchanged.

**Existing code:** `routes/api/clubs.php` — everything under `auth:sanctum`; `ClubService::list()`; `ClubResource` (includes private fields). Web: `public/public.routes.ts`, `public-layout.component.ts` (nav/footer), `api/endpoints/club.endpoint.ts`.

**Backend tasks**

* New `routes/api/public.php` (or a public group in `clubs.php`): `GET /public/clubs` (search, state, paginated) and `GET /public/clubs/{club_id}` — **active clubs only**.
* `PublicClubResource`: club_id, name, state, logo URL, chairman name, registration date, member count, `in_good_standing`, officials/excos (CR-12). No CAC document, phone numbers, ID documents, emails or payment data.
* Public logo URL: serve logos from the public disk (or a signed URL) — today media goes through authenticated `media/{slot}/base64`.
* Tests: suspended/pending clubs hidden; no private fields in the payload; works without a token.

**Frontend tasks**

* `public/clubs/clubs-page.component.ts` — searchable grid of club cards (logo, name, state, Club ID, "Up to date" badge) at `/clubs`; `public/clubs/club-details.component.ts` at `/clubs/:clubId` (club info, excos, members count).
* `PublicClubEndpoint` (or `publicList`/`publicGet` on `ClubEndpoint`) + `PublicClubResource` model.
* Add "Clubs" to the public nav and footer Quick Links.

**DoD:** a logged-out visitor can browse and search active clubs and open a club page; no private club data is exposed.

## CR-12 — Club Excos

**Build plan:** M3 — `club_officials` (Chairman required, others optional).

**Existing code:** `ClubOfficial` (name, role, phone, address, id_document_path); `OfficialRole` = chairman, secretary, treasurer, coach, other; `RegisterRequest.officials` (array, max 10).

**Backend tasks**

* Extend `OfficialRole`: add `vice_chairman`, `assistant_secretary`, `financial_secretary`, `pro`, `welfare_officer`, `technical_director`, `ex_officio` (confirm list with client); keep `other` with a free-text `title`.
* Migration on `club_officials`: `title` (nullable), `photo_path` (nullable), `sort_order` (int), `show_publicly` (bool, default true).
* Endpoints (club-scoped, `ClubPolicy::update`): `GET/POST /clubs/{club}/officials`, `PATCH/DELETE /clubs/{club}/officials/{official}`.

**Frontend tasks**

* Club dashboard: "Club Excos" card with add/edit/remove modal (name, role, photo, phone — phone stays private).
* Public club page (CR-11): Excos grid (photo, name, role).

**DoD:** a club manages its exco list from the dashboard and the public club page reflects it.

## CR-13 — ABCIN Leadership: Excos, Previous Chairmen, Board of Trustees

**Build plan:** not covered. Modelled on M8 (Content Manager-owned content).

**Backend tasks**

* `leaders` table: name, `group` (`exco` | `past_chairman` | `bot`), position/title, photo_path, bio, `term_start`, `term_end` (nullable), sort_order, is_published.
* Public: `GET /leaders?group=` (published only). Content Manager: `GET/POST /admin/leaders`, `PATCH/DELETE /admin/leaders/{id}`, `PATCH /admin/leaders/reorder`. `LeaderPolicy` like `NewsArticlePolicy`.
* Seed with placeholder rows until the client supplies names and photos.

**Frontend tasks**

* Public `public/leadership/leadership-page.component.ts` at `/leadership` (or `/about/leadership`): three sections — Executive Council, Past Chairmen (timeline by term), Board of Trustees.
* Content Manager portal: new "Leadership" child route in `content-manager.routes.ts` + shell nav item; table + modal editor with photo upload.
* Footer/nav link "Leadership".

**DoD:** the Content Manager can add, reorder and publish leaders; the public page shows the three groups, with past chairmen ordered by term.

## CR-14 — Affiliations: BFN, BWF, Badminton Confederation of Africa

**Existing code:** "BWF" / "BFN" appear only as placeholder poster marks in `public/landing/featured-tournaments.component.ts`.

⚠ *Default assumption:* an "Our Affiliations" strip on the landing page and in the footer with the three bodies' logos linking to their sites — Badminton Federation of Nigeria (BFN), Badminton World Federation (BWF, bwfbadminton.com), Badminton Confederation of Africa (BCA). Static content in `public-layout.component.ts` + a `landing/affiliations.component.ts`; logos in `public/images/affiliations/` (client to supply or approve).

**DoD:** the three affiliations appear on the landing page and footer, each linking out in a new tab.

# Rollout & Testing

* **Order:** Phase A → B → C. A and C are mostly independent and can run in parallel between frontend and backend; B touches payments and must land with tests before any club is charged.
* **Per CR:** migrations/seeders, Pest/PHPUnit feature tests in the existing `tests/Feature/*Test.php`, Postman collection updated in `abcin-api/docs/postman`, Playwright coverage in `abcin-web/e2e` for the registration form rules (CR-1–CR-6), the read-only dashboard (CR-8) and the public clubs/leadership pages (CR-11, CR-13).
* **Docs:** add a "Client Change Requests" section to the *Technical Build Plan* pointing to this document, and update M3/M7 text where these CRs change the original scope (public clubs list, quarterly dues, enforcement of renewal).

# Open Questions for the Client

1. **CR-14** — What should BFN, BWF and the African body be on the site: affiliation logos/links, or something else? Confirm the African body is the Badminton Confederation of Africa.
2. ~~**CR-9** — meaning of "old club"~~ — *answered: any club already in the database pays ₦50,000 yearly and never the ₦60,000.*
3. **CR-1** — Should the club logo be mandatory at registration?
4. **CR-7** — The note "NIN SHOULD…" was cut off. What is the NIN rule (chairman required? player optional? verified with NIMC?)
5. **CR-8** — Can an overdue club still pay and edit its own profile? (Assumed yes.) Is there a grace period after the renewal date?
6. **CR-12 / CR-13** — Exact list of club exco positions; names, terms and photos for ABCIN past chairmen and BOT.
