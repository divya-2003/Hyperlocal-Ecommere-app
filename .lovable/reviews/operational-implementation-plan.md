# Kartogo operational implementation plan

## Inspection findings
Existing catalogue editing, warehouse stock, reservations, stock alerts, purchase orders and movement history are present. Checkout reads a separate static price map and omits supplier-added IDs. Customer discovery merges bundled stock with database records. Only one per-store inventory record exists; the seven pre-existing catalogue records differ from the bundled list. Reservations formerly skipped items with no warehouse record. Completion also performed a separate non-idempotent catalogue decrement.

Delivery already has an enum lifecycle, per-driver dispatch panel, atomic trip claims, reservation-derived pickup resolution, location watcher, arrival geofences and customer/admin tracking. Tracking needs duty-state guards and stationary heartbeats. Trips already prevent duplicate occupancy; preserve them and existing OTP verification.

Partner Studio already provides inventory, services, appointments, availability, enquiries, professionals, customers, notices, reviews, reports and profile screens. It distinguishes furniture and generic services, excludes retail, and supplies salon appointment defaults to non-furniture businesses. Restaurants use the existing kitchen portal and database menu. There are no healthcare partners among the 11 existing marketplace partners. Only one Studio partner has a linked supplier phone.

Admin already has order, booking, food/ride, print, customer, application, partner, delivery, inventory, alert and report screens. The home dashboard mixes operational figures with financial estimates. Operational counts use the host's day boundary and silently turn query failures into zero; improve scoped operational counts without touching financial logic.

Existing push, notifications, inventory bell history, logs and subscriptions should be reused. App-internal calls use TanStack server functions rather than adding new Edge Functions.

## Ordered work
1. Finish catalogue/inventory: database-only identity/prices; retain bundled media only. Verify migrated stock rather than assuming counts. Extend existing product fields, stock metadata and CSV tools. Serialize reservations per order and inventory row; validate every product; make completion/cancellation transactional and idempotent. Test without placing or paying for an order.
2. Delivery: retain existing atomic trip dispatch and pickup ownership; enforce duty/occupancy invariants and GPS heartbeat behavior. Verify active delivery tracking and operational monitoring without fabricated distance or fare data.
3. Studio: reuse current pages with business-specific capabilities and labels. Preserve restaurant menu/order portal rather than forcing warehouse stock on it. Avoid medical defaults; show only registered services and supported appointment types. Reuse existing reports.
4. Admin: add exact operational counts with IST Today/Week/Month/All-time periods, and improve existing monitoring with type-specific links/statuses and truthful errors. Leave existing financial/payment/permission systems untouched.
5. Notifications: reuse existing dedupe/history, server event hooks and realtime; add only missing operational events where recipient ownership and idempotency can be verified.
6. Tests/report: focused stock/lifecycle/business-capability/period tests plus regression suite and browser checks. State which signed-in workflows could not be exercised. Document additive migrations and limitations.

## Technical constraints
No new backend, auth system, RLS rewrites, payment integration, settlement logic or fictional business data. New private inventory records are server-managed. No destructive migration. All changes reuse existing server verification. Integration tests must not alter real orders, send unsolicited notifications or create charges.
