# create-y3-stack

Create a full-stack Cloudflare Workers application with Hono, Vite, and React. Add Drizzle ORM with D1 and Better Auth from an interactive checklist, then deploy the frontend and API together with one command.

## Quick start

```bash
pnpm create y3-stack my-app
# or
bunx create-y3-stack my-app
```

The CLI detects the package manager that launched it. Generated projects use the selected tool for installation, workspace scripts, development, and deployment.

```text
Which features do you want to include?
◉ Drizzle ORM  D1 and migrations
◉ Better Auth  includes Drizzle ORM
```

Better Auth automatically includes Drizzle because the starter uses D1 for users and sessions. Available combinations are the base stack, Drizzle only, and Drizzle with Better Auth.

## Non-interactive usage

```bash
pnpm create y3-stack my-app --yes \
  --features=drizzle,auth \
  --package-manager=pnpm
```

| Option | Values |
| --- | --- |
| `--features` | `none`, `drizzle`, `drizzle,auth`, or `auth` |
| `--package-manager` | `pnpm` or `bun` |
| `--no-install` | Generate files without installing dependencies |
| `--yes` | Accept defaults; Drizzle and Better Auth are enabled |

## Generated architecture

```text
apps/web       Vite, React, TanStack Router/Query, Tailwind CSS
apps/api       Hono Worker and typed RPC contract
packages/db    Drizzle schema and migrations, when selected
packages/auth  Better Auth server configuration, when selected
```

The Cloudflare Vite plugin runs both applications locally and builds them into one Worker deployment. API requests use `/api/*`; client routes fall back to the React SPA. `dev` applies local migrations, while `deploy` signs in to Cloudflare when needed, provisions or reuses D1, checks the production secret, applies remote migrations, and publishes the Worker.

## Developing the generator

```bash
npm install
npm test
npm run pack:check
node src/index.js example --no-install --features=none --package-manager=pnpm
```
