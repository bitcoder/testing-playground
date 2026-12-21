# Quill Insurance quote: business rules

The correct behavior of the quote wizard (`/quote`), meaning the behavior with the planted bugs **off**.
Use it to validate any quote the app generates, by hand or from a test. The rules come from
`server/src/routes/quote.js` and the wizard in `client/src/pages/Quote.jsx`.

- Planted bugs that break a rule are listed in [section 8](#8-where-the-planted-bugs-break-these-rules) and in [`bugs.md`](../bugs.md#quote--quill-insurance).
- **Tests column:** the `@QR-n` tag selects the Playwright tests that check the rule, for example `npm run test:e2e -- --grep @QR-17`.
  *Gap* means no automated test checks the rule yet; [section 9](#9-coverage-gaps) says what is missing. `tests/rules-catalog.spec.ts` keeps this column and the tags in step.

## 1. Inputs and validation

Validation runs when the user clicks **Next**, and the server repeats it. The Cover step has no validation because every field has a default.

| ID | Field | Rule | Error message | Tests |
|---|---|---|---|---|
| QR-1 | Age | Required, 18 to 85 inclusive | Enter an age from 18 to 85. | [Gap](#9-coverage-gaps) |
| QR-2 | Years holding a licence | Required, 0 or more, and **no more than age − 17** | Enter how many years you have held a licence. / Years holding a licence cannot be more than your age minus 17. | `@QR-2` |
| QR-3 | Claims in the last 5 years | One of `0`, `1`, `2`, `3+` (default `0`) | n/a | `@QR-3` (values 0, 1 and 3+) |
| QR-4 | Make | Required (Volvo, Renault, Peugeot, Toyota, Other). No effect on price | Choose a make. | [Gap](#9-coverage-gaps) |
| QR-5 | Year made | Required, **1980 to the current year** inclusive | Enter a year from 1980 to \<current year\>. | `@QR-5` (upper bound only) |
| QR-6 | Value (€) | Required, **€500 to €150,000** inclusive | Enter a value from €500 to €150,000. | [Gap](#9-coverage-gaps) |
| QR-7 | Parked overnight | `street` (default), `drive`, `garage`. Only garage affects price | n/a | `@QR-7` |
| QR-8 | Cover | `tp` Third party €300, `tpft` Third party fire and theft €380, `comp` Comprehensive €520 (default) | n/a | `@QR-8` |
| QR-9 | Voluntary excess | €0, €250 (default), €500 | n/a | `@QR-9` |
| QR-10 | Breakdown cover, Courtesy car | Checkboxes, default off | n/a | [Gap](#9-coverage-gaps) |

## 2. Wizard flow

| ID | Rule | Tests |
|---|---|---|
| QR-11 | Four steps: Driver, Car, Cover, Quote. **Next** is blocked until the current step is valid. | `@QR-11` |
| QR-12 | Going **Back** never loses answers (steps 1 to 3 stay filled in). | `@QR-12` |
| QR-13 | The step buttons at the top can't jump ahead of the first incomplete step. They can always go back. | `@QR-13` |
| QR-14 | "Change answers" returns to step 3. "Start a new quote" clears everything and returns to step 1. | [Gap](#9-coverage-gaps) |
| QR-15 | The API rejects incomplete or invalid answers (HTTP 422). It never returns a quote built from empty answers. | Gap in Playwright. The server test `quote: empty answers still get a quote…` in `server/test/api.test.js` covers it. |

## 3. Pricing, applied in this order

"Base" is the cover price from QR-8. "Running total" is the premium so far.

| ID | Rule | Condition | Effect | Tests |
|---|---|---|---|---|
| QR-16 | Base cover | always | Start at the base | `@QR-16` |
| QR-17 | Young driver | age **under 25** (24 is young, 25 is not) | + 60% of **base** | `@QR-17` |
| QR-18 | New licence | licence **under 2** years | + 25% of **base** | `@QR-18` |
| QR-19 | Claims | 1, 2 or 3+ (3+ counts as 3) | + 20% of **base** per claim, so 20%, 40%, 60% | `@QR-19` |
| QR-20 | Car value | value over €10,000 | + €0.01 per euro above €10,000 (a flat euro amount) | `@QR-20` |
| QR-21 | Older car | (current year − year made) **over 15** | − 10% of the **running total** | [Gap](#9-coverage-gaps) |
| QR-22 | Garage | parked in a locked garage | − 5% of the running total | `@QR-22` |
| QR-23 | Excess | €250 or €500 | − 5% or − 10% of the running total | `@QR-23` |
| QR-24 | Add-ons | breakdown cover, courtesy car | + €35 and + €25, **after** the discounts, not discounted | [Gap](#9-coverage-gaps) |

What matters when validating:
- QR-17 to QR-19 are **not compounded**. Each is a percentage of the base only.
- QR-21 to QR-23 **do compound**, one after another on the running total, which already includes the loadings and the car-value surcharge.
- The older-car threshold depends on today's date. In 2026, a car made in 2010 or earlier counts as older.

### 3.1 The same rules as one formula

`B` is the base (QR-8), `[x]` is 1 when the condition is true and 0 otherwise, and `c` is the number of claims (0, 1, 2 or 3, where `3+` counts as 3).

```
Loadings   L = B × ( 0.60 × [age < 25]                      QR-17
                   + 0.25 × [licence years < 2]             QR-18
                   + 0.20 × c )                             QR-19

Surcharge  V = 0.01 × max(0, value − 10,000)                QR-20

Subtotal   S = B + L + V

Discounts  D = (1 − 0.10 × [current year − year made > 15]) QR-21
             × (1 − 0.05 × [garage])                        QR-22
             × (1 − e)                                      QR-23
             where e = 0 for €0 excess, 0.05 for €250, 0.10 for €500

Annual     = S × D + 35 × [breakdown cover] + 25 × [courtesy car]   QR-24, QR-25
Monthly    = Annual ÷ 12                                            QR-26
```

- The discounts multiply, so their order doesn't change the result. They apply to the whole subtotal `S`, including the car-value surcharge, and never to the add-ons.
- The loadings are shares of `B` only and are added, not compounded.
- Nothing is rounded until display (see [section 7](#7-traps-when-checking-results)).

**Worked check, case B from section 6** (age 22, licence 1, 2 claims, third party fire and theft, €25,000 car from 2005, garage, €500 excess, both add-ons):

```
B = 380
L = 380 × (0.60 + 0.25 + 0.40) = 475
V = 0.01 × 15,000 = 150
S = 380 + 475 + 150 = 1005
D = 0.90 × 0.95 × 0.90 = 0.7695
Annual  = 1005 × 0.7695 + 35 + 25 = 773.3475 + 60 = 833.3475  →  €833.35
Monthly = 833.3475 ÷ 12 = 69.4456                              →  €69.45
```

This formula was compared with the real `price()` function (planted bugs off) on 20,000 random valid inputs. The results agree to floating-point precision.

## 4. Output

| ID | Rule | Tests |
|---|---|---|
| QR-25 | Annual price = the running total after QR-24. | `@QR-25` |
| QR-26 | Monthly price = annual ÷ 12, with **no surcharge**. The page says "Pay monthly at no extra cost." | `@QR-26` |
| QR-27 | The breakdown lists, in this order, the base cover and then only the rules that applied. Loadings show "+", discounts show "−". Claims lines read "1 claim", "2 claims" or "3+ claims". | `@QR-27` (claims line only) |
| QR-28 | The reference looks like `QI-` plus 6 digits, "valid for 30 days", with the stamp "Quote, not a policy". | [Gap](#9-coverage-gaps) |

## 5. Boundary cheat sheet

| Input | Accepted? | Effect |
|---|---|---|
| Age 17 / 18 / 85 / 86 | no / yes / yes / no | n/a |
| Age 24 / 25 | yes / yes | young driver / standard rate |
| Licence 1 / 2 | yes / yes | new licence / none |
| Licence at age 20: 3 / 4 | yes / no | limit is age − 17 |
| Year 1979 / 1980 / current / next | no / yes / yes / no | n/a |
| Year 2011 / 2010 (in 2026) | yes / yes | not older / older (−10%) |
| Value 499 / 500 / 150,000 / 150,001 | no / yes / yes / no | n/a |
| Value 10,000 / 10,001 | yes / yes | no surcharge / +€0.01 |

## 6. Verified examples (current year 2026)

Checked by running the real `price()` function with the planted bugs off.

| Case | Inputs | Result |
|---|---|---|
| A: default | age 30, licence 5, 0 claims, comprehensive, €250 excess, €8,000 car, 2022 | 520 − 26.00 → **€494.00 / year, €41.17 / month** |
| B: every rule | age 22, licence 1, 2 claims, third party fire and theft, €25,000 car from 2005, garage, €500 excess, both add-ons | 380 + 228 + 95 + 152 + 150 − 100.50 − 45.23 − 85.93 + 35 + 25 → **€833.35 / year, €69.45 / month** |
| C: age 24 | like A, no excess, age 24 | 520 + 312 → **€832.00** |
| C2: age 25 | like A, no excess, age 25 | **€520.00** |
| D: older car | like A, no excess, year 2010 / 2011 | **€468.00** / **€520.00** |
| E: value | like A, no excess, value €10,001 | **€520.01** |

## 7. Traps when checking results

- **Rounding:** nothing is rounded internally. The total is rounded once, and each breakdown line is rounded separately. In case B, the displayed lines sum to €833.34 but the total is €833.35. That one-cent difference is correct, not a bug.
- **Monthly:** compare against annual ÷ 12 of the unrounded annual figure.
- **Not specified anywhere:** decimal ages or licence years, and any rounding rule beyond 2 decimals. Don't treat those as pass or fail.

## 8. Where the planted bugs break these rules

| Bug | Rule |
|---|---|
| Q1 | QR-17: age 25 is charged the young-driver loading |
| Q2 | QR-2: licence years aren't checked against age |
| Q3 | QR-5: a future year is accepted |
| Q4 | QR-12: Back clears the car step |
| Q5 | QR-13 and QR-15: steps can be skipped and an empty quote is returned |
| Q6 | QR-26: the monthly price has an 8% charge |
| Q7 | QR-19: claims loading dropped when QR-17, QR-18 and "3+" all apply |

## 9. Coverage gaps

What no automated test checks yet. This is a to-do list for test design, not a description of what exists.
Expected values come from the rules above and were checked against the real `price()` function with the planted bugs off (base case A from section 6, current year 2026).

When a gap gets a test: tag it `@QR-n`, change the rule's **Tests** cell, and delete or shrink its entry here.
`tests/rules-catalog.spec.ts` checks the cell against the tags.

### 9.1 Rules with no test

| Rule | Cases to cover | Expected |
|---|---|---|
| **QR-1** Age | Age 17, 86 and empty | Error "Enter an age from 18 to 85.", wizard stays on step 1 |
| | Age 18 and 85 | Accepted, wizard moves to step 2 |
| **QR-4** Make | Leave "Choose a make" and click Next | Error "Choose a make.", stays on step 2 |
| | Any of the five makes (for example Volvo and Toyota), everything else equal | Accepted, and the price is the same (make has no effect on price) |
| **QR-6** Value | €499, €150,001, 0 and empty | Error "Enter a value from €500 to €150,000.", stays on step 2 |
| | €500 and €150,000 | Accepted |
| **QR-10** Add-ons (inputs) | Open the Cover step | Breakdown cover (€35) and Courtesy car (€25) are both unchecked by default |
| **QR-14** Navigation on the quote screen | "Change answers" | Goes to step 3, with the cover, excess and add-ons still selected |
| | "Start a new quote" | Goes to step 1 with every field back to its default (claims 0, comprehensive, €250 excess, add-ons off), and the stepper shows no completed steps |
| **QR-21** Older car | Year = current year − 15, then current year − 16 (2011 and 2010 in 2026), case A with no excess | €520.00 with no "Older car" line, then €468.00 with "Older car −€52.00". Compute the years from today's date |
| | Older car + garage + €250 excess | €422.37: 520 → 468.00 → 444.60 → 422.37 (the discounts compound in order) |
| **QR-24** Add-ons (pricing) | Case A (€250 excess) with breakdown only | €529.00 (494.00 + 35.00) |
| | Case A with courtesy car only | €519.00 (494.00 + 25.00) |
| | Case A with both | €554.00, and the monthly price is €46.17 |
| | Case A with €500 excess and both | €528.00: add-ons come **after** the discount, so the 10% applies to 520 only, not to the +€60 |
| **QR-28** Reference and stamps | Any quote | Reference matches `QI-` plus 6 digits (`QI-100000` to `QI-999999`), the text "valid for 30 days" and the stamp "Quote, not a policy" are shown |

### 9.2 Rules with partial coverage

| Rule | Covered today | Still to cover |
|---|---|---|
| **QR-2** Licence vs age | Clearly invalid pairs (age 20 with 5 or 40 years, age 30 with 40) | The exact boundary: age 20 with 3 years is accepted, age 20 with 4 years is rejected |
| **QR-3** Claims | `0`, `1` and `3+` | `2` (+40% of base: €728.00 on case A with no excess) |
| **QR-5** Year made | A future year is rejected | 1979 rejected, 1980 and the current year accepted, and the error text shows the current year |
| **QR-7** Parking | `street` and `garage` | `drive` (no effect: €520.00 on case A with no excess) |
| **QR-12** Back | Back from step 3 to step 2 keeps the car answers | Back from step 2 to step 1 keeps the driver answers |
| **QR-13** Step buttons | Jumping from step 1 straight to the quote | Jumping to step 3 with step 2 incomplete is blocked, and going back to a completed step always works |
| **QR-17** Young driver | Ages 20, 25 and 30 | Age 24, the exact boundary: +60% (€832.00 on case A with no excess) |
| **QR-18** New licence | 0 and 2 years | 1 year, the exact boundary: +25% (€650.00 on case A with no excess) |
| **QR-19** Claims loading | 1 and 3+ claims | 2 claims, as above |
| **QR-20** Car value | €8,000 and €20,000 | The boundary: €10,000 adds nothing, €10,001 adds €0.01 (€520.01 on case A with no excess) |
| **QR-27** Breakdown | The "3+ claims" line | The full line order, the "+" and "−" signs, and the labels of the other lines ("Young driver", "New licence", "Car value", "Older car", "Garage parking", "€250 excess", "Breakdown cover", "Courtesy car") |

### 9.3 Covered outside Playwright

| Rule | Where |
|---|---|
| **QR-15** The API rejects empty or invalid answers (HTTP 422) | Server test `quote: empty answers still get a quote with bugs on, but not when fixed` in `server/test/api.test.js`. A Playwright API-level test is still missing. |

