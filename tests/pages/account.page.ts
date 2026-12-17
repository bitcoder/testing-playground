import { expect, type Locator, type Page } from '@playwright/test';

export const DEMO = { email: 'demo@kestrel.test', password: 'Kestrel#2026' };

export class AccountPage {
  readonly alert: Locator;
  readonly welcome: Locator;

  constructor(readonly page: Page) {
    this.alert = page.getByRole('alert');
    this.welcome = page.getByRole('heading', { name: /Welcome back/ });
  }

  async goto() {
    await this.page.goto('/account');
    await expect(this.page.getByRole('tab', { name: 'Log in' })).toBeVisible();
  }

  async openSignUp() {
    await this.page.getByRole('tab', { name: 'Sign up' }).click();
  }

  async signUp(user: { name?: string; email: string; password: string; confirm?: string }) {
    await this.openSignUp();
    await this.page.getByLabel('Display name').fill(user.name ?? 'Test User');
    await this.page.getByLabel('Email').fill(user.email);
    await this.page.getByLabel('Password', { exact: true }).fill(user.password);
    await this.page.getByLabel('Confirm password').fill(user.confirm ?? user.password);
    await this.page.getByLabel('I accept the terms of service').check();
    await this.afterRequest('/api/account/signup', () => this.page.getByRole('button', { name: 'Create account' }).click());
  }

  async logIn(email: string, password: string, options: { keepSignedIn?: boolean } = {}) {
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password', { exact: true }).fill(password);
    if (options.keepSignedIn) await this.page.getByLabel('Keep me signed in').check();
    await this.afterRequest('/api/account/login', () => this.page.getByRole('button', { name: 'Log in', exact: true }).click());
  }

  /** Runs an action and waits for its API response, so the next step never races it. */
  private async afterRequest(path: string, action: () => Promise<void>) {
    await Promise.all([this.page.waitForResponse((r) => r.url().endsWith(path) && r.request().method() === 'POST'), action()]);
  }

  get lockoutHint(): Locator {
    return this.page.getByText('Accounts are locked after 5 failed attempts.');
  }

  get accountCreated(): Locator {
    return this.page.getByRole('status').filter({ hasText: 'Account created' });
  }

  fieldError(field: 'name' | 'email' | 'password' | 'confirm' | 'terms'): Locator {
    const id = { name: 'sn', email: 'se', password: 'sp', confirm: 'sc', terms: 'tos' }[field];
    return this.page.locator(`#e-${id}`);
  }
}
