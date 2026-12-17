import { expect, type Locator, type Page } from '@playwright/test';

export class TasksPage {
  readonly rows: Locator;
  readonly left: Locator;
  readonly titleError: Locator;
  readonly searchBox: Locator;

  constructor(private readonly page: Page) {
    this.rows = page.locator('#list > li');
    this.left = page.locator('#left');
    this.titleError = page.getByRole('alert');
    this.searchBox = page.getByRole('searchbox', { name: 'Search tasks' });
  }

  async goto() {
    await this.page.goto('/tasks');
    await expect(this.rows).toHaveCount(5); // the sample tasks have loaded
  }

  row(title: string): Locator {
    return this.rows.filter({ hasText: title });
  }

  async add(title: string, due?: string) {
    await this.page.getByRole('textbox', { name: 'Task title' }).fill(title);
    if (due) await this.page.getByLabel('Due date').fill(due);
    await Promise.all([
      this.page.waitForResponse((r) => r.url().endsWith('/api/tasks') && r.request().method() === 'POST'),
      this.page.getByRole('button', { name: 'Add task' }).click(),
    ]);
  }

  async editTitle(current: string, next: string) {
    await this.page.getByRole('button', { name: `Edit ${current}` }).click();
    await this.page.getByRole('textbox', { name: 'Edit task title' }).fill(next);
    await this.afterListRefresh(() => this.page.getByRole('button', { name: 'Save' }).click());
  }

  async remove(title: string) {
    await this.afterListRefresh(() => this.page.getByRole('button', { name: `Delete ${title}` }).click());
  }

  async sortBy(order: 'Newest first' | 'Due date' | 'Priority') {
    await this.afterListRefresh(() => this.page.getByRole('combobox', { name: 'Sort' }).selectOption({ label: order }));
  }

  async search(text: string) {
    await this.afterListRefresh(() => this.searchBox.fill(text));
  }

  /**
   * Runs an action and waits for the list reload it triggers. Without this, an assertion
   * can pass on the stale pre-action list and so prove nothing.
   */
  private async afterListRefresh(action: () => Promise<unknown>) {
    await Promise.all([
      this.page.waitForResponse((r) => r.request().method() === 'GET' && /\/api\/tasks\?/.test(r.url())),
      action(),
    ]);
  }
}
