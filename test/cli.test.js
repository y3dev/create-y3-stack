import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { detectPackageManager, isEntrypoint, normalizeDatabase, normalizeFeatures, parseArgs, scaffold, validateName } from "../src/index.js";

test("detects pnpm and Bun from the user agent", () => {
  assert.equal(detectPackageManager("pnpm/10.0.0 npm/? node/v22"), "pnpm");
  assert.equal(detectPackageManager("bun/1.2.0 npm/? node/v22"), "bun");
  assert.equal(detectPackageManager("npm/11.0.0 node/v22"), undefined);
});

test("Better Auth includes Drizzle", () => {
  assert.deepEqual(normalizeFeatures("auth"), ["drizzle", "auth"]);
  assert.deepEqual(normalizeFeatures("none"), []);
  assert.throws(() => normalizeFeatures("prisma"), /Unknown features/);
});

test("normalizes the selected database", () => {
  assert.equal(normalizeDatabase(undefined, ["drizzle"]), "d1");
  assert.equal(normalizeDatabase("sqlite", ["drizzle"]), "d1");
  assert.equal(normalizeDatabase("postgres", ["drizzle", "auth"]), "postgres");
  assert.equal(normalizeDatabase(undefined, []), undefined);
  assert.throws(() => normalizeDatabase("mysql", ["drizzle"]), /d1 or postgres/);
  assert.throws(() => normalizeDatabase("postgres", []), /only be used/);
});

test("parses non-interactive options", () => {
  assert.deepEqual(parseArgs(["acme", "--package-manager=bun", "--features", "drizzle", "--database=postgres", "--no-install"]), {
    name: "acme",
    packageManager: "bun",
    features: "drizzle",
    database: "postgres",
    install: false,
    yes: false,
  });
});

test("validates package names", () => {
  assert.equal(validateName("my-app"), undefined);
  assert.match(validateName("My App"), /lowercase/);
});

test("recognizes the CLI when launched through a symlink", async () => {
  const root = await mkdtemp(join(tmpdir(), "y3-bin-"));
  const modulePath = join(process.cwd(), "src/index.js");
  const binPath = join(root, "create-y3-stack");
  await symlink(modulePath, binPath);
  assert.equal(isEntrypoint(binPath, modulePath), true);
});

test("generates only the selected features", async () => {
  const root = await mkdtemp(join(tmpdir(), "y3-test-"));
  await scaffold({ name: "base-app", packageManager: "pnpm", features: [], install: false, cwd: root });
  assert.deepEqual((await readdir(join(root, "base-app/packages"))).sort(), []);

  await scaffold({ name: "auth-app", packageManager: "bun", features: ["drizzle", "auth"], database: "d1", install: false, cwd: root });
  const manifest = JSON.parse(await readFile(join(root, "auth-app/y3.config.json"), "utf8"));
  assert.deepEqual(manifest, { packageManager: "bun", features: ["drizzle", "auth"], database: "d1" });
  assert.match(await readFile(join(root, "auth-app/apps/api/src/index.ts"), "utf8"), /\.handler\(c\.req\.raw\)/);
});

test("generates every feature and package-manager combination", async () => {
  const root = await mkdtemp(join(tmpdir(), "y3-matrix-"));
  const combinations = [
    { features: [], database: undefined, label: "base" },
    { features: ["drizzle"], database: "d1", label: "drizzle-d1" },
    { features: ["drizzle"], database: "postgres", label: "drizzle-postgres" },
    { features: ["drizzle", "auth"], database: "d1", label: "auth-d1" },
    { features: ["drizzle", "auth"], database: "postgres", label: "auth-postgres" },
  ];
  for (const packageManager of ["pnpm", "bun"]) {
    for (const combination of combinations) {
      const name = `${combination.label}-${packageManager}`;
      await scaffold({ name, packageManager, features: combination.features, database: combination.database, install: false, cwd: root });
      const manifest = JSON.parse(await readFile(join(root, name, "y3.config.json"), "utf8"));
      const expected = { packageManager, features: combination.features };
      if (combination.database) expected.database = combination.database;
      assert.deepEqual(manifest, expected);
      const workspaces = (await readdir(join(root, name, "packages"))).sort();
      assert.deepEqual(workspaces, combination.label === "base" ? [] : combination.label.startsWith("drizzle") ? ["db"] : ["auth", "db"]);

      if (combination.database) {
        const wrangler = await readFile(join(root, name, "apps/web/wrangler.jsonc"), "utf8");
        const api = await readFile(join(root, name, "apps/api/src/index.ts"), "utf8");
        const schema = await readFile(join(root, name, "packages/db/src/schema.ts"), "utf8");
        if (combination.database === "postgres") {
          assert.match(wrangler, /"hyperdrive"/);
          assert.match(api, /c\.env\.HYPERDRIVE\.connectionString/);
          assert.match(schema, /pgTable/);
          assert.match(await readFile(join(root, name, "packages/db/package.json"), "utf8"), /"pg"/);
          assert.match(await readFile(join(root, name, "apps/api/package.json"), "utf8"), /"pg"/);
          if (combination.features.includes("auth")) {
            assert.match(await readFile(join(root, name, "packages/auth/src/index.ts"), "utf8"), /provider: "pg"/);
          }
        } else {
          assert.match(wrangler, /"d1_databases"/);
          assert.match(api, /c\.env\.DB/);
          assert.match(schema, /sqliteTable/);
        }
      }
    }
  }
});

test("ships user-facing copy in English", async () => {
  const files = ["README.md", "src/index.js", "template/base/README.md", "template/base/apps/web/src/App.tsx"];
  const nonEnglishDiacritic = /[\u00e1\u00e9\u00ed\u00f3\u00fa\u00e3\u00f5\u00e7]/i;
  for (const file of files) assert.doesNotMatch(await readFile(file, "utf8"), nonEnglishDiacritic, file);
});
