/// <reference path="../worker-configuration.d.ts" />
import { createDb, schema } from "@{{APP_NAME}}/db";
import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

const routes = app
  .get("/health", (c) => c.json({ ok: true, runtime: "cloudflare-workers", timestamp: new Date().toISOString() }))
  .get("/notes", async (c) => {
    const notes = await createDb(c.env.DB).select().from(schema.notes).limit(20);
    return c.json({ notes });
  });

app.notFound((c) => c.json({ error: "API route not found" }, 404));
app.onError((error, c) => {
  console.error(JSON.stringify({ level: "error", message: error.message }));
  return c.json({ error: "Internal server error" }, 500);
});

export type AppType = typeof routes;
export default app;
