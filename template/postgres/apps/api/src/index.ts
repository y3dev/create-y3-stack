/// <reference path="../worker-configuration.d.ts" />
import { type AppDatabase, createDb, schema } from "@{{APP_NAME}}/db";
import { Hono } from "hono";
import { Client } from "pg";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

async function withDatabase<T>(connectionString: string, operation: (database: AppDatabase) => Promise<T>) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await operation(createDb(client));
  } finally {
    await client.end();
  }
}

const routes = app
  .get("/health", (c) => c.json({ ok: true, runtime: "cloudflare-workers", timestamp: new Date().toISOString() }))
  .get("/notes", (c) => withDatabase(c.env.HYPERDRIVE.connectionString, async (database) => {
    const notes = await database.select().from(schema.notes).limit(20);
    return c.json({ notes });
  }));

app.notFound((c) => c.json({ error: "API route not found" }, 404));
app.onError((error, c) => {
  console.error(JSON.stringify({ level: "error", message: error.message }));
  return c.json({ error: "Internal server error" }, 500);
});

export type AppType = typeof routes;
export default app;
