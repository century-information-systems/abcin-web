import {Injectable, inject} from '@angular/core';
import {Title} from '@angular/platform-browser';
import {ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy} from '@angular/router';

const BRAND = 'ABCIN';
const DEFAULT_TITLE = 'ABCIN — Badminton Confederation of Nigeria';

/**
 * Every route in this app labels itself through `data.title` (that is where the
 * module plan puts it), but the router's built-in strategy only reads the
 * `title` property of a Route — so the browser tab stayed "ABCIN" on every
 * page. This strategy reads `data.title` and falls back to it, and keeps the
 * brand suffix consistent on the short labels ("Players" → "Players — ABCIN").
 */
@Injectable({providedIn: 'root'})
export class AbcinTitleStrategy extends TitleStrategy {
  private readonly documentTitle = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const label = this.buildTitle(snapshot);

    if (!label) {
      this.documentTitle.setTitle(DEFAULT_TITLE);
      return;
    }

    this.documentTitle.setTitle(label.startsWith(BRAND) ? label : `${label} — ${BRAND}`);
  }

  override getResolvedTitleForRoute(snapshot: ActivatedRouteSnapshot): string | undefined {
    return super.getResolvedTitleForRoute(snapshot) ?? (snapshot.data['title'] as string | undefined);
  }
}
