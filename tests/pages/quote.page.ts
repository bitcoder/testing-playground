import { expect, type Locator, type Page } from '@playwright/test';

export interface Driver { age: number; licenceYears: number }
export interface Car { make: string; year: number; value: number }

export class QuotePage {
  readonly annualPrice: Locator;
  readonly monthlyPrice: Locator;
  readonly breakdown: Locator;

  constructor(private readonly page: Page) {
    this.annualPrice = page.locator('.price');
    this.monthlyPrice = page.locator('.card p b');
    this.breakdown = page.locator('.br');
  }

  async goto() {
    await this.page.goto('/quote');
    await expect(this.heading('About the main driver')).toBeVisible();
  }

  heading(name: string): Locator {
    return this.page.getByRole('heading', { name });
  }

  step(n: 1 | 2 | 3 | 4): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^${n}`) });
  }

  async fillDriver({ age, licenceYears }: Driver) {
    await this.page.getByLabel('Age').fill(String(age));
    await this.page.getByLabel('Years holding a licence').fill(String(licenceYears));
  }

  async selectClaims(claims: '0' | '1' | '2' | '3+') {
    await this.page.getByLabel('Claims in the last 5 years').selectOption(claims);
  }

  async selectParking(where: 'street' | 'drive' | 'garage') {
    await this.page.getByLabel('Parked overnight').selectOption(where);
  }

  /** Cover radios carry long descriptions in their names, so pick them by value. */
  async chooseCover(cover: 'tp' | 'tpft' | 'comp') {
    await this.page.locator(`input[name="cover"][value="${cover}"]`).check();
  }

  async selectExcess(excess: '0' | '250' | '500') {
    await this.page.getByLabel('Voluntary excess').selectOption(excess);
  }

  async fillCar({ make, year, value }: Car) {
    await this.page.getByLabel('Make').selectOption(make);
    await this.page.getByLabel('Year made').fill(String(year));
    await this.page.getByLabel('Value (€)').fill(String(value));
  }

  async next(label: 'Next: your car' | 'Next: cover' | 'See my quote') {
    await this.page.getByRole('button', { name: label }).click();
  }

  async back() {
    await this.page.getByRole('button', { name: 'Back' }).click();
  }

  /** Walks the whole wizard with the default cover (comprehensive, €250 excess). */
  async getQuote(driver: Driver, car: Car, options: { claims?: '0' | '1' | '2' | '3+' } = {}) {
    await this.fillDriver(driver);
    if (options.claims) await this.selectClaims(options.claims);
    await this.next('Next: your car');
    await this.fillCar(car);
    await this.next('Next: cover');
    await this.next('See my quote');
    await expect(this.heading('Your quote')).toBeVisible();
  }

  fieldError(field: 'age' | 'licence' | 'year'): Locator {
    return this.page.locator(`#e-${{ age: 'age', licence: 'lic', year: 'year' }[field]}`);
  }
}
