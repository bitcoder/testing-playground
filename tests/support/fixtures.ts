import { test as base, type PlaywrightTestArgs, type PlaywrightTestOptions } from '@playwright/test';
import { AccountPage } from '../pages/account.page';
import { BookingPage } from '../pages/booking.page';
import { QuotePage } from '../pages/quote.page';
import { ShopPage } from '../pages/shop.page';
import { TasksPage } from '../pages/tasks.page';

export type BugMode = 'on' | 'off';

type Pages = { shop: ShopPage; account: AccountPage; booking: BookingPage; tasks: TasksPage; quote: QuotePage };
type Options = { bugMode: BugMode };

export type Fixtures = PlaywrightTestArgs & PlaywrightTestOptions & Pages & Options;

export const test = base.extend<Pages & Options>({
  // Whether the planted bugs are switched on. Defaults to "on", like the real site.
  bugMode: ['on', { option: true }],

  // Set the switch before any page script runs, exactly as the toggle in the UI would.
  context: async ({ context, bugMode }, use) => {
    await context.addInitScript((mode) => {
      try { localStorage.setItem('playground.bugs', mode); } catch { /* storage blocked */ }
    }, bugMode);
    await use(context);
  },

  shop: async ({ page }, use) => use(new ShopPage(page)),
  account: async ({ page }, use) => use(new AccountPage(page)),
  booking: async ({ page }, use) => use(new BookingPage(page)),
  tasks: async ({ page }, use) => use(new TasksPage(page)),
  quote: async ({ page }, use) => use(new QuotePage(page)),
});

export { expect } from '@playwright/test';
