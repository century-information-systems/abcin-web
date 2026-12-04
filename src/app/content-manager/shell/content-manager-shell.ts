import {Component, OnInit, inject, signal} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: string;
  route?: string;
  counts?: {published: number; draft: number};
  comingSoon?: boolean;
}

// The Content Manager's own shell: a persistent sidebar (News now;
// Rankings/Results/Tournaments land in M9/M10 — listed as "Coming soon"
// so the full section map reads as a deliberate IA, not a bare stub) and
// a topbar carrying the signed-in user. Every other content-manager/
// route renders inside this via <router-outlet>.
@Component({
  selector: 'app-content-manager-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './content-manager-shell.html',
  styleUrl: './content-manager-shell.scss',
})
export class ContentManagerShell implements OnInit {
  private readonly store = inject(Store);
  private readonly newsEndpoint = inject(NewsEndpoint);

  protected readonly user = this.store.selectSignal(selectUser);
  protected readonly newsCounts = signal({published: 0, draft: 0});

  protected readonly navItems: NavItem[] = [
    {label: 'News', icon: 'news', route: '/content-manager/news'},
    {label: 'Rankings', icon: 'rankings', comingSoon: true},
    {label: 'Results', icon: 'results', comingSoon: true},
    {label: 'Tournaments', icon: 'tournaments', comingSoon: true},
  ];

  ngOnInit(): void {
    this.newsEndpoint.adminList({status: 'published', perPage: 1}).subscribe((page) => {
      this.newsCounts.update((c) => ({...c, published: page.total}));
    });
    this.newsEndpoint.adminList({status: 'draft', perPage: 1}).subscribe((page) => {
      this.newsCounts.update((c) => ({...c, draft: page.total}));
    });
  }

  protected logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}
