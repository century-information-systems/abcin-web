// Single source of truth for the bearer token across a page reload. The
// NgRx auth store is memory-only and resets on every bootstrap, so the
// interceptor and the app initializer both read/write here instead.
const STORAGE_KEY = 'abcin_token';

export const tokenStorage = {
  get(): string | null {
    return localStorage.getItem(STORAGE_KEY);
  },
  set(token: string): void {
    localStorage.setItem(STORAGE_KEY, token);
  },
  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};
