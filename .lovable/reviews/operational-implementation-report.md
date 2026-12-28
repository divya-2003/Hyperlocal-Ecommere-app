# Kartogo operational implementation report

## 1. Modules delivered
- Catalogue/inventory: database-backed identity and prices, available stock projections, atomic reserve/commit/release, warehouse-conversion guards, order-item stock reconciliation, product metadata/activation, stock movement history and CSV tools.
- Delivery: eligible persisted offers, acceptance rechecks, cross-grocery/food/ride occupancy guards, break/resume controls, observation-timestamp GPS freshness, real rider/pickup/drop maps and operational filters/counts.
- Partner Studio: reused product inventory for retail/furniture/electronics, a separate product-order workflow, existing service appointments/professionals/reviews/profile, exact operational performance counts. Restaurants retain the existing kitchen/menu/order portal.
- Founder/admin: Indian-calendar period counts, multi-source order monitoring, source-specific details/timelines, operational alert history/current issue counts, customer profiles/history/existing marketing consent and operational summaries in reports.
- Notifications: existing FCM/history infrastructure, event/movement identities, purchase/manual stock-cycle deduplication and atomic in-app admin notices. Existing rider subscription is scoped; authenticated refresh remains the fallback.

This is a supported operational foundation, not a claim that every requested workflow or acceptance case is complete.

## 2. Existing screens and services reused
ItemEditor, supplier catalogue and Warehouse/WIMS screens; inventory reservations/transactions; DriverDispatchPanel and driver location/dispatch hooks; existing trip claims and stop ordering; Google Maps navigation/directions; existing Partner Studio inventory, services, appointments, availability, professionals, enquiries, customers, reviews and profile; kitchen portal and kitchen_dishes; existing admin orders, bookings, food/rides, print, customers, delivery, alerts and reports; notification preferences/history and FCM delivery.

## 3. New presentation pieces
OperationalMap, OperationalOverview, OperationalOrderMonitor with order detail/timeline disclosure, OperationalNotices, CustomerRecordsPanel, and the product-orders page inside the existing Partner Studio. No second admin or seller portal was created.

## 4. Database changes
Sixteen additive/corrective migrations, 0016 through 0031, were applied to the current shared Lovable Cloud instance.
- One new table: catalog_stock_reservations, private to existing server operations.
- Extended catalog_items and inventory_items for product identity, activation, stock counters, store association, low-stock and batch/expiry metadata.
- Extended mp_listings with reserved/sold counters and mp_inventory_movements with reservation state, preserving its existing available-stock convention.
- Extended inventory_notifications with source_key and notifications with event_key.
- Added catalog_stock_projection and admin_operational_order_index read views.
- Added or corrected stock adjustment/lifecycle/reconciliation, product-and-stock save, pickup ownership, dispatch/acceptance/occupancy guards, operational aggregate functions and notice triggers. Reservation/event identities and appropriate lookup indexes were added.
- Existing app_orders, service_orders, mp_bookings, partner_applications and inventory_alerts receive stock/assignment/operational-notice triggers. Existing records are preserved.

Existing authentication, OTP, session management, existing RLS policies, financial ledgers, payment integrations, wallet implementation, commissions and settlements were not redesigned. The existing substitution wallet call and calculation remain; stock/order save failure is now checked before it runs.

## 5. Edge Functions
No Edge Function was added or modified. App-internal operations use this project's existing TanStack server-function architecture; there is no additional backend or paid notification provider.

## 6. Workflows improved
Repeated stock requests no longer double-reserve/commit/release. Stock cannot switch ledgers while held. Replacements and removed order lines reconcile holds atomically and failure leaves the original order intact. Offers and acceptance reject stale, offline, break or occupied riders. GPS errors/stale observations cannot perpetually refresh an obsolete location. Operational event retries and manual/purchase stock notices share identities. Monitoring keeps original status workflows and counts all matching rows rather than capped lists.

## 7. Verification
- Final suite: 239 tests passed; 10 existing WhatsApp integration tests skipped.
- Automatic build/type checks: build OK after the required package change and operational edits.
- Rollback-only database contracts passed for catalogue reserve idempotency, oversell rejection, conversion blocking, substitution reconciliation/failure rollback, cancellation and correct-product completion; marketplace reserve/release/commit; offers, duplicate offers, stale/busy acceptance rejection, eligible acceptance, active-duty restrictions and notification event uniqueness. No fixtures, live orders or charges were retained.
- Public browser checks passed for warehouse-backed Camphor Cubes availability and ₹35 price, guest cart addition, current Yippee price ₹16, uncounted stock remaining unavailable, Categories/markets at 320/392/1280px, and Food/Rides routes.
- The direct signed-out admin redirect assertion failed: the existing SSR guard lets the admin shell render on direct entry without a token. This was not changed because sign-in architecture is explicitly postponed. Signed-in operational screens were not represented as verified.

## 8. Outstanding limitations
- Legacy supplier warehouse access is category-scoped, not market-owner-scoped. Tightening that requires the expressly postponed permissions upgrade; Partner Studio marketplace ownership continues to use existing linked supplier phones.
- Dedicated healthcare/pharmacy workflows, real medical provider records, full restaurant-in-Studio integration and multi-batch inventory are not complete. No salon workflow or invented provider was substituted for healthcare.
- Customer/rider/supplier/admin end-to-end journeys, real phone GPS and push receipt, real CSV file downloads in those signed-in portals and concurrency load testing were not exercised.
- Full private realtime delivery cannot be claimed under the current unchanged sign-in/policy model; authenticated refresh fallback is retained.
- Non-marketplace order detail has recorded creation/latest status, not an invented full timeline. Some legacy detailed reports retain their existing limits; new operational aggregates are exact.
- Already-applied migration 0017 has a p7-specific rollback test. Current Cloud application succeeded; replay on another dataset remains unverified, and applied migration history was not rewritten.

## 9. Future work
Complete the held provider/ownership/realtime foundations only when their required business data and postponed permissions/authentication scope are supplied. Verify real operational accounts/devices and signed-in CSV downloads before considering the entire acceptance checklist complete. Payments, wallet upgrades, commissions, settlements, accounting and privacy remain reserved for their separate future phase.
