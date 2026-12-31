# Platform redesign: inspected implementation map

The uploaded document starts with Part 2 (Grocery Seller); no separate Part 1 was supplied. It specifies Partner Studio, Founder/Admin and Delivery Partner experiences within the existing application.

## Existing implementations to reuse
- Partner Studio: supplier.studio layout, shared context/nav/UI, inventory editor, stock RPCs, product orders backed by mp_bookings, services, availability, appointments, enquiries, customers, reviews, reports, profile and notifications.
- Catalogue: mp_listings and catalog_items remain separate existing domains. Marketplace product orders reserve through mp_take_stock and settle through mp_booking_restock; warehouse products use the separate existing inventory ledger.
- Purchases: purchase_orders / purchase_order_items currently identify warehouse markets. Extend with an optional Studio partner owner, retaining legacy warehouse records and APIs.
- Admin: existing URLs, NAV permission checks, active-admin verification, usage tracking, operational SQL totals, morning briefing, reports and live logistics.
- Delivery: /delivery, DriverDispatchPanel, existing assignment offer/countdown, trip stops, GPS hook, RiderJobsPanel, own-order status actions, masked call, account card and earnings displays.
- Notifications: existing notifications table, FCM helpers and stable event identities.

## Missing work selected for this stage
- Explicit Grocery Seller classification and category-correct navigation; current retail badge incorrectly says Service provider.
- Grocery product metadata, dedicated categories/stock/replenishment pages.
- Batch receipts and expiry-safe FEFO allocation on the existing reservation lifecycle.
- Admin grouped desktop sidebar (current menu is hamburger-only).
- Rider primary bottom navigation / desktop sidebar / separate history and earnings views (currently orders and account only).

## Safety boundaries
Preserve customer routes, authentication, OTP, existing RLS/permissions, financial rules, payouts/commissions/accounting and the business model. New private inventory records are reachable only through existing signed seller server checks, with no public grants. Never migrate a business to Grocery Seller without its owner's choice. No invented metrics, seller profiles, purchase history or delivery distances.

## Verification
Unit tests for classification, FEFO/date rules and navigation grouping; database transactional rollback checks where credentials allow; browser layout checks at phone/tablet/desktop sizes; connected signed-in journeys only with approved existing sessions and real operational records. Report checks not exercised, rather than claim production acceptance.
