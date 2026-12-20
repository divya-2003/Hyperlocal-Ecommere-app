import {expect,it} from "vitest";
import {operationalPeriodBounds} from "./operational-period";
it("today uses India's day, not the worker timezone",()=>expect(operationalPeriodBounds("today",new Date("2026-12-17T23:00:00Z"))).toEqual({start:"2026-12-17T18:30:00.000Z",end:"2026-12-18T18:30:00.000Z"}));
it("week starts Monday in India",()=>expect(operationalPeriodBounds("week",new Date("2026-12-17T08:00Z"))).toEqual({start:"2026-12-13T18:30:00.000Z",end:"2026-12-20T18:30:00.000Z"}));
it("month handles leap February",()=>expect(operationalPeriodBounds("month",new Date("2024-02-20T08:00Z"))).toEqual({start:"2024-01-31T18:30:00.000Z",end:"2024-02-29T18:30:00.000Z"}));
it("all time has no arbitrary cut-off",()=>expect(operationalPeriodBounds("all")).toEqual({}));
