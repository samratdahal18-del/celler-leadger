# Cellar Ledger — Wine, Beer & Spirits Shop Manager

A full-stack shop management system: products & rates, stock, customers, cash/online/credit sales, and a real backend with login accounts.

## What's inside

```
cellar-ledger/
  backend/     Node.js + Express API (JSON file storage, no DB server needed)
  frontend/    Single-page app (plain HTML/JS) served by the backend
```

## Features

- **User accounts with roles**
  - Any logged-in user (`admin` or `staff`) can **add new products**.
  - Only **admin** accounts can **fix / change a product's rate (price)** later — staff can still adjust stock and edit name/category/unit. Every price change is recorded in a price-history log.
  - Admins can create more staff/admin logins from the API (`POST /api/auth/users`).
- **Point of sale** — add products to a cart, auto-calculated subtotal/discount/total, pay by **Cash**, **Online Payment**, or **Credit**.
- **Inventory** — rate, unit, stock count, low-stock threshold; stock auto-deducts on every sale.
- **Customers & credit ledger** — add customers, see who owes what, and "Settle" partial or full payments. The dashboard's outstanding-credit total is recalculated live from each customer's current balance, so a repayment immediately reduces it.
- **Dashboard** — today's cash / online / credit totals, stock value, low-stock alerts, credit outstanding.
- **Sales history** — full transaction log.

## Running it

Requirements: Node.js 18+ (no native build tools needed — storage is a plain JSON file, no SQLite/Postgres required).

```bash
cd cellar-ledger/backend
npm install
cp .env.example .env      # optional: edit JWT_SECRET for production
npm start
```

Then open **http://localhost:4000** in your browser — the backend also serves the frontend.

### First login

```
username: admin
password: admin123
```

**Change this immediately** in production: log in as admin, then create a new admin user with a strong password via the API, and delete the default `admin` account (you can't delete the account you're currently logged in as — log in as the new admin first):

```bash
curl -X POST http://localhost:4000/api/auth/users \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Owner","username":"owner","password":"a-strong-password","role":"admin"}'
```

## Data storage

All data lives in `backend/data.json`, created automatically on first run. Back this file up regularly (it's the entire database). For a busier shop or multiple simultaneous staff terminals, swap this file-based store for Postgres/MySQL — the `db.js` module is a single, small file designed to be swapped out without touching the routes' logic much.

## API overview

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/login | anyone | log in, get a token |
| GET | /api/auth/me | logged in | current user info |
| POST | /api/auth/users | admin | create a staff/admin account |
| GET/DELETE | /api/auth/users(/:id) | admin | manage accounts |
| GET | /api/products | logged in | list products |
| POST | /api/products | logged in | **add** a new product (with its starting rate) |
| PUT | /api/products/:id | logged in | edit name/category/unit/low-stock (not price) |
| PUT | /api/products/:id/rate | **admin only** | **fix/change the rate (price)** |
| PUT | /api/products/:id/stock | logged in | adjust stock (restock/correction) |
| GET | /api/products/:id/price-history | logged in | audit trail of rate changes |
| DELETE | /api/products/:id | admin | remove a product |
| GET/POST | /api/customers | logged in | list / add customers |
| POST | /api/customers/:id/payments | logged in | record a credit repayment |
| GET/POST | /api/sales | logged in | list sales / record a new sale |
| GET | /api/dashboard/summary | logged in | today's totals, low stock, credit outstanding |

## Notes on the fixes you asked for

- **Customer add not working** — this was a frontend-only issue in the previous single-file demo. The new frontend calls the real `POST /api/customers` endpoint and refreshes from the server afterward, so newly added customers now reliably show up everywhere (POS dropdown, customer list, dashboard).
- **Credit repayment not reducing the dashboard total** — the dashboard now always recomputes "credit outstanding" fresh from each customer's live `balance` field (`backend/routes/dashboard.js`), and the repayment endpoint (`backend/routes/customers.js`) directly decrements that same balance. So a settlement is reflected on the dashboard the moment you refresh it.
