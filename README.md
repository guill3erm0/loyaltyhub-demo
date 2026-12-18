# LoyaltyHub

[![CI and demo](https://github.com/guill3erm0/loyaltyhub-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/guill3erm0/loyaltyhub-demo/actions/workflows/ci.yml)

A coffee shop gives customers a free coffee every eight visits. What happens when two cashiers try to redeem the same reward at once?

LoyaltyHub tracks stamps and rewards for two fictional small businesses. It includes a merchant dashboard, a customer card and a PostgreSQL-backed API that protects each redemption.

**[Try the demo](https://guill3erm0.github.io/loyaltyhub-demo/)** · [Run the full app](#run-locally) · [Inspect the concurrency tests](test/api/routes.test.ts)

![30-second walkthrough of Ana earning her eighth stamp, receiving a coffee and starting a new cycle](docs/loyaltyhub.gif)

## Try it in 30 seconds

The interface is in Spanish. No signup or password is required.

1. Select **Ver como negocio**. Open Ana García’s card at Bruma Coffee and click **Añadir sello**. Her balance goes from seven to eight.
2. Select **Ver como cliente** to see the unlocked reward and the fictional card code `BRU-001`.
3. Return with **Ver como negocio**. Choose **Canjear** and **Confirmar canje**. Open **Ver todo** to review both entries in Ana’s history.
4. Switch to Studio Ámbar to explore a different set of customers and a five-stamp reward.

**The public preview runs in your tab.** GitHub Pages serves a static Next.js export with the same screens, fixtures and TypeScript rules. The [preview adapter](preview/client.ts) uses session storage. Click the LoyaltyHub logo and **Reiniciar demo** to start over. The GIF was captured against the full application with a temporary PostgreSQL database.

## Architecture

```mermaid
flowchart LR
  UI["Merchant dashboard and customer card"]
  UI -->|Full app| API["Next.js route handlers"]
  API --> Scope["Signed role and business scope"]
  Scope --> Service["Queries and transactions"]
  Service --> Rules["TypeScript loyalty rules"]
  Service --> Prisma --> PG[("PostgreSQL")]
  UI -->|GitHub Pages| Preview["Per-tab preview"]
  Preview --> Rules
  Preview --> Storage["Session storage"]
```

The full app uses Next.js, React, strict TypeScript, Tailwind CSS, Prisma and PostgreSQL. GitHub Actions exercises the server and the static export separately. The public preview does not exercise cookies, database isolation or concurrent transactions.

## Engineering challenges

| Problem                                 | Implementation                                                                                                               | Evidence                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Two cashiers redeem the same reward     | Lock one business-scoped customer row, compare the expected cycle and enforce a partial unique index on redemptions.         | [Transaction](src/loyalty/transactions.ts) and [concurrent requests](test/api/routes.test.ts)                        |
| Someone supplies another shop’s card ID | Derive the business from the signed session and look up the composite key. An unknown ID and a foreign ID both return `404`. | [Queries](src/loyalty/queries.ts) and [foreign keys](prisma/migrations/20261218124314_initial_loyalty/migration.sql) |
| A stamp response gets lost              | Re-read the balance and history before the merchant takes another action. An automatic retry could add a second stamp.       | [Dashboard tests](test/panel/dashboard.test.ts)                                                                      |

## Loyalty rules

The [pure TypeScript functions](src/loyalty/rules.ts) take the current balance and reward cycle. Changes return a new card and a movement, leaving the input unchanged. The demo history generator uses the same functions.

- `addStamp` adds one stamp, even when a reward is already available. The cycle stays open.
- `rewardProgress` counts whole rewards and the stamps still needed to redeem one. Once a reward is available, `stampsNeeded` is zero.
- `redeemReward` checks the expected cycle, deducts one reward's cost and advances the card by one cycle. The movement belongs to the cycle that just closed. A rejected request returns `CYCLE_MISMATCH` or `INSUFFICIENT_STAMPS` without a movement.

For example, `BRU-005` starts with 16 stamps. A coffee costs 8.

| Request        | Result           | Balance | Current cycle |
| -------------- | ---------------- | ------: | ------------: |
| Redeem cycle 1 | Coffee redeemed  |       8 |             2 |
| Retry cycle 1  | `CYCLE_MISMATCH` |       8 |             2 |
| Redeem cycle 2 | Coffee redeemed  |       0 |             3 |

After installing dependencies, run `npm run test:unit` to try the [rule examples](test/unit/loyalty.test.ts) and [demo history tests](test/unit/history.test.ts) without a database or generated Prisma client.

## Run locally

Use Node.js 24 or later and npm. On Windows x64, the setup starts a local PostgreSQL 18 instance from the optional npm package. Other platforms require Docker with Compose. The browser suite uses Google Chrome via Playwright. Install Chrome to run the full suite or skip the browser suite with `npm run test:unit`, `npm run test:postgres` and `npm run test:api`.

Clone the repository and start the full application.

```sh
git clone https://github.com/guill3erm0/loyaltyhub-demo.git
cd loyaltyhub-demo
npm ci --ignore-scripts
npm run db:setup
npm run dev
```

Open [LoyaltyHub](http://127.0.0.1:3001) and choose a role. To test the API’s double-redemption protection, run `npm run test:api` in another terminal. The suite expects one `201` and one `409` for the same cycle, even if the card can pay for two rewards.

On PowerShell, use `npm.cmd` if local policy blocks `npm.ps1`. The setup generates a database password and a random `DEMO_SESSION_SECRET` in an ignored `.env`, starts PostgreSQL on `127.0.0.1:55433`, generates Prisma Client, applies the migration and loads demo data. For existing installations, `npm run db:start` adds a missing session key without replacing the database password.

Run `npm run db:studio`, then visit [Prisma Studio](http://127.0.0.1:5556) to inspect the three tables. Use Ctrl+C to close Studio. Run `npm run db:stop` to stop PostgreSQL, preserving its data. Run `npm run db:start` to restart it.

## Merchant dashboard

Choose **Ver como negocio** or open the [merchant dashboard](http://127.0.0.1:3001/panel). The dashboard opens Bruma Coffee on the first visit and resumes an active merchant session on reload. Use the business selector to switch to Studio Ámbar.

1. Find a customer by name or card code. The filters include customers who are one stamp away from a reward and those with a reward available.
2. On a freshly seeded database, open Ana García (`BRU-001`) and select **Añadir sello**. Her balance goes from seven to eight, enabling **Canjear**.
3. Review the customer, reward, cost and resulting balance. **Cancelar** leaves the balance unchanged. **Confirmar canje** redeems one reward.
4. **Ver todo** opens that customer's history. **Historial** opens the business history, searchable by customer and filterable by stamps or redemptions.

These actions update the local demo. To exercise the same workflow without changing your cards, run `npm run test:panel`.

The UI disables writes while a request is pending. After a conflict or an interrupted response it reloads the card and movements from the API. It never automatically repeats a stamp request. Check the history before repeating an action whose result was unclear.

## Customer card

Open [Mi tarjeta](http://127.0.0.1:3001/tarjeta) or select **Ver como cliente** in the merchant dashboard. The demo server assigns one read-only customer per shop. Each card shows the current balance, progress toward the next reward, available rewards and a copyable fictional code. The browser renders the same code as a barcode locally. The code only identifies a demo card.

| Business                                                           | Demo customer | Code      | Starting balance | Reward       |
| ------------------------------------------------------------------ | ------------- | --------- | ---------------- | ------------ |
| [Bruma Coffee](http://127.0.0.1:3001/tarjeta?negocio=bruma-coffee) | Ana García    | `BRU-001` | 7 of 8           | Café gratis  |
| [Studio Ámbar](http://127.0.0.1:3001/tarjeta?negocio=studio-ambar) | Laura Sánchez | `AMB-001` | 4 of 5           | Corte gratis |

**Ver como negocio** returns to the selected shop. One browser profile shares a single session cookie across tabs. To keep both roles open simultaneously, open the card in a private window and the merchant dashboard in a regular window. Add a stamp to the matching customer in the dashboard and select **Actualizar** on the card. Redeem the reward from the dashboard, then refresh the card again to see the new balance.

The card only requests a customer session and reads `GET /api/card`. If a session expires or changes to a different role or shop, **Actualizar** clears the displayed card. Use **Reintentar** to start a new demo session for the selected shop.

## Demo API

Anyone can start a session as either fictional merchant or a sample customer. This is a shared sandbox for fictional data only. Switching personas issues a new signed cookie. Every subsequent request uses the business and role in that cookie. A customer session also has a fixed card. The cookie expires after one hour, is HTTP-only and uses `SameSite=Strict`. Use HTTPS outside local development.

Send JSON for every POST. Only the listed fields are accepted. Use `bruma-coffee` or `studio-ambar` for the slug and `business` or `customer` for the role.

| Method | Path                              | Access   | Input or result                                     |
| ------ | --------------------------------- | -------- | --------------------------------------------------- |
| POST   | `/api/demo/session`               | Public   | `{"businessSlug":"bruma-coffee","role":"business"}` |
| GET    | `/api/customers`                  | Business | Merchant, reward and customers with progress        |
| GET    | `/api/customers/{id}`             | Business | Customer and their movements, newest first          |
| GET    | `/api/movements`                  | Business | Merchant history, newest first                      |
| POST   | `/api/customers/{id}/stamps`      | Business | `{}` adds one stamp                                 |
| POST   | `/api/customers/{id}/redemptions` | Business | `{"expectedCycle":1}` spends one reward             |
| GET    | `/api/card`                       | Customer | Own progress and reward for `BRU-001` or `AMB-001`  |

Try these read-only calls in a second PowerShell window while Next.js is running.

```powershell
$base = 'http://127.0.0.1:3001/api'
$demo = @{ businessSlug = 'bruma-coffee'; role = 'business' } | ConvertTo-Json
Invoke-RestMethod "$base/demo/session" -Method Post -ContentType 'application/json' -Body $demo -SessionVariable merchant
$list = Invoke-RestMethod "$base/customers" -WebSession $merchant
$list.customers | Select-Object id, cardCode, stampBalance, rewardCycle, availableRewards
```

A successful write returns `201` with the new card state and movement. For a redemption, send the `rewardCycle` shown on the card as `expectedCycle` and keep that value on retries. A `409` with `CYCLE_MISMATCH` or `INSUFFICIENT_STAMPS` means the request did not spend any stamps. Refresh the card before a new redemption. Each stamp request is a separate visit.

Missing or invalid sessions return `401`. The wrong role returns `403`. Foreign and unknown card IDs both return `404 CUSTOMER_NOT_FOUND`. Invalid bodies, UUIDs and query parameters return `400`, and a missing JSON content type returns `415`.

## Demo data

| Business     | Reward       | Stamps required | Customers | Movements |
| ------------ | ------------ | --------------: | --------: | --------: |
| Bruma Coffee | Café gratis  |               8 |        12 |        89 |
| Studio Ámbar | Corte gratis |               5 |        10 |        42 |

Try `BRU-001` (one stamp short), `BRU-005` (enough for two rewards), `BRU-006` (two stamps after a redemption) and `AMB-004` (new card). All names and identifiers are fictional. Card codes are labels, never credentials.

[Fixtures](prisma/fixtures.ts) describe the stamps earned between redemptions. The [seed](prisma/seed-demo.ts) derives balances and cycles from up to 60 days of history. Running `npm run db:seed` again adds missing cards and leaves existing cards and activity intact.

## Data integrity

- `businesses` defines a positive stamp cost and the reward offered by each business.
- `customers` identifies a card by business and customer ID. Each card code is unique within its business. A new card starts in cycle 1 with zero stamps.
- `movements` references the business and customer together. A stamp adds one. A redemption records a negative delta in the cycle that earned it. A PostgreSQL trigger rejects updates, deletes and truncation.
- The [migration](prisma/migrations/20261218124314_initial_loyalty/migration.sql) contains the SQL checks, trigger and partial unique index. Only `REDEEM` rows compete for the same business, customer and cycle. Apply migrations with `npm run db:migrate` so these rules are installed.

## Concurrent writes

[The transaction](src/loyalty/transactions.ts) locks the customer row by business and customer ID with [PostgreSQL `SELECT FOR UPDATE`](https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-ROWS). The server reads the cost from the business, applies the loyalty rules, updates the balance and cycle, and writes the movement in one transaction. If the movement conflicts with the partial unique index, the debit rolls back.

When two requests target cycle 1, the second writer waits. After the first commits, the second sees cycle 2. That makes the retry fail even when the remaining balance could cover another reward. Stamp requests use the same lock to prevent lost updates.

[The HTTP tests](test/api/routes.test.ts) hold the card lock on a separate connection until [PostgreSQL reports two blocked writers](test/api/contention.ts). They verify both HTTP responses and the stored balances, cycles and movements. Run `npm run test:api` to reproduce this in a fresh database.

## Verification

| Command                     | What it checks                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `npm run db:status`         | Applied migrations                                                                   |
| `npm run test:db`           | Database constraints using direct SQL                                                |
| `npm run test:seed`         | Demo scenarios, chronological balances and preservation of later activity            |
| `npm run test:unit`         | Pure loyalty rules and history generation without PostgreSQL                         |
| `npm run test:postgres`     | Database constraints and seed in a fresh test database                               |
| `npm run test:api`          | Production build, HTTP isolation, validation, concurrency and rollback               |
| `npm run test:panel`        | Production build and merchant workflows in headless Chrome with real PostgreSQL      |
| `npm run test:browser`      | Merchant dashboard tests against an existing production build                        |
| `npm run test:card`         | Production build and customer card workflows in Chrome                               |
| `npm run test:card:browser` | Customer card tests against an existing production build                             |
| `npm run test:integration`  | Database, HTTP and browser suites                                                    |
| `npm test`                  | Unit tests followed by full-stack integration tests                                  |
| `npm run test:preview`      | Export the GitHub Pages build and test both roles, tab isolation and reset in Chrome |
| `npm run check`             | Strict TypeScript, ESLint and formatting                                             |
| `npm run build`             | Production build of the Next.js app and routes                                       |

The integration runner creates a separate randomly named database for each suite, applies the migration and drops the database on completion. The HTTP tests, [merchant tests](test/panel/dashboard.test.ts) and [customer tests](test/card/customer.test.ts) use temporary session keys and loopback ports assigned by the OS. [GitHub Actions](.github/workflows/ci.yml) runs unit tests before starting PostgreSQL via Docker Compose on Ubuntu, then checks the production build, API and both user interfaces.

The [Pages test](test/preview/pages.test.ts) loads the exported files under the repository path and rejects unexpected requests. Only a successful workflow on the public main branch can publish the contents of `preview/out`.

## AI-assisted development

I used Codex to help design the schema, draft tests, implement the API and interfaces, and prepare the demo. I set the scope around two fictional shops and one recurring reward per shop. That kept the main engineering question in focus. Could a retry spend a second reward?

One useful test case was a card with 16 stamps. A balance check alone would let two attempts spend eight stamps each. The test sends both requests for the same cycle and checks the final balance and movement history in PostgreSQL. You can [read the test](test/api/routes.test.ts) and run it locally.

## Scope

All people, shops and card codes are fictional. Anyone can choose a demo role. The app has no real accounts, payment processing, push notifications, mobile app or wallet integration. Use fictional data only.
