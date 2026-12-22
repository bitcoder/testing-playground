# Testing playground

Five small practice websites with deliberately planted bugs, built as a React app
with an Express API and a MongoDB database.

| Site | Route | API |
|---|---|---|
| Pebble & Pine (shop) | `/shop` | `/api/shop` |
| Kestrel Cloud (accounts) | `/account` | `/api/account` |
| Ria Lodge (booking) | `/booking` | `/api/booking` |
| Tally (tasks) | `/tasks` | `/api/tasks` |
| Quill Insurance (quote wizard) | `/quote` | `/api/quote` |

## Run it

```sh
npm install
npm run db      # MongoDB in Docker (or set MONGODB_URI to your own instance)
npm run dev     # API on :3001, React dev server on http://localhost:5173
```

Production-style (one process serves the built UI and the API on :3001): `npm run build && npm start`.
Integration tests (real Mongo, throwaway database): `npm test`.

Config via environment or `.env` (see `.env.example`): `MONGODB_URI`, `MONGODB_DB`, `PORT`.

## End-to-end tests (Playwright)

One-time setup: `npm run db` (MongoDB must be reachable) and `npx playwright install chromium`.
Playwright builds and starts the app itself, on port 3101 with its own database, so your dev data is never touched.

Every bug in `bugs.md` is one `bug(...)` case in `tests/*.spec.ts` that runs twice:
**planted bugs on** (`@bug`) proves the defect reproduces, **planted bugs off** (`@fixed`) proves the correct behavior.

### Commands

