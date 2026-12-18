---
title: "ABCIN — Advertisement Module: Implementation Plan"
subtitle: "Paid image adverts managed in the console, shown in four public placements"
---

# ABCIN — Advertisement Module: Implementation Plan

Dec 17, 2026 · Companion to the *ABCIN Client Change Requests* plan

## How to Use This Document

This plan covers a new advertisement module across `abcin-api` and `abcin-web`. It follows the same conventions as the rest of the build: API-first, standalone Angular components, `api/models` + `api/endpoints` pairs, every endpoint returning `{ data, message }`, and the Gallery module as the reference implementation (multipart uploads to the `public` disk, a `manage` policy for Super Admin + Content Manager, a public read endpoint with no auth).

**Assumptions** (marked ⚠) have a default so work can start; confirm before merging.

## Decisions Agreed

| Topic | Decision |
|---|---|
| Who manages adverts | Content Manager **and** Super Admin (same rule as Gallery) |
| Media | Static images only: JPG, PNG, WebP, max 2 MB. No animated GIFs for now |
| Placements | Four: homepage banner, sidebar box, site-wide strip, sponsor logos |
| Scheduling | Automatic start and end dates, plus a manual pause/resume |
| Payments | Paid adverts, but payment is handled outside the system. An internal notes field holds the reference |
| View/click statistics | Later (see *Future Work*) |
| Homepage banner position | Right under the hero, before Featured Tournaments |
| News articles | One sidebar box after the article text |
| Sponsor logos | Landing page only |
| Homepage carousel | Up to 5 adverts at a time |

## Placement Specification

| Key | Placement | Where | Desktop image | Mobile image | Display |
|---|---|---|---|---|---|
| `homepage_banner` | Homepage banner | Landing page, directly under the hero | **1200 × 300** (4:1) | **800 × 400** (2:1), **required** | Carousel, max 5. Auto-advance every 6 s, dots, pause on hover/focus, swipe on touch |
| `sidebar` | Sidebar box | Tournament page `<aside>` under "Before you enter"; news article after the body | **600 × 500** (6:5), shown at 300 × 250 | none (same image) | One advert per page view, weighted-random by priority |
| `footer_strip` | Site-wide strip | Every public page, just above the footer (`public-layout`) | **1456 × 180** (8:1) | **640 × 160** (4:1), **required** | One advert per page view, re-picked on each route change |
| `sponsor_logo` | Sponsor logos | Landing page, an "Our Sponsors" row right after "Our Affiliations" | **400 × 200** (2:1), transparent PNG preferred | none | Static grid up to 6 logos; slow auto-scroll (marquee) beyond 6 |

Images are about 2× their display size so they stay sharp on high-density screens. Mobile images are served below **640px** viewport width through `<picture><source media>`.

**Rules for every placement**

- A small **"Advertisement"** label (sponsor row: **"Sponsors"** heading) so paid content is clearly marked.
- Clicks open the link in a new tab with `rel="sponsored noopener noreferrer"`. The link is optional; without one the image is not clickable.
- No active adverts → the slot renders nothing (no gap, no heading).
- Each slot reserves its space with CSS `aspect-ratio` so the page does not jump while images load.
- `loading="lazy"` everywhere except the homepage banner (it is above the fold).
- `prefers-reduced-motion`: the carousel does not auto-advance and the sponsor row does not scroll.
- Alt text is required for every advert.

**Image validation.** The aspect ratio is checked with a **2% tolerance** and a minimum width (the desktop/mobile sizes above). Laravel's built-in `dimensions:ratio=` rule is too strict for real exports, so we add a custom rule. The browser runs the same check before upload so the admin gets instant feedback.

## Data Model

New table `advertisements`:

