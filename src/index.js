#!/usr/bin/env node

import { randomBytes } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import * as p from "@clack/prompts";
import pc from "picocolors";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function isEntrypoint(entry = process.argv[1], modulePath = fileURLToPath(import.meta.url)) {
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(modulePath);
  } catch {
    return resolve(entry) === resolve(modulePath);
  }
}

export function parseArgs(argv) {
  const options = { install: true, yes: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("-") && !options.name) options.name = arg;
    else if (arg === "--yes" || arg === "-y") options.yes = true;
    else if (arg === "--no-install") options.install = false;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg.startsWith("--package-manager=")) options.packageManager = arg.split("=")[1];
    else if (arg === "--package-manager") options.packageManager = argv[++index];
    else if (arg.startsWith("--features=")) options.features = arg.slice("--features=".length);
    else if (arg === "--features") options.features = argv[++index];
    else if (arg.startsWith("--database=")) options.database = arg.slice("--database=".length);
    else if (arg === "--database") options.database = argv[++index];
    else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

export function detectPackageManager(userAgent = process.env.npm_config_user_agent ?? "") {
  if (userAgent.startsWith("bun/")) return "bun";
  if (userAgent.startsWith("pnpm/")) return "pnpm";
  return undefined;
}

export function normalizeFeatures(value) {
  if (value === undefined) return undefined;
  const requested = value === "none" ? [] : value.split(",").map((item) => item.trim()).filter(Boolean);
  const allowed = new Set(["drizzle", "auth"]);
  const invalid = requested.filter((feature) => !allowed.has(feature));
  if (invalid.length) throw new Error(`Unknown features: ${invalid.join(", ")}`);
  const result = new Set(requested);
  if (result.has("auth")) result.add("drizzle");
  return ["drizzle", "auth"].filter((feature) => result.has(feature));
}

export function normalizeDatabase(value, features) {
  if (!features.includes("drizzle")) {
    if (value !== undefined) throw new Error("--database can only be used when Drizzle ORM is enabled.");
    return undefined;
  }
  const database = value === "sqlite" ? "d1" : value ?? "d1";
  if (!["d1", "postgres"].includes(database)) throw new Error("Database must be d1 or postgres.");
  return database;
}

export function validateName(name) {
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name) || name.length > 63) {
    return "Use up to 63 lowercase letters, numbers, or hyphens.";
  }
}

async function directoryIsEmpty(path) {
  if (!existsSync(path)) return true;
  return (await readdir(path)).length === 0;
}

async function replacePlaceholders(path, values) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const entryPath = join(path, entry.name);
    if (entry.isDirectory()) await replacePlaceholders(entryPath, values);
    else {
      let contents = await readFile(entryPath, "utf8");
      for (const [key, value] of Object.entries(values)) {
        contents = contents.replaceAll(`{{${key}}}`, value);
      }
      await writeFile(entryPath, contents);
    }
  }
}

async function restoreDotfiles(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const entryPath = join(path, entry.name);
    if (entry.isDirectory()) await restoreDotfiles(entryPath);
    else if (entry.name.startsWith("_")) await rename(entryPath, join(path, `.${entry.name.slice(1)}`));
  }
}

async function run(command, args, cwd) {
  await new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? resolvePromise() : reject(new Error(`${command} exited with code ${code}`)));
  });
}