| Command | What it does |
|---|---|
| `npm run test:e2e` | Full suite, both bug modes |
| `npm run test:e2e:ui` | Playwright UI mode, for debugging |
| `npm run test:e2e:report` | Open the last HTML report |
| `npm run test:e2e:fixed-vs-buggy` | Correct-behavior tests against the buggy site. Every one should fail |
| `npm run test:e2e:buggy-vs-fixed` | Defect tests against the correct site. Every one should fail |
| `npm run test:e2e:pairwise` | Only the `@pairwise` tests: the booking and quote pairwise rows in both bug modes, plus the generator checks (green: expected failures are asserted) |
| `npm run test:e2e:pairwise:raw` | Only the pairwise rows with bugs **on**, with the expected-failure markers removed so the real failures show in red (a subset of the line above, see [normal vs raw](#normal-vs-raw-runs)) |
| `npm run test:e2e:threeway` | Only the `@threeway` tests: the quote three-way rows in both bug modes, plus the generator checks (green: expected failures are asserted) |
| `npm run test:e2e:threeway:raw` | Only the three-way rows with bugs **on**, with the markers removed so the failures show in red (a subset of the line above, see [normal vs raw](#normal-vs-raw-runs)) |
| `npm run typecheck:e2e` | Type-check the test code |
| `npm test` | Server integration tests (separate from Playwright) |

The two cross-check commands prove the tests really catch the defects.

### Normal vs raw runs

The pairwise and three-way scripts each come in two forms. The **raw** form is not a second copy of the same tests: it runs a subset of them, and treats the bug-on failures differently.

| Script | Runs | Tests | Result |
|---|---|---|---|
| `test:e2e:pairwise` | booking rows (16) and quote rows (15), each in both bug modes, plus 3 generator checks and the Q7 guard | 66 | All pass |
| `test:e2e:pairwise:raw` | the 31 pairwise rows with bugs **on** only | 31 | 10 fail (B5, B7, Q2), 21 pass |
| `test:e2e:threeway` | quote rows (54) in both bug modes, plus 3 generator checks and the Q7 guard | 112 | All pass |
| `test:e2e:threeway:raw` | the 54 three-way rows with bugs **on** only | 54 | 19 fail (Q2, Q7), 35 pass |

- **Normal:** the bug-on rows that hit a known bug are declared as expected failures, so a failing row counts as a pass. The run goes green, and goes red only if one of them unexpectedly passes or any other row fails.
- **Raw:** `E2E_PAIRWISE_RAW=1` removes those markers, so the same rows report their real failures. It leaves out the bugs-off rows and the supporting checks, because it only exists to show what the bugs look like.
- Use the normal scripts to check that the suite still behaves as designed. Use the raw ones to show which combinations expose which bug.
- The counts come from the factor lists in `tests/pairwise.spec.ts`, so they change if you add values to a factor.

### Pairwise tests

`tests/pairwise.spec.ts` generates a pairwise covering set (every pair of values of every pair of parameters appears at least once) for the booking form (room × guests × breakfast × nights, 16 rows) and the quote wizard (age × licence years × claims × cover × excess × car value × parking, 15 rows), then checks each row against the correct behavior in **both** bug modes.

- Planted bugs **off**: every row passes.
- Planted bugs **on**: exactly the rows that hit **B5** (family suite × 5 guests), **B7** (breakfast × 2 or more guests) and **Q2** (age × licence years) fail. They are declared as expected failures, so the suite is green, but it turns red if one of them unexpectedly passes or any other row fails.
- Run `npm run test:e2e:pairwise:raw` to see those failures for real. `--grep @B7` also selects the pairwise rows for that bug.
- The generator is `tests/support/pairwise.ts`, with its own coverage check in `tests/pairwise.generator.spec.ts`.
- Deliberately kept out of the factors so they do not mask the three bugs: weekend nights (B6), dates (B1 to B4), age 25 (Q1) and the monthly price (Q6, wrong on every quote). Those have dedicated tests.

### Quote business rules

[`docs/quote-business-rules.md`](docs/quote-business-rules.md) lists every rule of the quote wizard (validation, flow, pricing order, output) with an ID (`QR-1` to `QR-28`), boundary values and verified examples. Tests carry the IDs they check as tags, so `--grep @QR-19` runs everything that checks the claims loading. The doc's **Tests** column shows which rules have tests and which are still gaps, and `tests/rules-catalog.spec.ts` fails if the doc and the tags disagree.

### Three-way tests: where pairwise runs out

**Q7** (young driver + new licence + 3 or more claims) only fires when all three conditions hold. Any two of them price correctly, so the 15 pairwise quote rows never exercise it and that suite stays green with the bug planted. `tests/pairwise.spec.ts` therefore also generates a **three-way** set (every combination of values of any three factors, 54 rows against 1,296 for the full product).

| | Rows | Planted bugs on, raw |
|---|---|---|
| Pairwise quote | 15 | fails on Q2 only (4 rows) |
| Three-way quote | 54 | fails on Q2 (16 rows) and **Q7 (3 rows)** |

A guard test pins that the pairwise rows never contain the Q7 combination, so the demonstration cannot weaken silently. Run `npm run test:e2e:threeway:raw` to see it fail. The dedicated test is `Q7` in `tests/quote.spec.ts`.

### Useful flags

Pass them after `--`, for example `npm run test:e2e -- --grep @bug`.

| Flag | Use |
|---|---|
| `--grep @bug` / `--grep @fixed` | Only the defect tests, or only the correct-behavior tests |
| `--grep @S3` | One bug by its `bugs.md` ID (`S`hop, `A`ccount, `B`ooking, `T`asks, `Q`uote), both modes |
| `--grep @QR-17` | One quote business rule by its ID from [`docs/quote-business-rules.md`](docs/quote-business-rules.md) |
| `--grep "coupon"` | Tests whose title matches, for example a single bug |
| `tests/shop.spec.ts` | Only one site's spec file |
| `--headed` | Watch the browser |
| `--debug` | Step through with the Playwright inspector |
| `--repeat-each=3` | Run each test several times, to check for flakiness |
| `--workers=1` | Run serially |
| `--reporter=list\|dot\|html` | Choose the output format |
| `--trace on` | Record traces for every test, not only on retry |

### Environment variables

| Variable | Default | Effect |
|---|---|---|
| `E2E_PORT` | `3101` | Port of the app the tests start |
| `E2E_MONGODB_DB` | `playground_e2e` | Database the tests use |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` | MongoDB connection, shared with the app |
| `E2E_FIXED_AGAINST=buggy` | off | Runs the `@fixed` tests with bugs on |
| `E2E_BUGGY_AGAINST=fixed` | off | Runs the `@bug` tests with bugs off |
| `CI` | unset | 2 retries and 2 workers, GitHub-style reporter, never reuses a running server |

### Layout and notes

- `tests/pages/` page objects (role- and label-based locators, one class per site)
- `tests/support/` the `bug()` helper and the fixtures that switch bug mode per test
- Each test gets a fresh browser context, so it gets its own anonymous session and demo data. Tests are independent and run in parallel.
- Page objects wait for the server response after an action, so assertions never pass on stale pre-action state.
- A server already running on port 3101 is reused outside CI.
- The cross-check commands set environment variables Unix-style: fine on macOS, Linux and WSL, not in Windows `cmd`.

## How the bugs work

All business rules live in the API. The browser sends `X-Planted-Bugs: on|off`
with every request, and the server picks the buggy or the correct behavior.
Purely visual bugs (unescaped names, missing input limits, a stale counter) are in the React code and read the same switch.
Toggle it on the hub or with the pill on each site. `/shop#fixed` and `/shop#bugs` still work.

## Data

Products, coupons and rooms are shared reference data, seeded on start.
Everything a tester creates (accounts, lockouts, tasks, orders, bookings, quotes)
is stored per browser, keyed by an anonymous id in `localStorage`, so several people
can test at once. **Reset my demo data** on the hub wipes it (for example, to unlock the demo account).

The original static pages are kept in `legacy/`.
