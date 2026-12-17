# Known bugs

The bugs planted in each practice site, for reference after a testing session.
Don't share this file with testers before they've had a go at finding them.

- **Switch them off** with the *Planted bugs* toggle (hub page, or the pill at the top of each site) to see the correct behavior.
- **Run one bug's tests** by its ID, for example `npm run test:e2e -- --grep @S3` (both modes) or `--grep "@bug.*@S3"` for the defect test only.
- **Automated checks:** every bug below has a Playwright test that proves it reproduces (planted bugs on) and shows the correct behavior (planted bugs off). See [End-to-end tests](README.md#end-to-end-tests-playwright).

| Site | Route | Bugs |
|---|---|---|
| [Shop](#shop--pebble--pine) | `/shop` | 8 |
| [Account](#account--kestrel-cloud) | `/account` | 7 |
| [Booking](#booking--ria-lodge) | `/booking` | 7 |
| [Tasks](#tasks--tally) | `/tasks` | 6 |
| [Quote](#quote--quill-insurance) | `/quote` | 7 |

## Shop — Pebble & Pine

Tests: [`tests/shop.spec.ts`](tests/shop.spec.ts)

| # | Bug |
|---|---|
| S1 | Clicking **Apply** again with the coupon `PINE10` adds another 10% off each time. |
| S2 | The quantity box accepts `0` and negative numbers, which can make the total negative. |
| S3 | The banner says free shipping on orders of €50 and over, but an order of exactly €50 is still charged. |
| S4 | The discount is taken off *before* the €50 free-shipping check, so a coupon can push an order back under the threshold.<br>*Same in both modes, so it is pinned by a single standalone test rather than a bug-on/bug-off pair.* |
| S5 | Search is case-sensitive: `pine` finds nothing although "Pine wool beanie" exists. |
| S6 | The "Sold out" lantern can still be added to the cart. |
| S7 | Quantities can go above the stock shown. |
| S8 | A name typed with HTML tags shows up as real HTML on the order confirmation (an injection flaw). |

## Account — Kestrel Cloud

Tests: [`tests/account.spec.ts`](tests/account.spec.ts)

| # | Bug |
|---|---|
| A1 | The password rule says at least 8 characters, but 7 are accepted. |
| A2 | An email like `a@b` passes validation. |
| A3 | The login errors differ for an unknown email and a wrong password, so someone could find out which emails have accounts. |
| A4 | The page says accounts lock after 5 failed attempts, but they lock after 3. |
| A5 | Signing up with `Demo@kestrel.test` creates a second account, because the duplicate check is case-sensitive. |
| A6 | The display name is shown as HTML in the welcome message. |
| A7 | "Keep me signed in" does nothing. |

## Booking — Ria Lodge

Tests: [`tests/booking.spec.ts`](tests/booking.spec.ts)

| # | Bug |
|---|---|
| B1 | A check-out date before check-in gives negative nights and a negative total, and the booking can still be confirmed. |
| B2 | Dates in the past are allowed. |
| B3 | Stays longer than the 14-night limit are allowed. |
| B4 | Zero-night stays are allowed, at €0. |
| B5 | The family suite is described as sleeping up to 5, but 5 guests are rejected. |
| B6 | The weekend rate is applied to Saturday and Sunday nights instead of Friday and Saturday. |
| B7 | Breakfast is charged per night, not per guest per night. |

## Tasks — Tally

Tests: [`tests/tasks.spec.ts`](tests/tasks.spec.ts)

| # | Bug |
|---|---|
| T1 | A title made only of spaces is accepted. |
| T2 | Editing a task down to an empty title is allowed. |
| T3 | Tasks due today are marked as overdue. |
| T4 | Sorting by due date compares dates as text in `DD/MM` format, so a task due later can come first. |
| T5 | The "tasks left" counter doesn't update after a delete. |
| T6 | Search only matches the start of a title. |

## Quote — Quill Insurance

Tests: [`tests/quote.spec.ts`](tests/quote.spec.ts)

| # | Bug |
|---|---|
| Q1 | The page says drivers aged 25 and over get the standard rate, but a 25-year-old still pays the young-driver extra. |
| Q2 | Years holding a licence aren't checked against age, so a 20-year-old can claim 40 years. |
| Q3 | A car made in a future year is accepted. |
| Q4 | Going **Back** to the Car step clears its answers. |
| Q5 | Clicking the step buttons at the top skips validation, so you can get a quote with nothing filled in. |
| Q6 | The page says monthly payments cost nothing extra, but the monthly price includes an 8% charge. |
| Q7 | A driver under 25 with a licence under 2 years and 3 or more claims is quoted without the claims loading.<br>*A three-way bug: any two of the three conditions price correctly, so pairwise testing misses it and only 3-way (or a deliberate combination) finds it.* |
