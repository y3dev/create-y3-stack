import { type AppDatabase, schema } from "@{{APP_NAME}}/db";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";

export function createAuth(database: AppDatabase, secret: string, baseURL: string) {
  return betterAuth({
    appName: "{{APP_NAME}}",
    secret,
    baseURL,
    database: drizzleAdapter(database, { provider: "pg", schema }),
    emailAndPassword: { enabled: true },
  });
}
