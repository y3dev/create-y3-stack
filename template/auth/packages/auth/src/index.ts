/// <reference path="../../../apps/api/worker-configuration.d.ts" />
import { createDb, schema } from "@{{APP_NAME}}/db";
import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export function createAuth(database: D1Database, secret: string, baseURL: string) {
  return betterAuth({
    appName: "{{APP_NAME}}",
    secret,
    baseURL,
    database: drizzleAdapter(createDb(database), { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true },
  });
}
