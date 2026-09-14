import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(root, "apps/web");
const config = JSON.parse(await readFile(resolve(root, "y3.config.json"), "utf8"));

function execute(command, args, { cwd = root, capture = false, allowFailure = false } = {}) {
  return new Promise((done, reject) => {
    const child = spawn(command, args, { cwd, stdio: capture ? ["inherit", "pipe", "inherit"] : "inherit" });
    let output = "";
    if (capture) child.stdout.on("data", (chunk) => { output += chunk; });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0 || allowFailure) done({ code, output });
      else reject(new Error(`${command} ${args.join(" ")} failed`));
    });
  });
}

function runRoot(script) {
  return config.packageManager === "bun" ? execute("bun", ["run", script]) : execute("pnpm", [script]);
}

function runInWeb(script) {
  return config.packageManager === "bun"
    ? execute("bun", ["run", "--cwd", "apps/web", script])
    : execute("pnpm", ["--dir", "apps/web", "run", script]);
}

function wrangler(args, options) {
  return config.packageManager === "bun"
    ? execute("bunx", ["wrangler", ...args], { cwd: web, ...options })
    : execute("pnpm", ["exec", "wrangler", ...args], { cwd: web, ...options });
}

console.log("\nY3 · validating the project\n");
await runRoot("typecheck");

const authStatus = await wrangler(["whoami"], { allowFailure: true });
if (authStatus.code !== 0) {
  console.log("\nY3 · signing in to Cloudflare\n");
  await wrangler(["login"]);
}

if (config.features.includes("drizzle")) {
  if (config.database === "postgres") {
    const workerConfig = JSON.parse(await readFile(resolve(web, "wrangler.jsonc"), "utf8"));
    const hyperdriveId = workerConfig.hyperdrive?.[0]?.id;
    if (!hyperdriveId || hyperdriveId.startsWith("<")) {
      throw new Error("Create a Cloudflare Hyperdrive configuration and replace <YOUR_HYPERDRIVE_ID> in apps/web/wrangler.jsonc before deploying.");
    }
    console.log("\nY3 · migrating PostgreSQL\n");
    await runRoot("db:migrate");
  } else {
    console.log("\nY3 · preparing the D1 database\n");
    const databaseName = `${JSON.parse(await readFile(resolve(root, "package.json"), "utf8")).name}-db`;
    const listed = await wrangler(["d1", "list", "--json"], { capture: true });
    const databases = JSON.parse(listed.output);
    let database = databases.find((item) => item.name === databaseName);
    if (!database) {
      await wrangler(["d1", "create", databaseName, "--binding", "DB", "--update-config"]);
      const workerConfig = JSON.parse(await readFile(resolve(web, "wrangler.jsonc"), "utf8"));
      database = workerConfig.d1_databases[0];
    }
    const databaseId = database.uuid ?? database.id ?? database.database_id;
    if (!databaseId) throw new Error("Wrangler did not return a D1 database ID.");

    const wranglerPath = resolve(web, "wrangler.jsonc");
    const workerConfig = JSON.parse(await readFile(wranglerPath, "utf8"));
    workerConfig.d1_databases[0].database_id = databaseId;
    await writeFile(wranglerPath, `${JSON.stringify(workerConfig, null, 2)}\n`);
    await runInWeb("db:migrate:remote");
  }
}

if (config.features.includes("auth")) {
  console.log("\nY3 · checking the Better Auth secret\n");
  const listed = await wrangler(["secret", "list", "--format", "json"], { capture: true, allowFailure: true });
  const secrets = listed.code === 0 ? JSON.parse(listed.output) : [];
  if (!secrets.some((secret) => secret.name === "BETTER_AUTH_SECRET")) await runInWeb("secret:put");
}

console.log("\nY3 · building and deploying\n");
await runInWeb("build");
await runInWeb("deploy:worker");
