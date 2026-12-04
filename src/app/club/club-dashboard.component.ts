import {Component, inject, OnInit} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {ClubEndpoint} from '../api/endpoints/club.endpoint';
import {ClubMemberResource, ClubResource, MemberCategory} from '../api/models/club.model';
import {FORM_IMPORTS, NAV_IMPORTS} from '../shared/shared-imports';

@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [...NAV_IMPORTS, ...FORM_IMPORTS],
  template: `
    <section class="club-dash">
      <header class="club-dash__head">
        <div>
          <p class="eyebrow">Club portal</p>
          <h1>{{ club?.name ?? 'Club Dashboard' }}</h1>
          @if (club) {
            <p class="club-meta">{{ club.clubId }} · Registered {{ club.registrationDate }}</p>
          }
        </div>
        @if (club) {
          <span class="status" [attr.data-status]="club.status">{{ club.status }}</span>
        }
      </header>

      @if (club) {
        <div class="tiles">
          <div class="tile">
            <strong>{{ members.length }}</strong>
            <span>Total players</span>
          </div>
          <div class="tile">
            <strong>{{ pendingApprovals }}</strong>
            <span>Pending approvals</span>
          </div>
          <div class="tile">
            <strong>—</strong>
            <span>Active events</span>
          </div>
          <div class="tile">
            <strong>—</strong>
            <span>Upcoming tournaments</span>
          </div>
        </div>

        <div class="grid">
          <div class="panel">
            <h2>Club information</h2>
            <dl class="info">
              <dt>Chairman</dt>
              <dd>{{ club.chairmanName }}</dd>
              <dt>Address</dt>
              <dd>{{ club.address }}</dd>
              <dt>Club ID</dt>
              <dd>{{ club.clubId }}</dd>
              <dt>Status</dt>
              <dd class="cap">{{ club.status }}</dd>
            </dl>
          </div>

          <div class="panel">
            <h2>Quick actions</h2>
            <div class="actions">
              <a routerLink="/players">Browse players</a>
              <a routerLink="/tournaments">Register for event</a>
              <a routerLink="/calendar">Club calendar</a>
              <a routerLink="/calendar">Pay dues</a>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel__head">
            <h2>Club members</h2>
            <button type="button" class="btn" (click)="toggleMemberForm()">
              {{ showMemberForm ? 'Cancel' : 'Add member' }}
            </button>
          </div>

          @if (showMemberForm) {
            <form class="member-form" [formGroup]="memberForm" (ngSubmit)="addMember()">
              <label>
                <span>Full name</span>
                <input type="text" formControlName="name" placeholder="e.g. Ada Obi" />
              </label>
              <label>
                <span>Category</span>
                <select formControlName="category">
                  <option value="active">Active</option>
                  <option value="veteran">Veteran</option>
                  <option value="junior">Junior</option>
                </select>
              </label>
              <button type="submit" class="btn btn--primary" [disabled]="memberForm.invalid">
                Save member
              </button>
            </form>
          }

          <table class="members">
            <thead>
              <tr>
                <th>Player</th>
                <th>Player ID</th>
                <th>Category</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (member of members; track member.id) {
                <tr>
                  <td>
                    <span class="avatar" aria-hidden="true">{{ member.initials }}</span>
                    {{ member.name }}
                  </td>
                  <td>{{ member.playerId }}</td>
                  <td class="cap">{{ member.category }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="member.status">{{ member.status }}</span>
                  </td>
                  <td>
                    <button type="button" class="link-btn" (click)="removeMember(member)">
                      Remove
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">No members yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styleUrl: './club-dashboard.component.scss',
})
export class ClubDashboardComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);

  protected club: ClubResource | null = null;
  protected members: ClubMemberResource[] = [];
  protected showMemberForm = false;

  protected readonly memberForm = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    category: new FormControl<MemberCategory>('active', {nonNullable: true}),
  });

  protected get pendingApprovals(): number {
    return this.members.filter((member) => member.status === 'pending').length;
  }

  ngOnInit(): void {
    this.clubEndpoint.list().subscribe(({data}) => {
      this.club = data[0] ?? null;
      if (this.club) {
        this.clubEndpoint
          .members(this.club.id)
          .subscribe((members) => (this.members = members.data));
      }
    });
  }

  protected toggleMemberForm(): void {
    this.showMemberForm = !this.showMemberForm;
    if (!this.showMemberForm) {
      this.memberForm.reset({name: '', category: 'active'});
    }
  }

  protected addMember(): void {
    if (this.memberForm.invalid || !this.club) {
      return;
    }

    const {name, category} = this.memberForm.getRawValue();
    this.clubEndpoint
      .addMember(this.club.id, {name: name.trim(), category})
      .subscribe(({data}) => {
        this.members = [...this.members, data];
        this.showMemberForm = false;
        this.memberForm.reset({name: '', category: 'active'});
      });
  }

  protected removeMember(member: ClubMemberResource): void {
    if (!this.club) {
      return;
    }

    this.clubEndpoint.removeMember(this.club.id, member.id).subscribe(() => {
      this.members = this.members.filter((item) => item.id !== member.id);
    });
  }
}
