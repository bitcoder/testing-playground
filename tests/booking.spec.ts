import { bug, test } from './support/bug';
import { expect } from './support/fixtures';

// Fixed dates keep the weekend and "past" checks independent of when the suite runs.
// 4 Jan 2030 is a Friday.
const FRI = '2030-01-04';
const SUN = '2030-01-06';
const MON = '2030-01-07';

test.describe('Booking (Ria Lodge)', () => {
  test.beforeEach(async ({ booking }) => {
    await booking.goto();
  });

  bug('B1', 'check-out before check-in gives negative nights and can be confirmed', {
    description: 'A check-out date before check-in gives negative nights and a negative total, and the booking can still be confirmed.',
    buggy: async ({ booking }) => {
      await booking.setDates('2030-01-10', '2030-01-07'); // 3 nights backwards, double room at €85
      await expect(booking.total).toHaveText('€-255.00');
      await booking.confirm();
      await expect(booking.confirmation).toContainText('total €-255.00');
    },
    fixed: async ({ booking }) => {
      await booking.setDates('2030-01-10', '2030-01-07');
      await expect(booking.dateError).toHaveText('Check-out must be after check-in.');
      await booking.confirm();
      await expect(booking.confirmation).toBeHidden();
    },
  });

  bug('B2', 'dates in the past are allowed', {
    description: 'Dates in the past are allowed.',
    buggy: async ({ booking }) => {
      await booking.setDates('2020-03-02', '2020-03-04');
      await expect(booking.dateError).toBeEmpty();
      await booking.confirm();
      await expect(booking.confirmation).toBeVisible();
    },
    fixed: async ({ booking }) => {
      await booking.setDates('2020-03-02', '2020-03-04');
      await expect(booking.dateError).toHaveText('Check-in cannot be in the past.');
      await booking.confirm();
      await expect(booking.confirmation).toBeHidden();
    },
  });

  bug('B3', 'stays longer than 14 nights are allowed', {
    description: 'Stays longer than the 14-night limit are allowed.',
    buggy: async ({ booking }) => {
      await booking.setDates('2030-03-04', '2030-03-24'); // 20 nights
      await expect(booking.nights).toHaveCount(20);
      await expect(booking.dateError).toBeEmpty();
    },
    fixed: async ({ booking }) => {
      await booking.setDates('2030-03-04', '2030-03-24');
      await expect(booking.dateError).toHaveText('Stays are limited to 14 nights.');
      await expect(booking.total).toHaveText('€0.00');
    },
  });

  bug('B4', 'zero-night stays are priced at €0', {
    description: 'Zero-night stays at €0 are allowed.',
    buggy: async ({ booking }) => {
      await booking.setDates('2030-03-04', '2030-03-04');
      await expect(booking.total).toHaveText('€0.00');
      await booking.confirm();
      await expect(booking.confirmation).toContainText('total €0.00');
    },
    fixed: async ({ booking }) => {
      await booking.setDates('2030-03-04', '2030-03-04');
      await expect(booking.dateError).toHaveText('Check-out must be after check-in.');
      await booking.confirm();
      await expect(booking.confirmation).toBeHidden();
    },
  });

  bug('B5', 'the family suite rejects 5 guests', {
    description: 'The family suite is described as sleeping up to 5, but 5 guests are rejected.',
    buggy: async ({ booking, page }) => {
      await expect(page.getByText('Sleeps up to 5, two bedrooms')).toBeVisible();
      await booking.chooseRoom('Family suite');
      await booking.setGuests(5);
      await expect(booking.guestError).toHaveText('The family suite sleeps up to 4.');
    },
    fixed: async ({ booking }) => {
      await booking.chooseRoom('Family suite');
      await booking.setGuests(5);
      await expect(booking.nights.first()).toBeVisible(); // quote refreshed for the new room
      await expect(booking.guestError).toBeEmpty();
    },
  });

  bug('B6', 'the weekend rate hits Saturday and Sunday instead of Friday and Saturday', {
    description: 'The weekend rate is applied to Saturday and Sunday nights instead of Friday and Saturday.',
    buggy: async ({ booking }) => {
      await booking.setDates(FRI, MON); // nights: Fri, Sat, Sun
      await expect(booking.nights).toHaveCount(3);
      await expect(booking.nights.nth(0)).not.toContainText('weekend');
      await expect(booking.nights.nth(1)).toContainText('weekend');
      await expect(booking.nights.nth(2)).toContainText('weekend');
      await expect(booking.total).toHaveText('€289.00'); // 85 + 102 + 102
    },
    fixed: async ({ booking }) => {
      await booking.setDates(FRI, MON);
      await expect(booking.nights).toHaveCount(3);
      await expect(booking.nights.nth(0)).toContainText('weekend');
      await expect(booking.nights.nth(1)).toContainText('weekend');
      await expect(booking.nights.nth(2)).not.toContainText('weekend');
      await expect(booking.total).toHaveText('€289.00'); // same total, different nights
    },
  });

  bug('B7', 'breakfast is charged per night, not per guest per night', {
    description: 'Breakfast is charged per night, not per guest per night.',
    buggy: async ({ booking }) => {
      await booking.setDates(FRI, SUN); // 2 nights, 2 guests by default
      await booking.addBreakfast();
      await expect(booking.breakfastLine()).toContainText('€16.00'); // 8 x 2 nights
    },
    fixed: async ({ booking }) => {
      await booking.setDates(FRI, SUN);
      await booking.addBreakfast();
      await expect(booking.breakfastLine()).toContainText('€32.00'); // 8 x 2 guests x 2 nights
    },
  });
});
