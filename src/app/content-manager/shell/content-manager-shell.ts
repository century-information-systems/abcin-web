import {Component, OnInit, inject, signal} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {NotificationsBellComponent} from '../../shared/notifications-bell/notifications-bell.component';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'news' | 'results' | 'tournaments' | 'leaders' | 'gallery';
  route: string;
}

// The Content Manager's own shell: a persistent sidebar (News, Results,
// Tournaments — fixture-backed until M10's own backend lands, same as
// the public tournament pages) and a topbar carrying the signed-in
// user. Rankings isn't here: M9 rankings are computed live from match
// results Technical records, not hand-curated by the Content Manager.
// Every other content-manager/ route renders inside this via
// <router-outlet>.
@Component({
  selector: 'app-content-manager-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationsBellComponent],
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
    {label: 'Results', icon: 'results', route: '/content-manager/results'},
    {label: 'Tournaments', icon: 'tournaments', route: '/content-manager/tournaments'},
    {label: 'Leadership', icon: 'leaders', route: '/content-manager/leaders'},
    {label: 'Gallery', icon: 'gallery', route: '/content-manager/gallery'},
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