| Column | Type | Notes |
|---|---|---|
| `id` | bigint PK | |
| `title` | string(120) | Campaign name, for the admin list |
| `advertiser` | string(120) | Company name |
| `placement` | string | `AdPlacement` enum value, indexed |
| `image_path` | string | Desktop image, `public` disk, `advertisements/{id}/` |
| `mobile_image_path` | string, nullable | Required for `homepage_banner` and `footer_strip` |
| `alt_text` | string(255) | |
| `link_url` | string(2048), nullable | `https://` only |
| `starts_at` | timestamp | Stored in UTC |
| `ends_at` | timestamp | Stored in UTC, must be after `starts_at` |
| `priority` | unsigned tinyint, default 0 | Higher = shown first / picked more often |
| `is_active` | boolean, default true | Manual pause switch |
| `notes` | text, nullable | Internal only (payment reference, contact). Never in the public response |
| `created_by` | FK users, nullable, null on delete | |
| `timestamps` | | |

Index on (`placement`, `is_active`, `starts_at`, `ends_at`) for the public query.

**Status** is computed, not stored: `paused` (not active) → `scheduled` (starts in the future) → `live` → `expired` (ended).

⚠ **Dates are entered in Nigerian time (WAT).** The app timezone is UTC, so the admin form sends dates as Lagos local time. Start = 00:00 WAT on the start date, end = 23:59:59 WAT on the end date, so "ends Dec 31" means the advert is still live all of Dec 31.

## Phase 1 — API (`abcin-api`)

**Files**

