# create-y3-stack

Create a full-stack Cloudflare Workers application with Hono, Vite, and React. Add Drizzle ORM with Cloudflare D1 or PostgreSQL and Better Auth from an interactive checklist, then deploy the frontend and API together with one command.

## Quick start

```bash
pnpm create y3-stack my-app
# or
bunx create-y3-stack my-app
```

The CLI detects the package manager that launched it. Generated projects use the selected tool for installation, workspace scripts, development, and deployment.

```text
Which features do you want to include?
◉ Drizzle ORM  database and migrations
◉ Better Auth  includes Drizzle ORM

Which database do you want to use?
● SQLite (Cloudflare D1)  serverless and managed by Cloudflare
○ PostgreSQL              connected through Cloudflare Hyperdrive
```

Better Auth automatically includes Drizzle because users and sessions need a database. The database question appears whenever Drizzle is selected.

## Non-interactive usage

```bash
pnpm create y3-stack my-app --yes \
  --features=drizzle,auth \
  --database=postgres \
  --package-manager=pnpm
```

| Option | Values |
| --- | --- |
| `--features` | `none`, `drizzle`, `drizzle,auth`, or `auth` |
| `--database` | `d1` or `postgres`; only used with Drizzle |
| `--package-manager` | `pnpm` or `bun` |
| `--no-install` | Generate files without installing dependencies |
| `--yes` | Accept defaults; Drizzle, Better Auth, and D1 are enabled |

## Generated architecture

```text
apps/web       Vite, React, TanStack Router/Query, Tailwind CSS
apps/api       Hono Worker and typed RPC contract
packages/db    Drizzle schema and migrations for D1 or PostgreSQL
packages/auth  Better Auth server configuration, when selected
```

The Cloudflare Vite plugin runs both applications locally and builds them into one Worker deployment. API requests use `/api/*`; client routes fall back to the React SPA. D1 is provisioned automatically. PostgreSQL projects use Cloudflare Hyperdrive and require its binding ID before deployment. `dev` and `deploy` apply the appropriate migrations.

## Developing the generator

```bash
npm install
npm test
npm run pack:check
node src/index.js example --no-install --features=none --package-manager=pnpm
```
