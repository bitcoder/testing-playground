import { expect, type Locator, type Page } from '@playwright/test';

export type RoomName = 'Single room' | 'Double room' | 'Family suite';

export class BookingPage {
  readonly total: Locator;
  readonly nights: Locator;
  readonly weekendNights: Locator;
  readonly dateError: Locator;
  readonly guestError: Locator;
  readonly confirmation: Locator;

  constructor(private readonly page: Page) {
    this.total = page.locator('#tot');
    this.nights = page.locator('#led .night');
    this.weekendNights = page.locator('#led .night .we');
    this.dateError = page.locator('#e-dt');
    this.guestError = page.locator('#e-gu');
    this.confirmation = page.getByRole('status').filter({ hasText: 'Booking confirmed' });
  }

  async goto() {
    await this.page.goto('/booking');
    await expect(this.page.getByRole('radio', { name: /Family suite/ })).toBeVisible(); // rooms loaded
  }

  async setDates(checkIn: string, checkOut: string) {
    await this.afterQuote(() => this.page.getByLabel('Check-in').fill(checkIn));
    await this.afterQuote(() => this.page.getByLabel('Check-out').fill(checkOut));
  }

  async chooseRoom(room: RoomName) {
    const radio = this.page.getByRole('radio', { name: new RegExp(room) });
    if (await radio.isChecked()) return; // already selected: nothing changes, so no new quote
    await this.afterQuote(() => radio.check());
  }

  async setGuests(count: number) {
    const select = this.page.getByLabel('Guests');
    if ((await select.inputValue()) === String(count)) return;
    await this.afterQuote(() => select.selectOption(String(count)));
  }

  async addBreakfast() {
    await this.afterQuote(() => this.page.getByLabel(/Add breakfast/).check());
  }

  /**
   * Runs an action and waits for the price quote it triggers. Without this, an assertion
   * such as "no guest error" can pass on the stale pre-action ledger and so prove nothing.
   */
  private async afterQuote(action: () => Promise<unknown>) {
    await Promise.all([this.page.waitForResponse((r) => r.url().endsWith('/api/booking/quote')), action()]);
  }

  breakfastLine(): Locator {
    return this.nights.filter({ hasText: 'Breakfast' });
  }

  async confirm(guest = { name: 'Ana Silva', phone: '+351 912 345 678' }) {
    await this.page.getByLabel('Name', { exact: true }).fill(guest.name);
    await this.page.getByLabel('Phone').fill(guest.phone);
    await this.page.getByRole('button', { name: 'Confirm booking' }).click();
  }
}
