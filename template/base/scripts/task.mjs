import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(resolve(root, "y3.config.json"), "utf8"));
const task = process.argv[2];
const postgresEnvPath = resolve(root, "packages/db/.env");

if (config.database === "postgres" && existsSync(postgresEnvPath)) {
  process.loadEnvFile(postgresEnvPath);
  if (process.env.DATABASE_URL && !process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE) {
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = process.env.DATABASE_URL;
  }
}

function requirePostgresUrl() {
  if (config.database === "postgres" && !process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL in packages/db/.env before using PostgreSQL.");
  }
}

function runIn(workspace, script) {
  const command = config.packageManager;
  const args = command === "bun"
    ? ["run", "--cwd", workspace, script]
    : ["--dir", workspace, "run", script];
  return new Promise((done, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? done() : reject(new Error(`${workspace}:${script} failed`)));
  });
}

if (task === "dev") {
  if (config.database === "postgres") {
    requirePostgresUrl();
    await runIn("packages/db", "db:migrate");
  } else if (config.features.includes("drizzle")) {
    await runIn("apps/web", "db:migrate:local");
  }
  await runIn("apps/web", "dev");
} else if (["build", "preview"].includes(task)) {
  await runIn("apps/web", task);
} else if (task === "typecheck") {
  await runIn("apps/web", "cf-typegen");
  const workspaces = ["apps/api", "apps/web"];
  if (config.features.includes("drizzle")) workspaces.push("packages/db");
  if (config.features.includes("auth")) workspaces.push("packages/auth");
  for (const workspace of workspaces) await runIn(workspace, "typecheck");
} else if (task === "test") {
  await runIn("apps/api", "test");
} else if (task === "db:generate") {
  await runIn("packages/db", "db:generate");
} else if (task === "db:migrate") {
  requirePostgresUrl();
  await runIn("packages/db", "db:migrate");
} else if (["db:migrate:local", "db:migrate:remote"].includes(task)) {
  await runIn("apps/web", task);
} else if (task === "cf-typegen") {
  await runIn("apps/web", "cf-typegen");
} else if (task === "setup") {
  await runIn("apps/web", "cf-typegen");
  if (config.features.includes("drizzle")) await runIn("packages/db", "db:generate");
} else {
  throw new Error(`Unknown task: ${task}`);
}
