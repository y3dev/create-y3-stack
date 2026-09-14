import { describe, expect, it } from "vitest";
import app from "./index";

describe("API", () => {
  it("responds to the health check", async () => {
    const response = await app.request("http://localhost/api/health");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, runtime: "cloudflare-workers" });
  });

  it("returns JSON for unknown API routes", async () => {
    const response = await app.request("http://localhost/api/missing");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});
