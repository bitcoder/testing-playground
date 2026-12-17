import { expect, type Locator, type Page } from '@playwright/test';

export class ShopPage {
  readonly searchBox: Locator;
  readonly noResults: Locator;
  readonly subtotal: Locator;
  readonly discountRow: Locator;
  readonly discount: Locator;
  readonly shipping: Locator;
  readonly total: Locator;
  readonly couponInput: Locator;
  readonly couponMessage: Locator;
  readonly checkoutButton: Locator;

  constructor(private readonly page: Page) {
    this.searchBox = page.getByRole('searchbox', { name: 'Search products' });
    this.noResults = page.getByText('No products match your search.');
    // The cart summary rows have no accessible names, so rely on their stable ids.
    this.subtotal = page.locator('#sub');
    this.discountRow = page.locator('#discRow');
    this.discount = page.locator('#disc');
    this.shipping = page.locator('#ship');
    this.total = page.locator('#tot');
    this.couponInput = page.getByRole('textbox', { name: 'Coupon code' });
    this.couponMessage = page.locator('#cmsg');
    this.checkoutButton = page.getByRole('button', { name: 'Go to checkout' });
  }

  async goto() {
    await this.page.goto('/shop');
    await expect(this.productCard('Enamel camp mug')).toBeVisible(); // products have loaded
  }

  productCard(name: string): Locator {
    return this.page.getByRole('article').filter({ hasText: name });
  }

  addToCartButton(name: string): Locator {
    return this.page.getByRole('button', { name: `Add ${name} to cart` });
  }

  quantity(name: string): Locator {
    return this.page.getByRole('spinbutton', { name: `Quantity of ${name}` });
  }

  cartLine(name: string): Locator {
    return this.page.locator('#lines .line').filter({ hasText: name });
  }

  get productCards(): Locator {
    return this.page.getByRole('article');
  }

  /** Waits for the filtered list, so assertions never run against the unfiltered one. */
  async search(text: string) {
    await Promise.all([
      this.page.waitForResponse((r) => r.request().method() === 'GET' && r.url().includes('/api/shop/products?')),
      this.searchBox.fill(text),
    ]);
  }

  async addToCart(name: string) {
    await this.addToCartButton(name).click();
    await expect(this.quantity(name)).toBeVisible();
  }

  /** The cart commits a quantity on the browser's change event, which fires on blur. */
  async setQuantity(name: string, value: number) {
    const box = this.quantity(name);
    await box.fill(String(value));
    await box.blur();
  }

  async applyCoupon(code: string) {
    await this.couponInput.fill(code);
    await this.page.getByRole('button', { name: 'Apply' }).click();
  }

  async placeOrder(customer: { name: string; email: string; postcode: string }) {
    await this.checkoutButton.click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Full name').fill(customer.name);
    await dialog.getByLabel('Email').fill(customer.email);
    await dialog.getByLabel(/Postcode/).fill(customer.postcode);
    await dialog.getByRole('button', { name: 'Place order' }).click();
  }

  get confirmation(): Locator {
    return this.page.getByRole('dialog').filter({ hasText: 'Order placed' });
  }
}
