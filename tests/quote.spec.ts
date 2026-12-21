import { bug, test } from './support/bug';
import { expect } from './support/fixtures';

// A 30-year-old with 5 years of driving and an 8,000 euro 2022 car, on the default
// comprehensive cover with a 250 euro excess: 520 - 5% = 494.00 a year.
const DRIVER = { age: 30, licenceYears: 5 };
const CAR = { make: 'Volvo', year: 2022, value: 8000 };

test.describe('Quote (Quill Insurance)', () => {
  test.beforeEach(async ({ quote }) => {
    await quote.goto();
  });

  bug('Q1', 'a 25-year-old pays the young-driver extra', {
    rules: ['QR-17', 'QR-25'],
    description: 'The page says drivers aged 25 and over get the standard rate, but a 25-year-old still pays the young-driver extra.',
    buggy: async ({ quote }) => {
      await quote.getQuote({ age: 25, licenceYears: 5 }, CAR);
      await expect(quote.breakdown).toContainText('Young driver');
      await expect(quote.annualPrice).toHaveText('€790.40'); // (520 + 312) - 5%
    },
    fixed: async ({ quote }) => {
      await quote.getQuote({ age: 25, licenceYears: 5 }, CAR);
      await expect(quote.breakdown).not.toContainText('Young driver');
      await expect(quote.annualPrice).toHaveText('€494.00');
    },
  });

  bug('Q2', 'years holding a licence are not checked against age', {
    rules: ['QR-2', 'QR-11'],
    description: 'Years holding a licence aren\'t checked against age, so a 20-year-old can claim 40 years.',
    buggy: async ({ quote }) => {
      await quote.fillDriver({ age: 20, licenceYears: 40 });
      await quote.next('Next: your car');
      await expect(quote.heading('About the car')).toBeVisible();
    },
    fixed: async ({ quote }) => {
      await quote.fillDriver({ age: 20, licenceYears: 40 });
      await quote.next('Next: your car');
      await expect(quote.fieldError('licence')).toHaveText('Years holding a licence cannot be more than your age minus 17.');
      await expect(quote.heading('About the main driver')).toBeVisible();
    },
  });

  bug('Q3', 'a car made in a future year is accepted', {
    rules: ['QR-5', 'QR-11'],
    description: 'A car made in a future year is accepted.',
    buggy: async ({ quote }) => {
      await quote.fillDriver(DRIVER);
      await quote.next('Next: your car');
      await quote.fillCar({ ...CAR, year: 2099 });
      await quote.next('Next: cover');
      await expect(quote.heading('Choose your cover')).toBeVisible();
    },
    fixed: async ({ quote }) => {
      await quote.fillDriver(DRIVER);
      await quote.next('Next: your car');
      await quote.fillCar({ ...CAR, year: 2099 });
      await quote.next('Next: cover');
      await expect(quote.fieldError('year')).toContainText('Enter a year from 1980 to');
      await expect(quote.heading('About the car')).toBeVisible();
    },
  });

  bug('Q4', 'going Back to the Car step clears its answers', {
    rules: ['QR-12'],
    description: 'Going Back to the Car step clears its answers.',
    buggy: async ({ quote, page }) => {
      await quote.fillDriver(DRIVER);
      await quote.next('Next: your car');
      await quote.fillCar(CAR);
      await quote.next('Next: cover');
      await quote.back();
      await expect(quote.heading('About the car')).toBeVisible();
      await expect(page.getByLabel('Year made')).toHaveValue('');
      await expect(page.getByLabel('Make')).toHaveValue('');
    },
    fixed: async ({ quote, page }) => {
      await quote.fillDriver(DRIVER);
      await quote.next('Next: your car');
      await quote.fillCar(CAR);
      await quote.next('Next: cover');
      await quote.back();
      await expect(page.getByLabel('Year made')).toHaveValue('2022');
      await expect(page.getByLabel('Make')).toHaveValue('Volvo');
      await expect(page.getByLabel('Value (€)')).toHaveValue('8000');
    },
  });

  bug('Q5', 'the step buttons skip validation and give a quote from empty answers', {
    rules: ['QR-13'],
    description: 'Clicking the step buttons at the top skips validation, so you can get a quote with nothing filled in.',
    buggy: async ({ quote }) => {
      await quote.step(4).click();
      await expect(quote.heading('Your quote')).toBeVisible();
      await expect(quote.annualPrice).toBeVisible();
    },
    fixed: async ({ quote }) => {
      await quote.step(4).click();
      await expect(quote.heading('About the main driver')).toBeVisible(); // still on step 1
      await expect(quote.heading('Your quote')).toBeHidden();
    },
  });

  bug('Q6', 'the monthly price includes an 8% charge', {
    rules: ['QR-25', 'QR-26'],
    description: 'The page says monthly payments cost nothing extra, but the monthly price includes an 8% charge.',
    buggy: async ({ quote }) => {
      await quote.getQuote(DRIVER, CAR);
      await expect(quote.annualPrice).toHaveText('€494.00');
      await expect(quote.monthlyPrice).toHaveText('€44.46'); // 494 x 1.08 / 12
    },
    fixed: async ({ quote }) => {
      await quote.getQuote(DRIVER, CAR);
      await expect(quote.annualPrice).toHaveText('€494.00');
      await expect(quote.monthlyPrice).toHaveText('€41.17'); // 494 / 12
    },
  });

  bug('Q7', 'a young driver with a new licence and 3+ claims loses the claims loading', {
    rules: ['QR-19', 'QR-27'],
    description: 'A driver under 25 with a licence under 2 years and 3 or more claims is quoted without the claims loading (only this three-way combination; any two of the three price correctly).',
    buggy: async ({ quote }) => {
      await quote.getQuote({ age: 20, licenceYears: 0 }, CAR, { claims: '3+' });
      await expect(quote.breakdown).not.toContainText('3 claims');
      await expect(quote.annualPrice).toHaveText('€913.90'); // (520 + 312 + 130) - 5%
    },
    fixed: async ({ quote }) => {
      await quote.getQuote({ age: 20, licenceYears: 0 }, CAR, { claims: '3+' });
      await expect(quote.breakdown).toContainText('3+ claims');
      await expect(quote.annualPrice).toHaveText('€1210.30'); // (520 + 312 + 130 + 312) - 5%
    },
  });
});
