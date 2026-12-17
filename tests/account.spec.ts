import { DEMO } from './pages/account.page';
import { bug, test } from './support/bug';
import { expect } from './support/fixtures';

const STRONG_PASSWORD = 'abcdef#1'; // 8 characters, with a number and a symbol

test.describe('Account (Kestrel Cloud)', () => {
  test.beforeEach(async ({ account }) => {
    await account.goto();
  });

  bug('A1', 'a 7-character password is accepted', {
    description: 'The password rule says at least 8 characters, but 7 are accepted.',
    buggy: async ({ account }) => {
      await account.signUp({ email: 'seven@example.com', password: 'abcde#1' });
      await expect(account.accountCreated).toBeVisible();
    },
    fixed: async ({ account }) => {
      await account.signUp({ email: 'seven@example.com', password: 'abcde#1' });
      await expect(account.fieldError('password')).toHaveText('Password does not meet the rules.');
      await expect(account.accountCreated).toBeHidden();
    },
  });

  bug('A2', 'an email like a@b passes validation', {
    description: 'An email like a@b passes validation.',
    buggy: async ({ account }) => {
      await account.signUp({ email: 'a@b', password: STRONG_PASSWORD });
      await expect(account.accountCreated).toBeVisible();
    },
    fixed: async ({ account }) => {
      await account.signUp({ email: 'a@b', password: STRONG_PASSWORD });
      await expect(account.fieldError('email')).toHaveText('Enter a valid email address.');
    },
  });

  bug('A3', 'login errors reveal which emails have an account', {
    description: 'The login errors are different for an unknown email and a wrong password, so someone could find out which emails have accounts.',
    buggy: async ({ account }) => {
      await account.logIn('nobody@example.com', 'Whatever#1');
      await expect(account.alert).toHaveText('No account found with that email address.');
      await account.logIn(DEMO.email, 'Wrong#Password1');
      await expect(account.alert).toHaveText('Incorrect password. Please try again.');
    },
    fixed: async ({ account }) => {
      await account.logIn('nobody@example.com', 'Whatever#1');
      await expect(account.alert).toHaveText('Email or password is incorrect.');
      await account.logIn(DEMO.email, 'Wrong#Password1');
      await expect(account.alert).toHaveText('Email or password is incorrect.');
    },
  });

  bug('A4', 'accounts lock after 3 failed attempts instead of 5', {
    description: 'The page says accounts lock after 5 failed attempts, but they lock after 3.',
    buggy: async ({ account }) => {
      await expect(account.lockoutHint).toBeVisible();
      for (let attempt = 1; attempt <= 2; attempt++) {
        await account.logIn(DEMO.email, 'Wrong#Password1');
        await expect(account.alert).toHaveText('Incorrect password. Please try again.');
      }
      await account.logIn(DEMO.email, 'Wrong#Password1');
      await expect(account.alert).toHaveText('Too many attempts. This account is now locked.');
    },
    fixed: async ({ account }) => {
      for (let attempt = 1; attempt <= 4; attempt++) {
        await account.logIn(DEMO.email, 'Wrong#Password1');
        await expect(account.alert).toHaveText('Email or password is incorrect.');
      }
      await account.logIn(DEMO.email, 'Wrong#Password1');
      await expect(account.alert).toHaveText('Too many attempts. This account is now locked.');
    },
  });

  bug('A5', 'the duplicate-email check is case-sensitive', {
    description: 'Signing up with Demo@kestrel.test creates a second account, because the duplicate check is case-sensitive.',
    buggy: async ({ account }) => {
      await account.signUp({ email: 'Demo@kestrel.test', password: STRONG_PASSWORD });
      await expect(account.accountCreated).toBeVisible();
    },
    fixed: async ({ account }) => {
      await account.signUp({ email: 'Demo@kestrel.test', password: STRONG_PASSWORD });
      await expect(account.fieldError('email')).toHaveText('An account with this email already exists.');
    },
  });

  bug('A6', 'the display name is rendered as HTML in the welcome message', {
    description: 'The display name is shown as HTML in the welcome message.',
    buggy: async ({ account }) => {
      await account.signUp({ name: '<i id="injected">Mallory</i>', email: 'mallory@example.com', password: STRONG_PASSWORD });
      await expect(account.accountCreated).toBeVisible();
      await account.logIn('mallory@example.com', STRONG_PASSWORD);
      await expect(account.welcome.locator('#injected')).toHaveText('Mallory'); // a real element
    },
    fixed: async ({ account }) => {
      await account.signUp({ name: '<i id="injected">Mallory</i>', email: 'mallory@example.com', password: STRONG_PASSWORD });
      await expect(account.accountCreated).toBeVisible();
      await account.logIn('mallory@example.com', STRONG_PASSWORD);
      await expect(account.welcome).toContainText('<i id="injected">Mallory</i>'); // shown as text
      await expect(account.welcome.locator('#injected')).toHaveCount(0);
    },
  });

  bug('A7', '"Keep me signed in" does nothing', {
    description: '"Keep me signed in" does nothing.',
    buggy: async ({ account, page }) => {
      await account.logIn(DEMO.email, DEMO.password, { keepSignedIn: true });
      await expect(account.welcome).toBeVisible();
      await page.reload();
      await expect(page.getByRole('tab', { name: 'Log in' })).toBeVisible(); // signed out again
      await expect(account.welcome).toBeHidden();
    },
    fixed: async ({ account, page }) => {
      await account.logIn(DEMO.email, DEMO.password, { keepSignedIn: true });
      await expect(account.welcome).toBeVisible();
      await page.reload();
      await expect(account.welcome).toBeVisible(); // still signed in
    },
  });
});
