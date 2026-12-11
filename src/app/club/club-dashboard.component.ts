import {Component, DestroyRef, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {PaymentEndpoint} from '../api/endpoints/payment.endpoint';
import {TransferWindowEndpoint} from '../api/endpoints/transfer-window.endpoint';
import {
  ADDABLE_OFFICIAL_ROLES,
  ClubMemberResource,
  ClubOfficialResource,
  ClubResource,
  ClubStats,
  DuesCadence,
  Gender,
  MemberCategory,
  MembershipType,
  OfficialRole,
  SaveClubMemberDto,
  SaveOfficialDto,
} from '../api/models/club.model';
import {TransferWindowResource} from '../api/models/transfer-window.model';
import {DATE_LONG} from '../shared/date-formats';
import {downloadCsv} from '../shared/download-csv';
import {FORM_IMPORTS, FORMAT_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';
import {nigerianPhone, normalizeNigerianPhone} from '../shared/validators/nigerian-phone.validator';
import {imageUploadError} from '../shared/validators/image-upload';
import {NotificationsBellComponent} from '../shared/notifications-bell/notifications-bell.component';
import {NotificationActions} from '../store/notification/notification.actions';
import {AuthActions} from '../store/auth/auth.actions';
import {selectUser} from '../store/auth/auth.reducer';

/** Mirrors App\Http\Requests\Concerns\UploadRules on the API. */
const LOGO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Mirrors UploadRules::DOCUMENT_MAX_KB on the API (official ID documents). */
const OFFICIAL_ID_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Club dashboard. The club is resolved from the logged-in account
 * (POST /auth/login does not embed it, GET /auth/me does), then the details,
 * stat tiles and roster all come from the club endpoints.
 */
@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS, ...FORMAT_IMPORTS, NotificationsBellComponent],
  template: `
    <div class="floating-shell">
      <aside class="floating-shell__sidebar">
        <a class="floating-shell__brand" routerLink="/" aria-label="ABCIN home">
          <img src="images/abcin-logo.png" alt="" width="32" height="32" />
          <span>
            <strong>ABCIN</strong>
            <em>Club portal</em>
          </span>
        </a>

        <nav class="floating-shell__nav" aria-label="Dashboard sections">
          <a class="floating-shell__link" href="#overview" (click)="scrollToSection($event, 'overview')">Overview</a>
          <a class="floating-shell__link" routerLink="/club/members" routerLinkActive="is-active">Members</a>
          <a class="floating-shell__link" routerLink="/club/officials" routerLinkActive="is-active"
            >Club Excos</a
          >
          <a class="floating-shell__link" routerLink="/club/payments" routerLinkActive="is-active">Payments</a>
          <a class="floating-shell__link" routerLink="/club/reports" routerLinkActive="is-active">Reports</a>
        </nav>

        <div class="floating-shell__account">
          <app-notifications-bell />
          <span class="floating-shell__who">{{ club()?.name ?? 'Your club' }}</span>
          <button type="button" class="floating-shell__signout" (click)="logout()">Log out</button>
        </div>
      </aside>

      <section class="dash floating-shell__content" id="overview">
      @if (loadError()) {
        <section class="card card--error" role="alert">
          <h2>This dashboard could not load</h2>
          <p>{{ loadError() }}</p>
        </section>
      }

      @if (openTransferWindow(); as window) {
        <section class="card card--notice" role="status">
          <p>
            A club transfer window is open — <strong>{{ window.name }}</strong>, closing
            {{ window.closes_at | date: DATE_LONG }}. Players may change clubs until then.
          </p>
        </section>
      }

      @if (readOnly()) {
        <section class="card card--error" role="alert">
          <p>
            @if (club()?.standing_reason === 'registration_unpaid') {
              Your club's annual registration fee hasn't been paid yet — pay it to add members and manage your roster.
            } @else {
              Your club's annual renewal is overdue — pay it to regain full access. Until then you can view
              your data but not edit it.
            }
            <button
              type="button"
              class="stat__action"
              [disabled]="feeBusy()"
              (click)="payFee(club()?.standing_reason === 'registration_unpaid' ? 'club_registration' : 'club_renewal')"
            >
              Pay now
            </button>
          </p>
        </section>
      }

      <section class="club">
        <header class="hero">
          <div class="hero__identity">
            @if (club()?.logo_url) {
              <img class="hero__logo" [src]="club()!.logo_url" alt="" />
            } @else {
              <span class="hero__logo hero__logo--empty" aria-hidden="true">{{ initialsOf(club()?.name ?? 'Club') }}</span>
            }

            <div class="hero__copy">
              <p class="eyebrow">Dashboard</p>
              <h1>{{ club()?.name ?? 'Club Dashboard' }}</h1>
              @if (club(); as club) {
                <div class="hero__meta">
                  <span class="tag">{{ club.club_code }}</span>
                  <span class="pill" [attr.data-status]="club.status">{{ club.status }}</span>
                </div>
              }
            </div>
          </div>

          <div class="hero__actions">
            <button
              type="button"
              class="btn btn--onDark"
              [disabled]="!club() || readOnly()"
              [title]="readOnly() ? 'Pay your outstanding fee to edit your club' : ''"
              (click)="openClubEdit()"
            >
              Edit details
            </button>
            <button
              type="button"
              class="btn btn--primary"
              [disabled]="!canAddMembers()"
              [title]="canAddMembers() ? '' : 'Pay your outstanding fee to add members'"
              (click)="openAdd()"
            >
              Add member
            </button>
          </div>
        </header>

        @if (club(); as club) {
          <dl class="info">
            <div>
              <dt>Chairman</dt>
              <dd>{{ club.chairman_name ?? '—' }}</dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>{{ club.address }}</dd>
            </div>
            <div>
              <dt>Dues</dt>
              <dd>
                @if (club.dues_amount_kobo) {
                  {{ club.dues_amount_kobo / 100 | currency: 'NGN' : '₦' : '1.0-0' }}
                  <span class="cap">/ {{ club.dues_cadence }}</span>
                } @else {
                  Off
                }
              </dd>
            </div>
            <div>
              <dt>Registered</dt>
              <dd>{{ club.registration_date ? (club.registration_date | date: DATE_LONG) : '—' }}</dd>
            </div>
          </dl>
        }
      </section>

      <div class="stats">
        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <circle cx="7.5" cy="6.5" r="2.75" stroke="currentColor" stroke-width="1.4" />
              <path d="M2.75 16c0-2.4 2.13-4 4.75-4s4.75 1.6 4.75 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
              <path d="M13.5 4.4a2.6 2.6 0 0 1 0 4.95M15 15.6c0-1.9-.8-3.2-2-3.95" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Total players</span>
          <strong>{{ stats()?.total_players ?? '—' }}</strong>
          <a class="stat__link" routerLink="/club/members">View all</a>
        </article>

        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <path d="M5.5 2.75h9v7.5a4.5 4.5 0 0 1-9 0v-7.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              <path d="M10 14.75v2.5m-2.75 0h5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Pending approvals</span>
          <strong>{{ stats()?.pending_approvals ?? '—' }}</strong>
          <a class="stat__link" routerLink="/club/approvals">Review</a>
        </article>

        <article class="stat stat--muted">
          <span class="stat__icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none">
              <rect x="2.75" y="4.25" width="14.5" height="13" rx="2" stroke="currentColor" stroke-width="1.4" />
              <path d="M2.75 8.25h14.5M6.5 2.75v3M13.5 2.75v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </span>
          <span class="stat__label">Tournament calendar</span>
          <strong>—</strong>
          <a class="stat__link" routerLink="/calendar">Active &amp; upcoming</a>
        </article>

        <article class="stat">
          <span class="stat__icon" aria-hidden="true">
            @if (club()?.registration_fee_paid) {
              <svg viewBox="0 0 20 20" fill="none"><path d="M5 10.5l3 3 7-7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-width="1.4"/></svg>
            } @else {
              <svg viewBox="0 0 20 20" fill="none"><path d="M4.75 2.75h7l3.5 3.5v11h-10.5v-14.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /><path d="M11.5 2.75v3.5h3.5M7.25 11h5.5M7.25 13.75h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
            }
          </span>
          @if (!club()?.registration_fee_paid) {
            <span class="stat__label">Annual Registration Fee</span>
            <strong>{{ registrationFeeKobo / 100 | currency: 'NGN' : '₦' : '1.0-0' }}</strong>
            <button type="button" class="stat__action" [disabled]="feeBusy()" (click)="payFee('club_registration')">Pay now</button>
          } @else if (isRenewalDue()) {
            <span class="stat__label">Annual renewal</span>
            <strong>{{ renewalFeeKobo / 100 | currency: 'NGN' : '₦' : '1.0-0' }}</strong>
            <button type="button" class="stat__action" [disabled]="feeBusy()" (click)="payFee('club_renewal')">Pay now</button>
          } @else {
            <span class="stat__label">Certificate</span>
            <strong>Up to date</strong>
            @if (club()?.certificate_payment_id) {
              <button type="button" class="stat__action" [disabled]="certificateLoading()" (click)="openCertificate()">
                {{ certificateLoading() ? 'Opening…' : 'View / download' }}
              </button>
            }
          }
        </article>
      </div>

      @if (feeError()) {
        <section class="card card--error" role="alert">
          <p>{{ feeError() }}</p>
        </section>
      }

      <section class="card" id="members">
        <div class="card__head">
          <h2>
            Club members
            <span class="count">{{ members().length }}</span>
          </h2>
          <div class="card__head-actions">
            <a class="btn btn--sm" routerLink="/club/members">Manage members</a>
            <button type="button" class="link-btn" (click)="downloadSampleRoster()">Download sample</button>
            <label
              class="btn btn--sm"
              [class.is-disabled]="!canAddMembers() || importing()"
              [title]="canAddMembers() ? 'Upload a CSV or Excel roster' : 'Pay your outstanding fee to add members'"
            >
              {{ importing() ? 'Importing…' : 'Import roster' }}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                hidden
                [disabled]="!canAddMembers() || importing()"
                (change)="importRoster($event)"
              />
            </label>
            <button
              type="button"
              class="btn btn--primary btn--sm"
              [disabled]="!canAddMembers()"
              [title]="canAddMembers() ? '' : 'Pay your outstanding fee to add members'"
              (click)="openAdd()"
            >
              Add member
            </button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="members">
            <thead>
              <tr>
                <th>Player</th>
                <th>Player ID</th>
                <th>Category</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (member of members(); track member.id) {
                <tr>
                  <td>
                    <button type="button" class="member" (click)="openMember(member)">
                      @if (member.player.photo_url) {
                        <img class="avatar" [src]="member.player.photo_url" alt="" />
                      } @else {
                        <span class="avatar" aria-hidden="true">{{ initialsOf(member.player.name) }}</span>
                      }
                      <span class="who">{{ member.player.name }}</span>
                    </button>
                  </td>
                  <td class="mono">{{ member.player.player_code ?? '—' }}</td>
                  <td class="cap">{{ member.player.category ?? '—' }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td class="right">
                    <button type="button" class="ghost" (click)="openMember(member)">View</button>
                    <button type="button" class="ghost" [disabled]="readOnly()" (click)="openEdit(member)">Edit</button>
                    <button
                      type="button"
                      class="ghost ghost--danger"
                      [disabled]="readOnly()"
                      (click)="removeMember(member)"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">
                    @if (loading()) {
                      Loading members…
                    } @else if (!canAddMembers()) {
                      Pay your outstanding fee to start adding members.
                    } @else {
                      No members yet — add the first player to get started.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="card" id="excos">
        <div class="card__head">
          <h2>
            Club Excos
            <span class="count">{{ officials().length }}</span>
          </h2>
          <div class="card__head-actions">
            <a class="btn btn--sm" routerLink="/club/officials">Manage officials</a>
            <button type="button" class="btn btn--primary btn--sm" [disabled]="readOnly()" (click)="openAddOfficial()">
              Add exco
            </button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="members">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Title</th>
                <th>Public</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (official of officials(); track official.id) {
                <tr>
                  <td>
                    @if (official.photo_url) {
                      <img class="avatar" [src]="official.photo_url" alt="" />
                    } @else {
                      <span class="avatar" aria-hidden="true">{{ initialsOf(official.name) }}</span>
                    }
                    <span class="who">{{ official.name }}</span>
                  </td>
                  <td class="cap">{{ officialRoleLabel(official.role) }}</td>
                  <td>{{ official.title ?? '—' }}</td>
                  <td>{{ official.show_publicly ? 'Yes' : 'No' }}</td>
                  <td class="right">
                    @if (official.has_id_document) {
                      <button type="button" class="ghost" (click)="downloadOfficialId(official)">ID</button>
                    }
                    <button type="button" class="ghost" [disabled]="readOnly()" (click)="openEditOfficial(official)">
                      Edit
                    </button>
                    <button
                      type="button"
                      class="ghost ghost--danger"
                      [disabled]="readOnly()"
                      (click)="removeOfficial(official)"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">
                    @if (officialsLoading()) {
                      Loading excos…
                    } @else {
                      No excos yet — add your vice chairman, secretary or other officials.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
      </section>
    </div>

    @if (selectedMember(); as member) {
      <div class="drawer">
        <button
          type="button"
          class="drawer__scrim"
          aria-label="Close profile"
          (click)="closeMember()"
        ></button>

        <aside
          class="drawer__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-profile-title"
        >
          <header class="drawer__head">
            @if (member.player.photo_url) {
              <img class="avatar avatar--lg" [src]="member.player.photo_url" alt="" />
            } @else {
              <span class="avatar avatar--lg" aria-hidden="true">
                {{ initialsOf(member.player.name) }}
              </span>
            }

            <div class="drawer__id">
              <h2 id="member-profile-title">{{ member.player.name }}</h2>
              <p class="drawer__sub">
                <span class="pill" [attr.data-type]="member.type">{{ member.type }}</span>
                <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
              </p>
            </div>

            <button type="button" class="modal__close" aria-label="Close" (click)="closeMember()">
              ×
            </button>
          </header>

          <dl class="profile">
            <div>
              <dt>Player ID</dt>
              <dd class="mono">{{ member.player.player_code ?? '—' }}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd class="cap">{{ member.player.category ?? '—' }}</dd>
            </div>
            <div>
              <dt>Gender</dt>
              <dd class="cap">{{ member.player.gender ?? '—' }}</dd>
            </div>
            <div>
              <dt>Date of birth</dt>
              <dd>{{ formatDate(member.player.date_of_birth) }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ member.player.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{{ member.player.phone ?? '—' }}</dd>
            </div>
            <div>
              <dt>Joined</dt>
              <dd>{{ formatDate(member.joined_at) }}</dd>
            </div>
            <div>
              <dt>Approved</dt>
              <dd>{{ formatDate(member.approved_at) }}</dd>
            </div>
          </dl>

          <div class="drawer__actions">
            <button type="button" class="btn" [disabled]="readOnly()" (click)="openEdit(member)">Edit member</button>
            <button type="button" class="btn btn--danger" [disabled]="readOnly()" (click)="removeMember(member)">
              Remove
            </button>
          </div>
        </aside>
      </div>
    }

    @if (dialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="member-dialog-title">
          <div class="modal__head">
            <h2 id="member-dialog-title">
              {{ editingId() ? 'Edit member' : 'Add member' }}
            </h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="memberForm" (ngSubmit)="save()">
            <div class="member-photo">
              <label class="avatar-upload">
                <span class="avatar-upload__label">Passport photo (optional)</span>
                <span class="avatar-upload__circle">
                  @if (memberPhotoPreviewUrl()) {
                    <img class="avatar-upload__img" [src]="memberPhotoPreviewUrl()" alt="Passport photo preview" />
                  } @else {
                    <span class="avatar-upload__placeholder" aria-hidden="true">
                      {{ initialsOf(memberForm.controls.name.value || 'New member') }}
                    </span>
                  }
                  <span class="avatar-upload__edit" aria-hidden="true">
                    <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4" /></svg>
                  </span>
                  <input
                    class="avatar-upload__input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="Upload a passport photo"
                    (change)="selectMemberPhoto($event)"
                  />
                </span>
              </label>

              <div class="member-photo__copy">
                <strong>{{ memberPhotoFile()?.name || (memberPhotoPreviewUrl() ? 'Current passport photo' : 'No photo on file') }}</strong>
                <small>JPG, PNG or WebP up to 2MB. Shown on the roster and squad sheets.</small>
                @if (memberPhotoFile()) {
                  <button type="button" class="ghost" (click)="clearMemberPhoto()">Undo new photo</button>
                }
                @if (memberPhotoError()) {
                  <em class="err" role="alert">{{ memberPhotoError() }}</em>
                }
              </div>
            </div>

            <label>
              <span>Full name</span>
              <input #nameInput type="text" formControlName="name" placeholder="e.g. Ada Obi" />
              @if (memberForm.controls.name.touched && memberForm.controls.name.invalid) {
                <em class="err">A player name is required.</em>
              }
            </label>

            <div class="field-row">
              <label>
                <span>Email</span>
                <input type="email" formControlName="email" placeholder="e.g. ada.obi@example.com" />
                @if (memberForm.controls.email.touched && memberForm.controls.email.invalid) {
                  <em class="err">Enter a valid email address.</em>
                }
              </label>

              <label>
                <span>Phone</span>
                <input type="tel" inputmode="tel" maxlength="14" formControlName="phone" placeholder="0803 000 0000" />
                @if (memberForm.controls.phone.touched && memberForm.controls.phone.hasError('phoneIncomplete')) {
                  <em class="err">That phone number looks incomplete.</em>
                }
                @if (memberForm.controls.phone.touched && memberForm.controls.phone.hasError('phoneTooLong')) {
                  <em class="err">That phone number has too many digits.</em>
                }
              </label>
            </div>
            <small class="hint">
              If this player signs up on their own later with this email, they'll be linked to
              this roster entry instead of starting a duplicate one.
            </small>

            <div class="field-row">
              <label>
                <span>Gender</span>
                <select formControlName="gender">
                  <option value="">Not set</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>

              <label>
                <span>Date of birth</span>
                <input type="date" formControlName="date_of_birth" />
              </label>
            </div>

            <div class="field-row">
              <label>
                <span>Category</span>
                <select formControlName="category">
                  <option value="active">Active</option>
                  <option value="veteran">Veteran</option>
                </select>
              </label>

              <label>
                <span>Membership</span>
                <select formControlName="type">
                  <option value="primary">Primary club</option>
                  <option value="secondary">Secondary club</option>
                </select>
              </label>
            </div>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">
                {{ editingId() ? 'Save changes' : 'Add member' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (clubDialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeClubDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="club-dialog-title">
          <div class="modal__head">
            <h2 id="club-dialog-title">Edit club information</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeClubDialog()">
              ×
            </button>
          </div>

          <form [formGroup]="clubForm" (ngSubmit)="saveClub()">
            <label class="avatar-upload">
              <span class="avatar-upload__label">Club logo</span>
              <span class="avatar-upload__circle">
                @if (logoPreviewUrl() || club()?.logo_url) {
                  <img class="avatar-upload__img" [src]="logoPreviewUrl() ?? club()!.logo_url" alt="Club logo" />
                } @else {
                  <span class="avatar-upload__placeholder" aria-hidden="true">{{ initialsOf(club()?.name ?? 'Club') }}</span>
                }
                <span class="avatar-upload__edit" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                </span>
                <input
                  class="avatar-upload__input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload a new club logo"
                  (change)="selectLogo($event)"
                />
              </span>
              @if (logoError()) {
                <em class="err">{{ logoError() }}</em>
              }
            </label>

            <label>
              <span>Club name</span>
              <input type="text" formControlName="name" />
              @if (clubForm.controls.name.touched && clubForm.controls.name.invalid) {
                <em class="err">A club name is required.</em>
              }
            </label>

            <label>
              <span>Address</span>
              <input type="text" formControlName="address" placeholder="Street, city, state" />
              @if (clubForm.controls.address.touched && clubForm.controls.address.invalid) {
                <em class="err">A club address is required.</em>
              }
            </label>

            <label>
              <span>Chairman</span>
              <input type="text" formControlName="chairman_name" placeholder="e.g. Adeleke Okonkwo" />
            </label>

            <div class="field-row">
              <label>
                <span>Dues (₦)</span>
                <input type="number" min="0" step="1" formControlName="dues_amount" placeholder="Leave blank to turn dues off" />
              </label>

              <label>
                <span>Cadence</span>
                <select formControlName="dues_cadence">
                  <option value="yearly">Yearly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
            </div>
            <small class="hint">What each of your players pays you, and how often. Leave the amount blank or 0 to turn dues off.</small>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeClubDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="saving()">Save changes</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (officialDialogOpen()) {
      <div class="modal">
        <button
          type="button"
          class="modal__scrim"
          aria-label="Close dialog"
          (click)="closeOfficialDialog()"
        ></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="official-dialog-title">
          <div class="modal__head">
            <h2 id="official-dialog-title">{{ editingOfficialId() ? 'Edit exco' : 'Add exco' }}</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeOfficialDialog()">×</button>
          </div>

          <form [formGroup]="officialForm" (ngSubmit)="saveOfficial()">
            <label>
              <span>Full name</span>
              <input type="text" formControlName="name" placeholder="e.g. Chinelo Eze" />
              @if (officialForm.controls.name.touched && officialForm.controls.name.invalid) {
                <em class="err">A name is required.</em>
              }
            </label>

            <label>
              <span>Role</span>
              <select formControlName="role">
                @for (role of officialRoles; track role.value) {
                  <option [value]="role.value">{{ role.label }}</option>
                }
              </select>
            </label>

            <label>
              <span>Title (optional)</span>
              <input type="text" formControlName="title" placeholder="e.g. Zonal Coordinator" />
            </label>

            <div class="field-row">
              <label>
                <span>Phone (optional)</span>
                <input
                  type="tel"
                  inputmode="tel"
                  maxlength="14"
                  formControlName="phone"
                  placeholder="0803 000 0000"
                />
                @if (officialForm.controls.phone.touched && officialForm.controls.phone.hasError('phoneIncomplete')) {
                  <em class="err">That phone number looks incomplete.</em>
                }
                @if (officialForm.controls.phone.touched && officialForm.controls.phone.hasError('phoneTooLong')) {
                  <em class="err">That phone number has too many digits.</em>
                }
              </label>

              <label>
                <span>Address (optional)</span>
                <input type="text" formControlName="address" placeholder="Street, city" />
              </label>
            </div>

            <label class="avatar-upload">
              <span class="avatar-upload__label">Photo (optional)</span>
              <span class="avatar-upload__circle">
                @if (officialPhotoPreviewUrl() || editingOfficialPhotoUrl()) {
                  <img class="avatar-upload__img" [src]="officialPhotoPreviewUrl() ?? editingOfficialPhotoUrl()" alt="Exco photo" />
                } @else {
                  <span class="avatar-upload__placeholder" aria-hidden="true">{{ initialsOf(officialForm.controls.name.value || 'Exco') }}</span>
                }
                <span class="avatar-upload__edit" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none"><path d="M6 6.5V5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 14 5v1.5M3.5 7h13l.6 9a1.5 1.5 0 0 1-1.5 1.6H4.4a1.5 1.5 0 0 1-1.5-1.6l.6-9Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.5" r="2.5" stroke="currentColor" stroke-width="1.4"/></svg>
                </span>
                <input
                  class="avatar-upload__input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload a photo"
                  (change)="selectOfficialPhoto($event)"
                />
              </span>
              @if (officialPhotoError()) {
                <em class="err">{{ officialPhotoError() }}</em>
              }
            </label>

            <label class="upload">
              <span>ID document (optional, PDF or image, max 5 MB)</span>
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                (change)="selectOfficialId($event)"
              />
              @if (officialIdError()) {
                <em class="err">{{ officialIdError() }}</em>
              } @else if (officialIdFile()) {
                <em class="hint">Attached: {{ officialIdFile()?.name }}</em>
              } @else if (hasExistingIdDocument()) {
                <em class="hint">An ID document is on file — pick a file only to replace it.</em>
              }
            </label>

            <label class="checkbox-label">
              <input type="checkbox" formControlName="show_publicly" />
              Show on the public club page
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeOfficialDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary" [disabled]="savingOfficial()">
                {{ editingOfficialId() ? 'Save changes' : 'Add exco' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './club-dashboard.component.scss',
})
export class ClubDashboardComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly transferWindowEndpoint = inject(TransferWindowEndpoint);
  private readonly store = inject(Store);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const url of [this.logoPreviewUrl(), this.officialPhotoPreviewUrl()]) {
        if (url) {
          URL.revokeObjectURL(url);
        }
      }
      this.revokeMemberPhotoPreview();
    });
  }

  // Fixed club->ABCIN fees. Must match config/payments.php on abcin-api;
  // there's no dedicated "fees config" endpoint yet, so these are a stand-in.
  protected readonly DATE_LONG = DATE_LONG;
  protected readonly registrationFeeKobo = 6000000; // ₦60,000
  protected readonly renewalFeeKobo = 5000000; // ₦50,000

  protected readonly feeBusy = signal(false);
  protected readonly feeError = signal('');
  protected readonly certificateLoading = signal(false);

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly stats = signal<ClubStats | null>(null);
  protected readonly members = signal<ClubMemberResource[]>([]);
  protected readonly selectedMember = signal<ClubMemberResource | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly clubDialogOpen = signal(false);
  protected readonly logoFile = signal<File | null>(null);
  protected readonly logoPreviewUrl = signal<string | null>(null);
  protected readonly logoError = signal('');
  // Passport for the member being added/edited — the roster is the only place
  // a club can capture one for a player who registered without it.
  protected readonly memberPhotoFile = signal<File | null>(null);
  protected readonly memberPhotoPreviewUrl = signal<string | null>(null);
  protected readonly memberPhotoError = signal('');
  private memberPhotoObjectUrl: string | null = null;
  private savedMemberPhotoUrl: string | null = null;
  protected readonly importing = signal(false);
  protected readonly openTransferWindow = signal<TransferWindowResource | null>(null);

  // CR-8 — view-only until paid: unpaid registration or a lapsed renewal.
  protected readonly readOnly = computed(() => !(this.club()?.in_good_standing ?? true));

  /**
   * Covers every field UpdateMemberRequest accepts — the club is the only
   * place a player's contact details are captured, so the roster edit is a
   * full profile edit rather than a rename.
   */
  protected readonly memberForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    email: new FormControl('', {nonNullable: true, validators: [Validators.email]}),
    phone: new FormControl('', {nonNullable: true, validators: [nigerianPhone()]}),
    gender: new FormControl<Gender | ''>('', {nonNullable: true}),
    date_of_birth: new FormControl('', {nonNullable: true}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
    type: new FormControl<MembershipType>('primary', {nonNullable: true}),
  });

  protected readonly clubForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    address: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    chairman_name: new FormControl('', {nonNullable: true}),
    // Naira in the UI; converted to kobo on submit. Empty means "off".
    dues_amount: new FormControl<number | null>(null, {validators: [Validators.min(0)]}),
    dues_cadence: new FormControl<DuesCadence>('yearly', {nonNullable: true}),
  });

  // CR-12 — club excos, beyond the chairman captured at registration.
  protected readonly officials = signal<ClubOfficialResource[]>([]);
  protected readonly officialsLoading = signal(true);
  protected readonly officialDialogOpen = signal(false);
  protected readonly editingOfficialId = signal<number | null>(null);
  protected readonly savingOfficial = signal(false);
  protected readonly officialPhotoFile = signal<File | null>(null);
  protected readonly officialPhotoPreviewUrl = signal<string | null>(null);
  protected readonly officialPhotoError = signal('');
  protected readonly officialIdFile = signal<File | null>(null);
  protected readonly officialIdError = signal('');
  protected readonly hasExistingIdDocument = signal(false);
  protected readonly officialRoles = ADDABLE_OFFICIAL_ROLES;

  protected readonly officialForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    role: new FormControl<OfficialRole>('secretary', {nonNullable: true}),
    title: new FormControl('', {nonNullable: true}),
    phone: new FormControl('', {nonNullable: true, validators: [nigerianPhone()]}),
    address: new FormControl('', {nonNullable: true}),
    show_publicly: new FormControl(true, {nonNullable: true}),
  });

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  /**
   * A plain `href="#id"` resolves against `<base href="/">` (index.html),
   * not the current route — clicking one would navigate to `/#id` and
   * reload the whole app instead of scrolling. Intercept and scroll instead.
   */
  protected scrollToSection(event: Event, id: string): void {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  protected initialsOf(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected canAddMembers(): boolean {
    return (this.club()?.registration_fee_paid ?? false) && !this.readOnly();
  }

  protected isRenewalDue(): boolean {
    return this.club()?.standing_reason === 'renewal_overdue';
  }

  ngOnInit(): void {
    this.loading.set(true);

    this.clubId$()
      .pipe(
        switchMap((clubId) =>
          forkJoin({
            club: this.clubEndpoint.details(clubId),
            stats: this.clubEndpoint.stats(clubId),
            members: this.clubEndpoint.members(clubId),
            officials: this.clubEndpoint.officials(clubId),
          }),
        ),
      )
      .subscribe({
        next: ({club, stats, members, officials}) => {
          this.club.set(club);
          this.stats.set(stats);
          this.members.set(members);
          this.officials.set(officials);
          this.loading.set(false);
          this.officialsLoading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.officialsLoading.set(false);
          this.loadError.set(
            err.error?.message ?? 'Check your connection and reload the page.',
          );
        },
      });

    this.transferWindowEndpoint.current().subscribe({
      next: (status) => this.openTransferWindow.set(status.is_open ? status.current : null),
      error: () => this.openTransferWindow.set(null),
    });
  }

  /**
   * The club id comes off the logged-in account; GET /auth/me is the one
   * endpoint that embeds it (login only returns the account itself).
   */
  private clubId$(): Observable<number> {
    return this.store.select(selectUser).pipe(
      take(1),
      switchMap((user) => {
        if (user?.club?.id) {
          return of(user.club.id);
        }

        return this.authEndpoint
          .me()
          .pipe(map(({user: account}) => account.club?.id ?? null));
      }),
      switchMap((clubId) =>
        clubId
          ? of(clubId)
          : throwError(() => ({error: {message: 'No club is linked to this account yet.'}})),
      ),
    );
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.closeDialog();
    this.closeClubDialog();
    this.closeOfficialDialog();
    this.closeMember();
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.resetMemberForm();
    this.resetMemberPhoto(null);
  }

  protected openAdd(): void {
    if (!this.canAddMembers()) {
      return;
    }

    this.selectedMember.set(null);
    this.editingId.set(null);
    this.resetMemberForm();
    this.resetMemberPhoto(null);
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openEdit(member: ClubMemberResource): void {
    this.selectedMember.set(null);
    this.editingId.set(member.id);
    this.memberForm.reset({
      name: member.player.name,
      email: member.player.email ?? '',
      phone: member.player.phone ?? '',
      gender: member.player.gender ?? '',
      date_of_birth: member.player.date_of_birth ?? '',
      category: member.player.category ?? 'active',
      type: member.type,
    });
    this.resetMemberPhoto(member.player.photo_url);
    this.dialogOpen.set(true);
    this.focusName();
  }

  /** Picks (or replaces) the member's passport photo; keeps the old one on file. */
  protected selectMemberPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.memberPhotoError.set(imageUploadError(file, 'passport photo'));
    this.revokeMemberPhotoPreview();

    const accepted = this.memberPhotoError() === '';
    this.memberPhotoFile.set(accepted ? file : null);
    this.memberPhotoObjectUrl = accepted && file ? URL.createObjectURL(file) : null;
    this.memberPhotoPreviewUrl.set(this.memberPhotoObjectUrl ?? this.savedMemberPhotoUrl);

    // Let the same file be picked again after a failed attempt.
    if (!accepted) {
      input.value = '';
    }
  }

  /** Drops a newly picked photo, falling back to the one already on record. */
  protected clearMemberPhoto(): void {
    this.resetMemberPhoto(this.savedMemberPhotoUrl);
  }

  private resetMemberPhoto(existing: string | null): void {
    this.revokeMemberPhotoPreview();
    this.savedMemberPhotoUrl = existing;
    this.memberPhotoFile.set(null);
    this.memberPhotoError.set('');
    this.memberPhotoPreviewUrl.set(existing);
  }

  private revokeMemberPhotoPreview(): void {
    if (this.memberPhotoObjectUrl) {
      URL.revokeObjectURL(this.memberPhotoObjectUrl);
      this.memberPhotoObjectUrl = null;
    }
  }

  protected openMember(member: ClubMemberResource): void {
    this.selectedMember.set(member);
  }

  protected closeMember(): void {
    this.selectedMember.set(null);
  }

  private resetMemberForm(): void {
    this.memberForm.reset({
      name: '',
      email: '',
      phone: '',
      gender: '',
      date_of_birth: '',
      category: 'active',
      type: 'primary',
    });
  }

  private focusName(): void {
    setTimeout(() => this.nameInput()?.nativeElement.focus());
  }

  protected save(): void {
    const club = this.club();
    if (this.memberForm.invalid || !club || this.memberPhotoError()) {
      this.memberForm.markAllAsTouched();

      return;
    }

    const {name, email, phone, gender, date_of_birth, category, type} = this.memberForm.getRawValue();

    // Blank optional fields are sent as null so clearing a phone/email sticks.
    const dto: SaveClubMemberDto = {
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() ? normalizeNigerianPhone(phone.trim()) : null,
      gender: gender || null,
      date_of_birth: date_of_birth || null,
      category,
      type,
      photo: this.memberPhotoFile(),
    };
    const editingId = this.editingId();

    this.saving.set(true);

    const request = editingId
      ? this.clubEndpoint.updateMember(club.id, editingId, dto)
      : this.clubEndpoint.addMember(club.id, dto);

    request.subscribe({
      next: (member) => {
        this.members.update((members) =>
          editingId
            ? members.map((item) => (item.id === member.id ? member : item))
            : [member, ...members],
        );
        this.saving.set(false);
        this.closeDialog();
        this.refreshStats();
        this.notify('success', editingId ? 'Member updated.' : 'Member added.');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That member could not be saved.');
      },
    });
  }

  protected removeMember(member: ClubMemberResource): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.removeMember(club.id, member.id).subscribe({
      next: () => {
        this.members.update((members) => members.filter((item) => item.id !== member.id));
        this.selectedMember.set(null);
        this.refreshStats();
        this.notify('success', 'Member removed.');
      },
      error: (err) => this.notify('error', err.error?.message ?? 'That member could not be removed.'),
    });
  }

  /** A club's own import ignores the sheet's club columns — the sample only needs name/phone/category. */
  protected downloadSampleRoster(): void {
    downloadCsv('roster-sample.csv', ['name', 'phone', 'category'], [
      ['Ada Lovelace', '08011112222', 'active'],
      ['Chidi Okafor', '08033334444', 'veteran'],
    ]);
  }

  protected importRoster(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const club = this.club();
    input.value = '';

    if (!file || !club || !this.canAddMembers()) {
      return;
    }

    this.importing.set(true);

    this.clubEndpoint.importMembers(club.id, file).subscribe({
      next: (report) => {
        this.importing.set(false);
        this.clubEndpoint.members(club.id).subscribe((members) => this.members.set(members));
        this.refreshStats();

        const skipped = report.skipped.length ? `, ${report.skipped.length} skipped` : '';
        this.notify(
          'success',
          `Import complete: ${report.created} added, ${report.matched} matched${skipped}.`,
        );
      },
      error: (err) => {
        this.importing.set(false);
        this.notify('error', err.error?.message ?? 'That file could not be imported.');
      },
    });
  }

  protected openClubEdit(): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.resetLogoPreview();
    this.clubForm.setValue({
      name: club.name,
      address: club.address,
      chairman_name: club.chairman_name ?? '',
      dues_amount: club.dues_amount_kobo ? club.dues_amount_kobo / 100 : null,
      dues_cadence: club.dues_cadence,
    });
    this.clubDialogOpen.set(true);
  }

  protected closeClubDialog(): void {
    this.clubDialogOpen.set(false);
    this.resetLogoPreview();
  }

  private resetLogoPreview(): void {
    const previousUrl = this.logoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    this.logoFile.set(null);
    this.logoPreviewUrl.set(null);
    this.logoError.set('');
  }

  protected selectLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;

    const previousUrl = this.logoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    if (file && !LOGO_MIME_TYPES.includes(file.type)) {
      this.logoError.set('The logo must be a JPG, PNG or WebP image.');
      this.logoFile.set(null);
      this.logoPreviewUrl.set(null);

      return;
    }

    this.logoError.set('');
    this.logoFile.set(file);
    this.logoPreviewUrl.set(file ? URL.createObjectURL(file) : null);
  }

  protected saveClub(): void {
    const club = this.club();
    if (this.clubForm.invalid || !club || this.logoError()) {
      this.clubForm.markAllAsTouched();

      return;
    }

    const {name, address, chairman_name, dues_amount, dues_cadence} = this.clubForm.getRawValue();
    this.saving.set(true);

    this.clubEndpoint
      .update(club.id, {
        name: name.trim(),
        address: address.trim(),
        chairman_name: chairman_name.trim(),
        dues_amount_kobo: Math.round((dues_amount ?? 0) * 100),
        dues_cadence,
        logo: this.logoFile(),
      })
      .subscribe({
        next: (updated) => {
          this.club.set(updated);
          this.saving.set(false);
          this.closeClubDialog();
          this.notify('success', 'Club updated.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notify('error', err.error?.message ?? 'The club could not be updated.');
        },
      });
  }

  protected officialRoleLabel(role: OfficialRole): string {
    return this.officialRoles.find((option) => option.value === role)?.label ?? role;
  }

  protected editingOfficialPhotoUrl(): string | null {
    const id = this.editingOfficialId();
    if (!id) {
      return null;
    }

    return this.officials().find((official) => official.id === id)?.photo_url ?? null;
  }

  protected openAddOfficial(): void {
    if (this.readOnly()) {
      return;
    }

    this.editingOfficialId.set(null);
    this.officialForm.reset({name: '', role: 'secretary', title: '', phone: '', address: '', show_publicly: true});
    this.resetOfficialPhotoPreview();
    this.resetOfficialIdPreview();
    this.hasExistingIdDocument.set(false);
    this.officialDialogOpen.set(true);
  }

  protected openEditOfficial(official: ClubOfficialResource): void {
    if (this.readOnly()) {
      return;
    }

    this.editingOfficialId.set(official.id);
    this.officialForm.reset({
      name: official.name,
      role: official.role,
      title: official.title ?? '',
      phone: official.phone ?? '',
      address: official.address ?? '',
      show_publicly: official.show_publicly,
    });
    this.resetOfficialPhotoPreview();
    this.resetOfficialIdPreview();
    this.hasExistingIdDocument.set(official.has_id_document);
    this.officialDialogOpen.set(true);
  }

  protected closeOfficialDialog(): void {
    this.officialDialogOpen.set(false);
    this.resetOfficialPhotoPreview();
    this.resetOfficialIdPreview();
  }

  private resetOfficialPhotoPreview(): void {
    const previousUrl = this.officialPhotoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    this.officialPhotoFile.set(null);
    this.officialPhotoPreviewUrl.set(null);
    this.officialPhotoError.set('');
  }

  private resetOfficialIdPreview(): void {
    this.officialIdFile.set(null);
    this.officialIdError.set('');
  }

  protected selectOfficialPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;

    const previousUrl = this.officialPhotoPreviewUrl();
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    if (file && !LOGO_MIME_TYPES.includes(file.type)) {
      this.officialPhotoError.set('The photo must be a JPG, PNG or WebP image.');
      this.officialPhotoFile.set(null);
      this.officialPhotoPreviewUrl.set(null);

      return;
    }

    this.officialPhotoError.set('');
    this.officialPhotoFile.set(file);
    this.officialPhotoPreviewUrl.set(file ? URL.createObjectURL(file) : null);
  }

  protected selectOfficialId(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;

    this.officialIdError.set(
      file && file.size > OFFICIAL_ID_MAX_BYTES ? 'The ID document must be 5MB or smaller.' : '',
    );
    this.officialIdFile.set(file);
  }

  protected saveOfficial(): void {
    const club = this.club();
    if (
      this.officialForm.invalid ||
      !club ||
      this.officialPhotoError() ||
      this.officialIdError()
    ) {
      this.officialForm.markAllAsTouched();

      return;
    }

    const {name, role, title, phone, address, show_publicly} = this.officialForm.getRawValue();
    const dto: SaveOfficialDto = {
      name: name.trim(),
      role,
      title: title.trim() || null,
      phone: phone.trim() ? normalizeNigerianPhone(phone.trim()) : null,
      address: address.trim() || null,
      show_publicly,
      photo: this.officialPhotoFile(),
      id_document: this.officialIdFile(),
    };
    const editingId = this.editingOfficialId();

    this.savingOfficial.set(true);

    const request = editingId
      ? this.clubEndpoint.updateOfficial(club.id, editingId, dto)
      : this.clubEndpoint.addOfficial(club.id, dto);

    request.subscribe({
      next: (official) => {
        this.officials.update((officials) =>
          editingId
            ? officials.map((item) => (item.id === official.id ? official : item))
            : [...officials, official],
        );
        this.savingOfficial.set(false);
        this.closeOfficialDialog();
        this.notify('success', editingId ? 'Exco updated.' : 'Exco added.');
      },
      error: (err) => {
        this.savingOfficial.set(false);
        this.notify('error', err.error?.message ?? 'That exco could not be saved.');
      },
    });
  }

  protected removeOfficial(official: ClubOfficialResource): void {
    const club = this.club();
    if (!club || this.readOnly()) {
      return;
    }

    this.clubEndpoint.removeOfficial(club.id, official.id).subscribe({
      next: () => {
        this.officials.update((officials) => officials.filter((item) => item.id !== official.id));
        this.notify('success', 'Exco removed.');
      },
      error: (err) => {
        this.notify('error', err.error?.message ?? 'That exco could not be removed.');
      },
    });
  }

  /** The ID document is private, so it is fetched as a data URL and saved. */
  protected downloadOfficialId(official: ClubOfficialResource): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.officialIdDocument(club.id, official.id).subscribe({
      next: (dataUrl) => {
        let extension = 'jpg';

        if (dataUrl.startsWith('data:application/pdf')) {
          extension = 'pdf';
        } else if (dataUrl.startsWith('data:image/png')) {
          extension = 'png';
        }

        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${official.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-id.${extension}`;
        link.click();
      },
      error: (err) =>
        this.notify('error', err.error?.message ?? 'That ID document could not be opened.'),
    });
  }

  /** Redirects to Paystack's hosted checkout — no dialog, no bank transfer. */
  protected payFee(type: 'club_registration' | 'club_renewal'): void {
    this.feeBusy.set(true);
    this.feeError.set('');

    this.paymentEndpoint
      .initializePaystack(type, `${window.location.origin}/payments/callback`)
      .subscribe({
        next: ({authorization_url}) => {
          window.location.href = authorization_url;
        },
        error: (err) => {
          this.feeBusy.set(false);
          this.feeError.set(err.error?.message ?? 'Could not start the payment. Try again.');
        },
      });
  }

  protected openCertificate(): void {
    const paymentId = this.club()?.certificate_payment_id;
    if (!paymentId) {
      return;
    }

    this.certificateLoading.set(true);

    this.paymentEndpoint.certificate(paymentId).subscribe({
      next: (blob) => {
        this.certificateLoading.set(false);
        window.open(URL.createObjectURL(blob), '_blank');
      },
      error: (err) => {
        this.certificateLoading.set(false);
        this.notify('error', err.error?.message ?? 'Could not open the certificate.');
      },
    });
  }

  /** DOB arrives as YYYY-MM-DD; timestamps arrive as full ISO strings. */
  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);

    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
  }

  /** Totals and pending approvals move with every roster change. */
  private refreshStats(): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.stats(club.id).subscribe((stats) => this.stats.set(stats));
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
