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
