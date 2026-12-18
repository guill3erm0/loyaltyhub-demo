# LoyaltyHub

LoyaltyHub is a portfolio demo of a loyalty card program for fictional small businesses. Each business offers one recurring reward. The project currently includes the PostgreSQL model, demo histories and TypeScript loyalty rules. The API, merchant dashboard and customer card are upcoming.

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

Use Node.js 24 or later and npm. On Windows x64, the setup starts a local PostgreSQL 18 instance from the optional npm package. Other platforms require Docker with Compose.

From the repository root, run these commands to install dependencies, prepare PostgreSQL and run all tests.

```sh
npm ci --ignore-scripts
npm run db:setup
npm test
```

On PowerShell, use `npm.cmd` if local policy blocks `npm.ps1`. The setup generates a local password in an ignored `.env`, starts PostgreSQL on `127.0.0.1:55433`, generates Prisma Client, applies the migration and loads demo data. Leave `.env.example` as a reference. Keep the generated `.env` alongside the local database.

Run `npm run db:studio`, then visit [Prisma Studio](http://127.0.0.1:5556) to inspect the three tables. Use Ctrl+C to close Studio. Run `npm run db:stop` to stop PostgreSQL, preserving its data. Run `npm run db:start` to restart it.

The Next.js shell is available at [localhost on port 3001](http://127.0.0.1:3001) with `npm run dev`.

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

Two requests can read the same card and both pass the pure calculation. The index prevents duplicate redemption records for a cycle. The upcoming API must scope reads and writes to the selected business, load the reward cost on the server, and check the expected cycle and balance when updating the card. The debit, cycle advance and movement must commit together in one transaction.

## Verification

| Command                    | What it checks                                                            |
| -------------------------- | ------------------------------------------------------------------------- |
| `npm run db:status`        | Applied migrations                                                        |
| `npm run test:db`          | Database constraints using direct SQL                                     |
| `npm run test:seed`        | Demo scenarios, chronological balances and preservation of later activity |
| `npm run test:unit`        | Pure loyalty rules and history generation without PostgreSQL              |
| `npm run test:integration` | All integration tests against a fresh temporary PostgreSQL database       |
| `npm test`                 | Unit tests followed by integration tests                                  |
| `npm run check`            | Strict TypeScript, ESLint and formatting                                  |
| `npm run build`            | Production build of the Next.js shell                                     |

The integration test runner creates a randomly named database on the local LoyaltyHub instance, deploys the migration and drops that database on completion. [GitHub Actions](.github/workflows/ci.yml) runs the unit tests before starting PostgreSQL via Docker Compose on Ubuntu.
