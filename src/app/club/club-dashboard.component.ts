import {Component, ElementRef, HostListener, OnInit, inject, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {ClubMemberResource, ClubResource, MemberCategory} from '../api/models/club.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';

@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS],
  template: `
    <section class="dash">
      <header class="hero">
        <div class="hero__id">
          <span class="hero__crest" aria-hidden="true">{{ initials }}</span>
          <div class="hero__copy">
            <p class="eyebrow">Club portal</p>
            <h1>{{ club()?.name ?? 'Club Dashboard' }}</h1>
            @if (club(); as club) {
              <div class="hero__meta">
                <span class="tag">{{ club.clubId }}</span>
                <span class="pill" [attr.data-status]="club.status">{{ club.status }}</span>
                <span class="hero__since">Registered {{ club.registrationDate }}</span>
              </div>
            }
          </div>
        </div>
        @if (club()) {
          <button type="button" class="btn btn--onDark" (click)="openAdd()">
            <span aria-hidden="true">+</span> Add member
          </button>
        }
      </header>

      <div class="stats">
        <article class="stat">
          <strong>{{ members().length }}</strong>
          <span>Total players</span>
          <em>Across all categories</em>
        </article>
        <article class="stat">
          <strong>{{ pendingCount }}</strong>
          <span>Pending approvals</span>
          <em>Awaiting ABCIN sign-off</em>
        </article>
        <article class="stat stat--muted">
          <strong>—</strong>
          <span>Active events</span>
          <em>Wired once M10 lands</em>
        </article>
        <article class="stat stat--muted">
          <strong>—</strong>
          <span>Upcoming tournaments</span>
          <em>Wired once M10 lands</em>
        </article>
      </div>

      <div class="split">
        <section class="card">
          <div class="card__head">
            <h2>Club information</h2>
            <button type="button" class="ghost" disabled title="Arrives with the club update endpoint">
              Edit
            </button>
          </div>
          @if (club(); as club) {
            <dl class="info">
              <div>
                <dt>Chairman</dt>
                <dd>{{ club.chairmanName }}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>{{ club.address }}</dd>
              </div>
              <div>
                <dt>Club ID</dt>
                <dd class="mono">{{ club.clubId }}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd class="cap">{{ club.status }}</dd>
              </div>
            </dl>
          }
        </section>

        <section class="card">
          <div class="card__head">
            <h2>Quick actions</h2>
          </div>
          <div class="actions">
            <a routerLink="/tournaments">
              <span>Register for event</span>
              <em aria-hidden="true">→</em>
            </a>
            <a routerLink="/players">
              <span>Browse players</span>
              <em aria-hidden="true">→</em>
            </a>
            <a routerLink="/calendar">
              <span>Club calendar</span>
              <em aria-hidden="true">→</em>
            </a>
            <a routerLink="/calendar">
              <span>Pay dues</span>
              <em aria-hidden="true">→</em>
            </a>
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card__head">
          <h2>
            Club members
            <span class="count">{{ members().length }}</span>
          </h2>
          <button type="button" class="btn btn--primary btn--sm" (click)="openAdd()">
            Add member
          </button>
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
                    <span class="avatar" aria-hidden="true">{{ member.initials }}</span>
                    <span class="who">{{ member.name }}</span>
                  </td>
                  <td class="mono">{{ member.playerId }}</td>
                  <td class="cap">{{ member.category }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td class="right">
                    <button type="button" class="ghost" (click)="openEdit(member)">Edit</button>
                    <button type="button" class="ghost ghost--danger" (click)="removeMember(member)">
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">
                    No members yet — add the first player to get started.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>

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
            <label>
              <span>Full name</span>
              <input #nameInput type="text" formControlName="name" placeholder="e.g. Ada Obi" />
              @if (memberForm.controls.name.touched && memberForm.controls.name.invalid) {
                <em class="err">A player name is required.</em>
              }
            </label>

            <label>
              <span>Category</span>
              <select formControlName="category">
                <option value="active">Active</option>
                <option value="veteran">Veteran</option>
                <option value="junior">Junior</option>
              </select>
            </label>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeDialog()">Cancel</button>
              <button type="submit" class="btn btn--primary">
                {{ editingId() ? 'Save changes' : 'Add member' }}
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
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly club = signal<ClubResource | null>(null);
  protected readonly members = signal<ClubMemberResource[]>([]);
  protected readonly dialogOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);

  protected readonly memberForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
  });

  protected get initials(): string {
    const name = this.club()?.name ?? 'ABCIN';

    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected get pendingCount(): number {
    return this.members().filter((member) => member.status === 'pending').length;
  }

  ngOnInit(): void {
    this.clubEndpoint.list().subscribe(({data}) => {
      const club = data[0] ?? null;
      this.club.set(club);

      if (club) {
        this.clubEndpoint.members(club.id).subscribe(({data: members}) => this.members.set(members));
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.memberForm.reset({name: '', category: 'active'});
  }

  protected openAdd(): void {
    this.editingId.set(null);
    this.memberForm.reset({name: '', category: 'active'});
    this.dialogOpen.set(true);
    this.focusName();
  }

  protected openEdit(member: ClubMemberResource): void {
    this.editingId.set(member.id);
    this.memberForm.setValue({name: member.name, category: member.category});
    this.dialogOpen.set(true);
    this.focusName();
  }

  private focusName(): void {
    setTimeout(() => this.nameInput()?.nativeElement.focus());
  }

  protected save(): void {
    const club = this.club();
    if (this.memberForm.invalid || !club) {
      this.memberForm.markAllAsTouched();

      return;
    }

    const {name, category} = this.memberForm.getRawValue();
    const dto = {name: name.trim(), category};
    const editingId = this.editingId();

    if (editingId) {
      this.clubEndpoint.updateMember(club.id, editingId, dto).subscribe(({data}) => {
        if (data) {
          this.members.update((members) =>
            members.map((member) => (member.id === data.id ? data : member)),
          );
        }
        this.closeDialog();
      });

      return;
    }

    this.clubEndpoint.addMember(club.id, dto).subscribe(({data}) => {
      this.members.update((members) => [...members, data]);
      this.closeDialog();
    });
  }

  protected removeMember(member: ClubMemberResource): void {
    const club = this.club();
    if (!club) {
      return;
    }

    this.clubEndpoint.removeMember(club.id, member.id).subscribe(() => {
      this.members.update((members) => members.filter((item) => item.id !== member.id));
    });
  }
}
