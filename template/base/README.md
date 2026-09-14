# {{APP_NAME}}

Full-stack application created with Y3 for Cloudflare Workers.

## Development

```bash
{{RUN}} dev
```

The React frontend and Hono API run together in Cloudflare's local runtime. The API is available under `/api`.

## Commands

```bash
{{RUN}} typecheck
{{RUN}} test
{{RUN}} build
{{RUN}} preview
{{RUN}} deploy
```

The first deployment opens Cloudflare login when needed. Wrangler publishes the Worker and static assets under the same domain.
