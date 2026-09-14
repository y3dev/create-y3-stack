/// <reference path="../worker-configuration.d.ts" />
import { Hono } from "hono";

const app = new Hono().basePath("/api");

const routes = app.get("/health", (c) => c.json({
  ok: true,
  runtime: "cloudflare-workers",
  timestamp: new Date().toISOString(),
}));

app.notFound((c) => c.json({ error: "API route not found" }, 404));
app.onError((error, c) => {
  console.error(JSON.stringify({ level: "error", message: error.message }));
  return c.json({ error: "Internal server error" }, 500);
});

export type AppType = typeof routes;
export default app;
