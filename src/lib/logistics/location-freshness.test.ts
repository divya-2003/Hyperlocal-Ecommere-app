import {expect,it} from "vitest";
import {isFreshGpsObservation} from "./location-freshness";
it("new GPS observations are fresh",()=>expect(isFreshGpsObservation(1000000,1005000)).toBe(true));
it("replaying a lost GPS observation never makes it fresh",()=>expect(isFreshGpsObservation(1000000,1100000)).toBe(false));
it("invalid or far-future timestamps are not live GPS",()=>{expect(isFreshGpsObservation(NaN,1000000)).toBe(false);expect(isFreshGpsObservation(1100000,1000000)).toBe(false);});
