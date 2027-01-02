import { expect, it } from "vitest";
import { historyMatches, riderView } from "./rider-navigation";
it("rider navigation has a safe home default",()=>{expect(riderView("unknown")).toBe("home");expect(riderView("earnings")).toBe("earnings");});
it("history filters use Indian calendar dates",()=>{expect(historyMatches("2026-12-31T19:00:00Z","today","2027-01-01")).toBe(true);expect(historyMatches("2026-12-31T10:00:00Z","yesterday","2027-01-01")).toBe(true);expect(historyMatches("2026-12-27T10:00:00Z","week","2027-01-01")).toBe(false);expect(historyMatches("2026-12-28T10:00:00Z","week","2027-01-01")).toBe(true);expect(historyMatches("2026-12-31T10:00:00Z","custom","2027-01-01","2026-12-01","2026-12-30")).toBe(false);});
