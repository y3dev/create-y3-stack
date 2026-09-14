/// <reference path="../worker-configuration.d.ts" />
import { createAuth } from "@{{APP_NAME}}/auth";
import { createDb, schema } from "@{{APP_NAME}}/db";
import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

function authForRequest(c: { env: Env; req: { url: string } }) {
  return createAuth(createDb(c.env.DB), c.env.BETTER_AUTH_SECRET, new URL(c.req.url).origin);
}

const routes = app
  .on(["GET", "POST"], "/auth/*", (c) => authForRequest(c).handler(c.req.raw))
  .get("/health", (c) => c.json({ ok: true, runtime: "cloudflare-workers", timestamp: new Date().toISOString() }))
  .get("/notes", async (c) => {
    const notes = await createDb(c.env.DB).select().from(schema.notes).limit(20);
    return c.json({ notes });
  })
  .get("/me", async (c) => {
    const session = await authForRequest(c).api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "Unauthorized" }, 401);
    return c.json({ user: session.user, session: session.session });
  });

app.notFound((c) => c.json({ error: "API route not found" }, 404));
app.onError((error, c) => {
  console.error(JSON.stringify({ level: "error", message: error.message }));
  return c.json({ error: "Internal server error" }, 500);
});

export type AppType = typeof routes;
export default app;