- `app/Enums/AdPlacement.php`: the four cases plus `label()`, `desktopSize()`, `mobileSize()`, `requiresMobile()`, `maxLive()` (5 for the banner, otherwise unlimited). This is the single source of truth for the specification table.
- `database/migrations/2026_12_xx_create_advertisements_table.php`
- `app/Models/Advertisement.php`: casts, a `live()` scope (`is_active` and `starts_at <= now <= ends_at`), and a `status` accessor.
- `app/Policies/AdvertisementPolicy.php`: `manage()` for `SuperAdmin` + `ContentManager` (copy of `GalleryImagePolicy`).
- `app/Rules/ImageAspectRatio.php`: ratio + tolerance + minimum width.
- `app/Http/Requests/StoreAdvertisementRequest.php` / `UpdateAdvertisementRequest.php`: reuse `UploadRules::image()`, add `ImageAspectRatio` from the chosen placement, `mobile_image` required when `requiresMobile()`, `ends_at` after `starts_at`, `link_url` `url:https`.
- `app/Services/AdvertisementService.php`: create/update/delete with `FileStorageService` (replacing an image deletes the old file; deleting an advert deletes its folder), pause/resume, and `livePlacements()` for the public endpoint. Write actions go through `AuditTrail::record()`.
- `app/Http/Resources/AdvertisementResource.php` (admin, everything except files' raw paths) and `PublicAdvertisementResource.php` (id, placement, alt, image URLs, link only).
- `app/Http/Controllers/Api/AdvertisementController.php`
- `routes/api/advertisements.php`, required from `routes/api.php`.

**Endpoints**

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/advertisements` | Public | All **live** adverts grouped by placement: `{ homepage_banner: [], sidebar: [], footer_strip: [], sponsor_logo: [] }`. Banner capped at 5 by priority. Cached ~5 min, cache cleared on every admin write |
| GET | `/admin/advertisements/placements` | manage | The specification table (sizes, ratios, mobile required, max live), so the web form never hard-codes it |
| GET | `/admin/advertisements` | manage | Paginated list, filters: `placement`, `status`, `search` (title/advertiser) |
| POST | `/admin/advertisements` | manage | Create (multipart) |
| POST | `/admin/advertisements/{advertisement}` | manage | Update with `_method=PATCH` (multipart, files optional) |
| DELETE | `/admin/advertisements/{advertisement}` | manage | Delete advert and files |
| POST | `/admin/advertisements/{advertisement}/pause` | manage | `is_active = false` |
| POST | `/admin/advertisements/{advertisement}/resume` | manage | `is_active = true` |

**Tests** (`tests/Feature/AdvertisementTest.php`)

- Only Super Admin and Content Manager can use the admin endpoints; other roles get 403, guests 401.
- Wrong aspect ratio → 422 on `image` / `mobile_image`; within 2% → accepted.
- Banner and strip without a mobile image → 422; sidebar and sponsor without one → accepted.
- Public endpoint returns only live adverts: excludes paused, scheduled and expired ones, never exposes `notes`.
- Banner placement returns at most 5, highest priority first.
- Replacing an image removes the old file; deleting an advert removes its folder (`Storage::fake('public')`).

**Done when:** migrations run, all tests pass, Pint is clean, and `api.json` documents the new endpoints.

## Phase 2 — Admin Page (`abcin-web`)

**Files**

- `src/app/api/models/advertisement.model.ts`, `src/app/api/endpoints/advertisement.endpoint.ts` (public and admin calls).
- `src/app/shared/advertisements-management/`: one component used by both portals, like `shared/payments-management`.
- Routes: `/content-manager/advertisements` (`content-manager.routes.ts`) and `/admin/advertisements` (`admin.routes.ts`).
- Navigation: an **Advertisements** item in `content-manager-shell.ts` and `admin/shell` (new `ads` icon).

**Page behaviour**

- **List:** thumbnail, title, advertiser, placement, start → end dates (in words, using the shared date formats), status chip (Scheduled / Live / Paused / Expired). Filters for placement and status, plus search.
- **Create / edit form:**
  1. Pick a placement. The form shows the required sizes from `/admin/advertisements/placements`.
  2. Upload a desktop image, plus a mobile image when the placement requires one. The browser reads each file's dimensions and blocks a wrong ratio before upload, with a message like *"Homepage banner must be 4:1, e.g. 1200 × 300"*.
  3. Live preview of the image inside a mock of its slot (desktop and mobile).
  4. Title, advertiser, alt text, optional link, start and end dates, priority, internal notes.
- **Actions:** pause/resume, edit, delete (with confirmation).
- **Warning:** when more than 5 homepage banners are live in the same period, the page explains that only the top 5 by priority will show.
- API 422 errors are mapped onto the form fields, as the other upload forms do.

**Done when:** both portals can create, edit, pause, resume and delete adverts; validation errors show on the right field; other roles cannot reach the page.

## Phase 3 — Public Placements (`abcin-web`)

**Files** (`src/app/public/ads/`)

- `ad.service.ts`: calls `GET /advertisements` once per session (`shareReplay`) and exposes a signal per placement, plus a weighted-random `pick(placement)` helper.
- `ad-banner-carousel.component.ts` → `landing-page.component.ts`, right after the hero `<section>`.
- `ad-box.component.ts` → the `<aside>` in `tournament-v2-page.component.ts` and after the `<article>` body in `news-details.component.ts`.
- `ad-strip.component.ts` → `public-layout.component.ts`, between `<router-outlet />` and `<footer>`. Re-picks on `NavigationEnd`.
- `sponsor-row.component.ts` → `landing-page.component.ts`, right after the Affiliations section.

All four follow the *Rules for every placement* above. The carousel uses buttons for the dots (keyboard-reachable) and stops auto-advancing when it has focus.

**Done when:** each slot shows live adverts in the right place on desktop and mobile, disappears when there are none, causes no layout shift, and the link opens in a new tab.

## Phase 4 — QA

- Playwright spec: an admin creates a banner advert → it appears on the landing page → the admin pauses it → it disappears.
- Manual pass at 375px, 768px and 1280px widths for every placement.
- Check scheduling: an advert starting tomorrow does not show today; an advert ending today still shows until midnight WAT.

## Branching and Estimate

Branch `feat-advertisements` off `dev` in **both** repos.

| Phase | Effort |
|---|---|
| 1 — API | ~1 day |
| 2 — Admin page | ~1 day |
| 3 — Public placements | ~1 day |
| 4 — QA | ~½ day |

## Future Work (not in this version)

- **View and click statistics** per advert, for reporting to advertisers.
- **Advertiser records** (contact, contract) with adverts linked to them.
- **Recording manual payments** against an advert (amount in kobo, date, reference) instead of the free-text notes field.
- **Animated GIFs** on the homepage banner only, with a size cap.
