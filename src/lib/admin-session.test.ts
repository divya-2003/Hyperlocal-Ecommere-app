import { beforeAll, describe, expect, it } from "vitest";

describe("admin sessions", () => {
  beforeAll(() => {
    process.env["ADMIN_SESSION_SECRET"] = "test-admin-secret";
  });

  it("refuses a passcode-only session that belongs to no staff account", async () => {
    const { issueAdminToken } = await import("./auth-tokens.server");
    const { resolveAccess, isActiveAdmin, requireActiveAdmin } = await import("./admin-session.server");
    const token = issueAdminToken();
    expect(await resolveAccess(token)).toMatchObject({ valid: false, isSuperAdmin: false });
    expect(await isActiveAdmin(token)).toBe(false);
    await expect(requireActiveAdmin(token)).rejects.toThrow("Admin authorization required");
  });
});