export async function scaffold({ name, packageManager, features, database, install = true, cwd = process.cwd() }) {
  database = normalizeDatabase(database, features);
  const destination = resolve(cwd, name);
  if (!(await directoryIsEmpty(destination))) throw new Error(`The directory ${destination} is not empty.`);
  await mkdir(destination, { recursive: true });
  await mkdir(join(destination, "packages"), { recursive: true });
  await cp(join(packageRoot, "template/base"), destination, { recursive: true });
  if (features.includes("drizzle")) await cp(join(packageRoot, "template/drizzle"), destination, { recursive: true, force: true });
  if (features.includes("auth")) await cp(join(packageRoot, "template/auth"), destination, { recursive: true, force: true });
  if (database === "postgres") await cp(join(packageRoot, "template/postgres"), destination, { recursive: true, force: true });
  if (database === "postgres" && features.includes("auth")) await cp(join(packageRoot, "template/postgres-auth"), destination, { recursive: true, force: true });

  const runPrefix = packageManager === "bun" ? "bun run" : "pnpm";
  await replacePlaceholders(destination, {
    APP_NAME: name,
    PACKAGE_MANAGER: packageManager,
    RUN: runPrefix,
    FEATURES_JSON: JSON.stringify(features),
    DATABASE_LABEL: database === "postgres" ? "PostgreSQL" : "Cloudflare D1",
    DATABASE_DETAIL: database === "postgres" ? "Drizzle + PostgreSQL" : "Drizzle + D1",
    DATABASE_READY: database === "postgres" ? "PostgreSQL is ready. Add your first query." : "D1 is ready. Add your first query.",
  });
  await restoreDotfiles(destination);
  const y3Config = { packageManager, features };
  if (database) y3Config.database = database;
  await writeFile(join(destination, "y3.config.json"), `${JSON.stringify(y3Config, null, 2)}\n`);

  const apiPackagePath = join(destination, "apps/api/package.json");
  const webPackagePath = join(destination, "apps/web/package.json");
  const rootPackagePath = join(destination, "package.json");
  const apiPackage = JSON.parse(await readFile(apiPackagePath, "utf8"));
  const webPackage = JSON.parse(await readFile(webPackagePath, "utf8"));
  const rootPackage = JSON.parse(await readFile(rootPackagePath, "utf8"));
  if (features.includes("drizzle")) {
    apiPackage.dependencies[`@${name}/db`] = "workspace:*";
    rootPackage.scripts["db:generate"] = "node scripts/task.mjs db:generate";
    if (database === "postgres") {
      apiPackage.dependencies.pg = "^8.23.1";
      apiPackage.devDependencies["@types/pg"] = "^8.23.1";
      rootPackage.scripts["db:migrate"] = "node scripts/task.mjs db:migrate";
    } else {
      rootPackage.scripts["db:migrate:local"] = "node scripts/task.mjs db:migrate:local";
      rootPackage.scripts["db:migrate:remote"] = "node scripts/task.mjs db:migrate:remote";
      webPackage.scripts["db:migrate:local"] = `wrangler d1 migrations apply ${name}-db --local`;
      webPackage.scripts["db:migrate:remote"] = `wrangler d1 migrations apply ${name}-db --remote`;
    }
  }
  if (features.includes("auth")) {
    apiPackage.dependencies[`@${name}/auth`] = "workspace:*";
    webPackage.dependencies["better-auth"] = "^1.7.32";
    webPackage.scripts["secret:put"] = "wrangler secret put BETTER_AUTH_SECRET";
  }
  await writeFile(apiPackagePath, `${JSON.stringify(apiPackage, null, 2)}\n`);
  await writeFile(webPackagePath, `${JSON.stringify(webPackage, null, 2)}\n`);
  await writeFile(rootPackagePath, `${JSON.stringify(rootPackage, null, 2)}\n`);

  if (features.includes("drizzle")) {
    const readmePath = join(destination, "README.md");
    const authDocs = features.includes("auth")
      ? "\n## Authentication\n\nA local `BETTER_AUTH_SECRET` was generated in `apps/web/.dev.vars`. The first deployment creates a separate production secret through Wrangler. The starter includes sign-up, sign-in, sign-out, session handling, and a protected `/api/me` endpoint.\n"
      : "";
    const databaseDocs = database === "postgres"
      ? `PostgreSQL is connected to the Worker through Cloudflare Hyperdrive. Copy \`packages/db/.env.example\` to \`packages/db/.env\` and set the direct \`DATABASE_URL\` used by Drizzle Kit and local development. Create a Hyperdrive configuration in Cloudflare, then replace \`<YOUR_HYPERDRIVE_ID>\` in \`apps/web/wrangler.jsonc\`.\n\nUse \`${runPrefix} db:generate\` after changing the schema and \`${runPrefix} db:migrate\` to apply migrations. Development and deployment run migrations automatically. Never commit the database URL.\n`
      : `D1 migrations live in \`packages/db/migrations\`. Use \`${runPrefix} db:generate\` after changing the Drizzle schema. Local migrations run automatically before development; use \`${runPrefix} db:migrate:remote\` to apply them manually in production.\n`;
    await writeFile(readmePath, `${await readFile(readmePath, "utf8")}\n## Database\n\n${databaseDocs}${authDocs}`);
  }

  if (features.includes("auth")) {
    await writeFile(join(destination, "apps/web/.dev.vars"), `BETTER_AUTH_SECRET=${randomBytes(32).toString("hex")}\n`);
  }

  if (install) await run(packageManager, ["install"], destination);
  return destination;
}

