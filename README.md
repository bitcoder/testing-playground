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
| `npm run typecheck:e2e` | Type-check the test code |
| `npm test` | Server integration tests (separate from Playwright) |

The two cross-check commands prove the tests really catch the defects.

### Useful flags

Pass them after `--`, for example `npm run test:e2e -- --grep @bug`.

| Flag | Use |
|---|---|
| `--grep @bug` / `--grep @fixed` | Only the defect tests, or only the correct-behavior tests |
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
# testing-playground
# testing-playground
