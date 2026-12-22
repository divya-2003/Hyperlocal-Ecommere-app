import {expect,it} from "vitest";
import {notificationEventKey} from "./notification-identity";
it("retries of one stock-alert event use one identity",()=>expect(notificationEventKey({type:"BACK_IN_STOCK",stockAlertId:"alert-1"})).toBe("back-in-stock:alert-1"));
it("separate appointment events keep separate identities",()=>{expect(notificationEventKey({type:"BOOKING_RESCHEDULED",eventKey:"booking:1:version-a"})).not.toBe(notificationEventKey({type:"BOOKING_RESCHEDULED",eventKey:"booking:1:version-b"}));});
it("ordinary order notifications keep the legacy order/type guard",()=>expect(notificationEventKey({type:"ORDER_CONFIRMED"})).toBeNull());
