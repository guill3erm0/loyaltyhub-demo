# LoyaltyHub

LoyaltyHub is a portfolio demo of a loyalty card program for fictional small businesses. Each business offers one recurring reward. This first milestone covers the PostgreSQL data model and demo histories. The API, merchant dashboard and customer card are upcoming.

## Run locally

Use Node.js 24 or later and npm. On Windows x64, the setup starts a local PostgreSQL 18 instance from the optional npm package. Other platforms require Docker with Compose.

From the repository root, run these commands to install dependencies, prepare PostgreSQL and run the integration tests.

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

The index prevents duplicate redemption records for a cycle. The later API must scope reads and writes to the selected business, check the expected cycle and sufficient balance, debit the reward cost, advance the cycle and record the redemption in one transaction. Any extra stamps carry forward.

## Verification

| Command             | What it checks                                                            |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run db:status` | Applied migrations                                                        |
| `npm run test:db`   | Database constraints using direct SQL                                     |
| `npm run test:seed` | Demo scenarios, chronological balances and preservation of later activity |
| `npm test`          | All integration tests against a fresh temporary PostgreSQL database       |
| `npm run check`     | Strict TypeScript, ESLint and formatting                                  |
| `npm run build`     | Production build of the Next.js shell                                     |

The test runner creates a randomly named database on the local LoyaltyHub instance, deploys the migration and drops that database on completion. [GitHub Actions](.github/workflows/ci.yml) runs the checks on Ubuntu with PostgreSQL via Docker Compose.
