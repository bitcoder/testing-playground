import { bug, test } from './support/bug';
import { expect } from './support/fixtures';

test.describe('Shop (Pebble & Pine)', () => {
  test.beforeEach(async ({ shop }) => {
    await shop.goto();
  });

  bug('S1', 'PINE10 can be applied repeatedly and the discounts stack', {
    description: 'Clicking Apply again with the coupon PINE10 adds another 10% off each time.',
    buggy: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug'); // €9.50
      await shop.applyCoupon('PINE10');
      await expect(shop.discount).toHaveText('−€0.95');
      await shop.applyCoupon('PINE10');
      await expect(shop.discount).toHaveText('−€1.90'); // 20% off
      await expect(shop.couponMessage).toHaveText('PINE10 applied: 10% off.');
    },
    fixed: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.applyCoupon('PINE10');
      await expect(shop.discount).toHaveText('−€0.95');
      await shop.applyCoupon('PINE10');
      await expect(shop.couponMessage).toHaveText('PINE10 is already applied.');
      await expect(shop.discount).toHaveText('−€0.95'); // still 10%
    },
  });

  bug('S2', 'quantity accepts 0 and negative numbers, giving a negative total', {
    description: 'The quantity box accepts 0 and negative numbers, which can make the total negative.',
    buggy: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.setQuantity('Enamel camp mug', -3);
      await expect(shop.quantity('Enamel camp mug')).toHaveValue('-3');
      await expect(shop.subtotal).toHaveText('€-28.50');
      await expect(shop.total).toHaveText('€-23.55'); // 4.95 shipping is still added
    },
    fixed: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.setQuantity('Enamel camp mug', -3);
      await expect(shop.quantity('Enamel camp mug')).toHaveValue('1'); // clamped to the minimum
      await expect(shop.subtotal).toHaveText('€9.50');
    },
  });

  bug('S3', 'an order of exactly €50 is charged shipping', {
    description: 'The banner says free shipping on orders of €50 and over, but an order of exactly €50 is still charged.',
    buggy: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug'); // 2 x 9.50 = 19
      await shop.setQuantity('Enamel camp mug', 2);
      await shop.addToCart('Merino hiking socks'); // 2 x 15.50 = 31
      await shop.setQuantity('Merino hiking socks', 2);
      await expect(shop.subtotal).toHaveText('€50.00');
      await expect(shop.shipping).toHaveText('€4.95');
      await expect(shop.total).toHaveText('€54.95');
    },
    fixed: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.setQuantity('Enamel camp mug', 2);
      await shop.addToCart('Merino hiking socks');
      await shop.setQuantity('Merino hiking socks', 2);
      await expect(shop.subtotal).toHaveText('€50.00');
      await expect(shop.shipping).toHaveText('Free');
      await expect(shop.total).toHaveText('€50.00');
    },
  });

  // The shipping threshold is checked after the coupon in BOTH modes today, so this is a
  // documented behavior rather than a toggle-able defect. It is pinned here so that any
  // change in either direction is noticed.
  test('S4 · known issue: the free-shipping check uses the price after the discount', { tag: '@S4' }, async ({ shop }) => {
    test.info().annotations.push({ type: 'bug', description: 'S4: the discount is also taken off before the €50 check.' });
    await shop.addToCart('Granite trail flask'); // 18.50
    await shop.addToCart('Merino hiking socks'); // 15.50
    await shop.addToCart('Enamel camp mug');
    await shop.setQuantity('Enamel camp mug', 2); // 19.00
    await expect(shop.subtotal).toHaveText('€53.00');
    await expect(shop.shipping).toHaveText('Free');

    await shop.applyCoupon('PINE10'); // 47.70 after discount, so below €50
    await expect(shop.discount).toHaveText('−€5.30');
    await expect(shop.shipping).toHaveText('€4.95');
    await expect(shop.total).toHaveText('€52.65');
  });

  bug('S5', 'search is case-sensitive', {
    // bugs.md uses "flask", but that is a lowercase word inside "Granite trail flask", so a
    // case-sensitive search still finds it. "pine" only matches "Pine wool beanie" ignoring case.
    description: 'Search is case-sensitive, so "pine" finds nothing although "Pine wool beanie" exists.',
    buggy: async ({ shop }) => {
      await shop.search('pine');
      await expect(shop.noResults).toBeVisible();
    },
    fixed: async ({ shop }) => {
      await shop.search('pine');
      await expect(shop.productCards).toHaveCount(1);
      await expect(shop.productCard('Pine wool beanie')).toBeVisible();
      await expect(shop.noResults).toBeHidden();
    },
  });

  bug('S6', 'the sold-out lantern can be added to the cart', {
    description: 'The "Sold out" lantern can still be added to the cart.',
    buggy: async ({ shop }) => {
      await expect(shop.addToCartButton('Trail lantern')).toBeEnabled();
      await shop.addToCart('Trail lantern');
      await expect(shop.cartLine('Trail lantern')).toBeVisible();
      await expect(shop.subtotal).toHaveText('€34.90');
    },
    fixed: async ({ shop }) => {
      await expect(shop.addToCartButton('Trail lantern')).toBeDisabled();
    },
  });

  bug('S7', 'quantities can exceed the stock shown', {
    description: 'Quantities can go above the stock shown.',
    buggy: async ({ shop }) => {
      await expect(shop.productCard('Two-person dome tent')).toContainText('4 in stock');
      await shop.addToCart('Two-person dome tent');
      await shop.setQuantity('Two-person dome tent', 10);
      await expect(shop.quantity('Two-person dome tent')).toHaveValue('10');
      await expect(shop.subtotal).toHaveText('€1490.00');
    },
    fixed: async ({ shop }) => {
      await shop.addToCart('Two-person dome tent');
      await shop.setQuantity('Two-person dome tent', 10);
      await expect(shop.quantity('Two-person dome tent')).toHaveValue('4'); // capped at stock
      await expect(shop.subtotal).toHaveText('€596.00');
    },
  });

  bug('S8', 'HTML in the customer name is rendered on the confirmation', {
    description: 'A name typed with HTML tags shows up as real HTML on the order confirmation (an injection flaw).',
    buggy: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.placeOrder({ name: '<b id="injected">Bob</b>', email: 'bob@example.com', postcode: '3810-193' });
      await expect(shop.confirmation).toBeVisible();
      await expect(shop.confirmation.locator('#injected')).toHaveText('Bob'); // a real element
    },
    fixed: async ({ shop }) => {
      await shop.addToCart('Enamel camp mug');
      await shop.placeOrder({ name: '<b id="injected">Bob</b>', email: 'bob@example.com', postcode: '3810-193' });
      await expect(shop.confirmation).toContainText('<b id="injected">Bob</b>'); // shown as text
      await expect(shop.confirmation.locator('#injected')).toHaveCount(0);
    },
  });
});
