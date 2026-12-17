import {Component, OnInit, inject, signal} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {Store} from '@ngrx/store';
import {NewsEndpoint} from '../../api/endpoints/news.endpoint';
import {NotificationsBellComponent} from '../../shared/notifications-bell/notifications-bell.component';
import {AuthActions} from '../../store/auth/auth.actions';
import {selectUser} from '../../store/auth/auth.reducer';

interface NavItem {
  label: string;
  icon: 'news' | 'results' | 'tournaments' | 'leaders' | 'gallery' | 'ads';
  route: string;
}

// Content Manager portal for news, manual ranking points and leadership.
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
    {label: 'Rankings', icon: 'results', route: '/content-manager/rankings'},
    {label: 'Leadership', icon: 'leaders', route: '/content-manager/leaders'},
    {label: 'Gallery', icon: 'gallery', route: '/content-manager/gallery'},
    {label: 'Advertisements', icon: 'ads', route: '/content-manager/advertisements'},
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
