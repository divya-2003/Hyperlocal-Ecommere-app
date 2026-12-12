import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lockfile = readFileSync(new URL("../../bun.lock", import.meta.url), "utf8");

function lockedVersions(name: string): string[] {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`"(?:[^"\\n]+/)?${escaped}": \\["${escaped}@([0-9]+\\.[0-9]+\\.[0-9]+)"`, "g");
  return [...lockfile.matchAll(pattern)].map((match) => match[1] ?? "");
}

function expectFixed(name: string, minimum: string) {
  const versions = lockedVersions(name);
  expect(versions.length).toBeGreaterThan(0);
  const encode = (version: string) => version.split(".").reduce((total, part) => total * 100000 + Number(part), 0);
  for (const version of versions) expect(encode(version)).toBeGreaterThanOrEqual(encode(minimum));
}

describe("dependency security lockfile resolutions", () => {
  it("jspdf resolves DOMPurify 3.5.0 or later for both sanitization advisories", () => {
    expectFixed("dompurify", "3.5.0");
  });
  it("@cloudflare/vite-plugin resolves ws 8.23.0 or later", () => {
    expectFixed("ws", "8.23.0");
  });
  it("@lovable.dev/ai-gateway resolves ws 8.23.0 or later", () => {
    expectFixed("ws", "8.23.0");
  });
});