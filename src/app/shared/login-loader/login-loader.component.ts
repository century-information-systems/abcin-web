import {Component, inject} from '@angular/core';
import {LoginLoaderService} from './login-loader.service';

/**
 * Full-screen branded loader: logo mark with a spinning ring and progress
 * shimmer, displayed after a successful login before the dashboard opens.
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
        <span class="login-loader__bar" aria-hidden="true"><i></i></span>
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
      background:
        radial-gradient(circle at 50% 38%, rgb(22 163 74 / 30%), transparent 48%),
        linear-gradient(160deg, #06281a 0%, #0b3b26 48%, #111827 100%);
      color: #fff;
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
      border: 3px solid rgb(134 239 172 / 22%);
      border-top-color: #34d399;
      border-right-color: #16a34a;
      animation: login-loader-spin 1.1s linear infinite;
    }
    .login-loader__ring--inner {
      inset: 16px;
      border-width: 2px;
      border-color: transparent;
      border-bottom-color: rgb(134 239 172 / 65%);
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
      box-shadow: 0 18px 42px rgb(0 0 0 / 32%);
      animation: login-loader-pulse 1.6s ease-in-out infinite;
    }
    .login-loader__brand {
      font-size: 1.5rem;
      font-weight: 800;
      letter-spacing: 0.28em;
      margin-left: 0.28em;
    }
    .login-loader__caption {
      color: rgb(255 255 255 / 72%);
      font-size: 0.88rem;
      letter-spacing: 0.03em;
    }
    .login-loader__bar {
      position: relative;
      width: 170px;
      height: 4px;
      margin-top: 0.75rem;
      border-radius: 999px;
      background: rgb(255 255 255 / 14%);
      overflow: hidden;
    }
    .login-loader__bar i {
      position: absolute;
      inset: 0;
      width: 45%;
      border-radius: inherit;
      background: linear-gradient(90deg, #16a34a, #86efac);
      animation: login-loader-slide 1.1s ease-in-out infinite;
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
    @keyframes login-loader-slide {
      0% { transform: translateX(-110%); }
      100% { transform: translateX(240%); }
    }
  `,
})
export class LoginLoaderComponent {
  protected readonly loader = inject(LoginLoaderService);
}