function showHelp() {
  console.log(`create-y3-stack [name] [options]\n\n  --features=none|drizzle|drizzle,auth\n  --database=d1|postgres\n  --package-manager=pnpm|bun\n  --no-install\n  -y, --yes\n  -h, --help`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) return showHelp();
  p.intro(pc.bgBlue(pc.white(" create-y3-stack ")));

  let name = options.name;
  if (!name) {
    if (options.yes) name = "my-y3-app";
    else name = await p.text({ message: "What is your project called?", placeholder: "my-y3-app", validate: validateName });
  }
  if (p.isCancel(name)) return p.cancel("Project creation cancelled.");
  const nameError = validateName(name);
  if (nameError) throw new Error(nameError);

  let packageManager = options.packageManager ?? detectPackageManager();
  if (!packageManager) {
    packageManager = options.yes ? "pnpm" : await p.select({
      message: "Which package manager do you want to use?",
      initialValue: "pnpm",
      options: [
        { value: "pnpm", label: "pnpm" },
        { value: "bun", label: "Bun" },
      ],
    });
  }
  if (p.isCancel(packageManager)) return p.cancel("Project creation cancelled.");
  if (!["pnpm", "bun"].includes(packageManager)) throw new Error("Package manager must be pnpm or bun.");

  let features = normalizeFeatures(options.features);
  if (!features) {
    features = options.yes ? ["drizzle", "auth"] : await p.multiselect({
      message: "Which features do you want to include?",
      initialValues: ["drizzle", "auth"],
      required: false,
      options: [
        { value: "drizzle", label: "Drizzle ORM", hint: "database and migrations" },
        { value: "auth", label: "Better Auth", hint: "includes Drizzle ORM" },
      ],
    });
    if (p.isCancel(features)) return p.cancel("Project creation cancelled.");
    features = normalizeFeatures(features.join(","));
  }

  let database = normalizeDatabase(options.database, features);
  if (features.includes("drizzle") && options.database === undefined && !options.yes) {
    database = await p.select({
      message: "Which database do you want to use?",
      initialValue: "d1",
      options: [
        { value: "d1", label: "SQLite (Cloudflare D1)", hint: "serverless and managed by Cloudflare" },
        { value: "postgres", label: "PostgreSQL", hint: "connected through Cloudflare Hyperdrive" },
      ],
    });
    if (p.isCancel(database)) return p.cancel("Project creation cancelled.");
  }

  const spinner = p.spinner();
  spinner.start("Creating your project");
  const destination = await scaffold({ name, packageManager, features, database, install: options.install });
  spinner.stop("Project created");
  const command = packageManager === "bun" ? "bun run" : "pnpm";
  p.note(`cd ${name}\n${command} dev\n\nDeploy when you are ready:\n${command} deploy`, "Next steps");
  p.outro(pc.green(`Y3 is ready at ${destination}`));
}

if (isEntrypoint()) {
  main().catch((error) => {
    p.cancel(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
