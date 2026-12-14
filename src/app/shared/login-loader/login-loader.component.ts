import {Component, inject} from '@angular/core';
import {LoginLoaderService} from './login-loader.service';

/**
 * Full-screen branded loader: logo mark with spinning rings, displayed after
 * a successful login before the dashboard opens.
 */
@Component({
  standalone: true,
  selector: 'app-login-loader',
  template: `
    @if (loader.visible()) {
      <div class="login-loader" role="status" aria-live="polite" aria-label="Opening your dashboard">
        <div class="login-loader__stage">
          <span class="login-loader__ring" aria-hidden="true"></span>
          <span class="login-loader__ring login-loader__ring--inner" aria-hidden="true"></span>
          <img class="login-loader__logo" src="images/abcin-logo.png" alt="" width="112" height="112" />
        </div>
        <strong class="login-loader__brand">ABCIN</strong>
        <span class="login-loader__caption">Loading your dashboard…</span>
      </div>
    }
  `,
  styles: `
    .login-loader {
      position: fixed;
      inset: 0;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      background: #ffffff;
      color: #111827;
      animation: login-loader-in 0.28s ease-out both;
    }
    .login-loader__stage {
      position: relative;
      display: grid;
      place-items: center;
      width: 176px;
      height: 176px;
      margin-bottom: 0.75rem;
    }
    .login-loader__ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      border: 3px solid rgb(22 163 74 / 16%);
      border-top-color: #16a34a;
      border-right-color: #4ade80;
      animation: login-loader-spin 1.1s linear infinite;
    }
    .login-loader__ring--inner {
      inset: 16px;
      border-width: 2px;
      border-color: transparent;
      border-bottom-color: rgb(22 163 74 / 45%);
      animation-direction: reverse;
      animation-duration: 1.7s;
    }
    .login-loader__logo {
      width: 112px;
      height: 112px;
      object-fit: contain;
      border-radius: 50%;
      background: #fff;
      padding: 8px;
      box-shadow: 0 18px 42px rgb(17 24 39 / 14%);
      animation: login-loader-pulse 1.6s ease-in-out infinite;
    }
    .login-loader__brand {
      font-size: 1.5rem;
      font-weight: 800;
      letter-spacing: 0.28em;
      margin-left: 0.28em;
      color: #111827;
    }
    .login-loader__caption {
      color: #6b7280;
      font-size: 0.88rem;
      letter-spacing: 0.03em;
    }
    @keyframes login-loader-in {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes login-loader-spin {
      to { transform: rotate(360deg); }
    }
    @keyframes login-loader-pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.06); }
    }
  `,
})
export class LoginLoaderComponent {
  protected readonly loader = inject(LoginLoaderService);
}
