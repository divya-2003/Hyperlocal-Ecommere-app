# Roadmap

## Dependency security updates
- [x] Apply scanner fixes for jspdf, @cloudflare/vite-plugin and @lovable.dev/ai-gateway: DOMPurify 3.5.1 and all ws copies 8.23.1; @cloudflare/vite-plugin updated to first compatible fixed release 1.72.1. Clean dependency scan, automatic build OK, PDF generation passed, 187 tests passed (10 existing integration tests skipped).

## Product-page AI recommendations
- [x] Restore and verify “You may also like” using Lovable AI, live catalog validation and the existing database cache; mobile/desktop, related details and guest add-to-cart checked.

## WhatsApp Recommendations
- [x] Secure existing campaign database helpers and add dedicated admin permission
- [x] Build manual WhatsApp queue, product selection, confirmed sent/skip and separate customer consent
- [x] Verify eligibility, authorization, India-day limit, concurrency and signed-in UI flows

## Multi-stop trips and customer fixes
- [x] Implement persisted pickup-before-drop trips with safe side-by-side store batching
- [x] Connect automatic dispatch and rider stop actions
- [x] Restore previous-page Back from Events details
- [x] Reuse Home address selection at checkout
- [ ] Verify signed-in checkout and real rider trip end-to-end — needs an app customer/rider session and ready orders with known pickup stores
- [x] Website Firebase settings linked (see Oct 22 batch)

## Customer navigation fixes
- [x] Show full top-section labels and remove shortcut category rows
- [x] Stop home-header blinking during slow scrolling
- [x] Verify Clear all removes recent searches
- [x] Ensure bottom-section back navigation returns Home
- [x] Verify the requested flows on screen

## Dedicated home sections
- [x] Restrict Shop discovery and recommendations to Shop products
- [x] Show the food ordering and ride booking interfaces under their own tabs
- [x] Design separate Beauty, Home Services and Events discovery views
- [x] Test section boundaries and verify each home tab

- [x] Apply Kartogo opening/login branding and guest-first account flow
- [x] Add low-stock badges and enforce stock quantity limits
- [x] Send and record back-in-stock notifications with product deep links
- [x] Verify guest, stock, and notification flows across mobile and desktop

## Marketplace upgrade (products + services + bookings + events)
- [x] Marketplace data model (categories, partners, listings, staff, bookings, history, favorites, home sections) + seed + RLS
- [x] Shared types + server functions (listing, availability, booking w/ double-booking guard, quote, favorites, search)
- [x] Splash tagline, bottom nav (Home / Categories / Orders & Bookings / Account)
- [x] Home: "What are you looking for?" + configurable sections, new search placeholder
- [x] Categories page grouped + category listing pages (type-adaptive, search/filter/sort)
- [x] Partner profile, service detail + salon/home booking, furniture detail, event package + request/quote
- [x] Booking confirmation, booking detail + timeline + home service tracking
- [x] Orders & Bookings tabs, favorites, account menu, help & support, become a partner
- [x] Search includes services/stores/providers
- [x] Verify
- [x] Partner self-service portal for listings/staff/availability (admin manages bookings for now)
- [x] 30-min / same-day / next-day choice inside the grocery checkout (existing Quick/Standard + slots kept)

## Oct 5 batch
- [x] Partner bookings page (to confirm / ongoing / today / cancelled)
- [x] Rider portal: food & ride requests, accept, status updates, live location
- [x] Ride-to-store after showroom visit
- [x] Order placed / Service booked / Visit booked labels
- [x] Top section bar (Shop, Food, Rides, Beauty & Wellness, Home Services, Events)
- [x] Admin Food & rides view
- [x] Seller AI insights for services
- [x] Admin search across all pages + side menu
- [x] Automatic "Allow notifications" prompt after login
- [x] Web push keys linked

## Oct 21 batch
- [x] Merge admin Delivery and Live logistics into one page
- [x] Admin Feedback shows delivery partner feedback
- [x] Product share window with a public link and WhatsApp/Telegram/Message/Facebook/X

## Oct 22 batch
- [x] Remove the Refresh button from admin Push notifications
- [x] Keep customer, seller, rider, printer and admin accounts signed in (year-long sessions, silent renewal, restore after storage wipe)
- [x] Link Firebase with web push settings and fix device registration waiting for the notification worker
- [ ] Confirm a real phone receives a push — needs the user to turn on notifications on the published app or Android app

## Oct 23 batch
- [x] Full-page login only when a guest taps Add to cart or Wishlist
- [x] Add Clothes category to Shop
- [x] Shop section categories as a compact icon row (like the reference)
- [x] Show Combos and Pharmacy in Shop
- [x] Remove the search bar inside the Food section
- [x] Hide the section top bar on sub-pages everywhere
- [x] Logout from Profile returns to the first-open Home page
- [x] Remove the Order tracking…Stock alerts cards from guest Profile
- [x] Seller account asks for basic + business details (location, GSTIN, FSSAI…); drop favourites/addresses mentions
- [x] Sub-admin usage analytics (incl. login/logout) replacing the admin login audit

## Oct 24 batch
- [x] Seller and delivery portals: three-line menu holding the portal pages plus "Shop as a customer"; analysis shown first; Profile links back to the portal
- [x] Unserviceable page fits one screen with "Go to standard delivery" under the request button
- [x] Single scrollable cart (items, savings zone, price details) with a fixed total bar
- [ ] Check the seller/delivery menus with a real partner login — needs a partner session

## Oct 26 batch
- [x] Sellers must add description, photos and expiry date for products; description and photos for services
- [x] Seller details on customer product pages; provider details on service pages
- [x] Photo space on each restaurant page
- [x] Ride start code (customer → driver at pickup) and fare-collection step at destination, shown to both sides
- [x] Guest Profile page: Account Settings, Earn with Kartogo, Feedback & Information
- [ ] Test a real ride end-to-end with a rider and customer account — needs both sessions

## Oct 28 batch
- [x] Partners/sellers/admins always reopen on their own portal
- [x] Shop: no Quick/Standard buttons; one list, each product once, Quick tag in Quick areas
- [x] Mobile section cards are wide horizontal cards
- [x] Shop category bar fits all categories without sideways scrolling
- [x] Admin top bar matches the seller portal
- [ ] Check admin and seller top bars while signed in — needs a real admin/seller session

## Oct 30 batch
- [x] Admin can switch Quick delivery on/off and set delivery time per area and per map point (coordinates + radius)
- [x] Push notifications for order/booking placed and cancelled (grocery, bookings, food, rides)
- [ ] Confirm the new pushes arrive on a real phone — needs a device with notifications turned on
- [x] Empty-square select box on each cart product; only ticked items go to checkout

## Nov 1 batch
- [x] Top section pills: equal outer size regardless of label length
- [x] "You may also like" on product pages, picked by Lovable AI from the catalog
- [x] Finish/verify Oct 30 batch (admin Quick areas page signed in)
- [x] Language picker on customer/seller/rider/printer profile pages (not admin); full Telugu, Hindi, Tamil + more, alphabetical
- [x] Never auto-switch between accounts; detect the right portal fast without flashing other accounts
- [x] Mobile login: keyboard must not close (compact layout)
- [x] Shop by category: one non-scrolling row on every layout
- [x] ADD on every shop-by-category product lands in the cart (like groceries)
- [x] Page scroll works with finger/cursor over Coupons & offers and sideways photo strips; audit all portals
- [x] Tapping anywhere on a product card opens the product page
- [x] Bottom bar on every customer page except payment
- [x] "Back to dashboard" for admins browsing the customer side
- [x] Remove only the back button from the admin page
- [x] Morning AI briefing written daily at 7 AM and shown on the admin dashboard
- [ ] Email the morning briefing — needs the sender email domain set up and the address to send it to
- [x] Booking reminders in the customer's device calendar

## Nov 4 batch
- [ ] Community/forum/directory outreach list with a drafted post per place
- [ ] Real SMS + push reaching real phones for customers and sellers
- [ ] Kitchen portal: see food orders, print tickets, mark ready
- [ ] Shopify for catalog, cart, checkout and orders
- [ ] Seller manual inventory: category picked automatically from the product name

## Nov 9 batch
- [x] Cart: Move to wishlist beside Remove for every cart line (incl. local-store items)
- [x] Checkout: drop the promo/payment-split clutter; totals include every product (no ₹0)
- [x] Logout from any page → signed-out Home; cart/wishlist cleared on logout; per-account cart saved and merged with guest cart on login
- [x] Signed-out Home: delivery time under the location on the left
- [x] Kitchen portal: menu management (add/edit dishes, see all dish details), shared top bar with customer view
- [x] Push: ask notification permission on a tap on every page/portal; fix missing history columns

## Nov 12 batch
- [x] Remove the number badge on the Home Wishlist button
- [x] Scrollable Shop category bar (no heading, equal icons, one-line names)
- [x] Partner markets: kitchens shown in the same card style as marts
- [x] Hide 1st/2nd/3rd pick and "Top picks" labels from shoppers
- [x] Partner Studio (furniture seller + service provider dashboards, appointment engine, enquiries, admin view) per uploaded spec
- [ ] Verify the admin Partner Studio page signed in — needs the admin passcode
- [x] Assign 9849078098 to Comfort Furniture House and verify Studio login

## Nov 19 batch
- [x] Profile "Log In" lands on the Home page of that login
- [x] Remove "Shop as a customer" from every portal menu
- [x] Remove the "Detect my location automatically" box under the address search
- [x] Home category icons ≤ half an inch
- [x] Checkout addresses look like saved addresses (label, Quick available / Standard only); picking one switches Quick/Standard
- [x] Back from a store/category opened on Home returns to Home
- [x] Home delivery minutes only where Quick delivery reaches
- [x] Remove the "Customer app" buttons from the admin "Open other portals" page

## Nov 21 batch
- [x] Sold-out card button reads "WILL BE NOTIFIED" at the same size
- [x] Remove product page path text on phone and tablet
- [x] Laptop product page: path on top, photo grid left, price/delivery/seller and Add to cart + Buy now right
- [x] Admin dashboard shows sold-out items with low stock; inventory filters by stock number
- [x] Category pages use the full page width on every screen size

## Section-wise customer interface redesign
- [x] Inspect customer pages, reusable controls and supported data
- [x] Establish independent section top/bottom navigation without changing SectionBar
- [x] Redesign Shop discovery and existing shopping pages
- [x] Redesign Food discovery, menus and food basket presentation
- [x] Redesign Rides with map-first booking presentation
- [x] Redesign Health with truthful provider/category states
- [x] Redesign Beauty, Home Services and Events using existing listings/bookings
- [x] Audit section switching, navigation, customer routes and mobile/tablet/desktop layouts
- [x] Report missing data/functions and unverified signed-in/payment journeys

- [ ] Verify signed-in checkout, payment settlement, confirmed service/event booking and rider dispatch — existing customer/rider phone sessions are unavailable; the temporary auth test user does not supply those sessions.

## Customer bar placement updates
- [x] Move location into the pictured brand area across customer sections; replace header cart with cash total, remove bottom cart, move partner stores beside search and hide unsupported-location product text.
- [x] Verify mobile/desktop section switching and location picker.

## Remove Kartogo Print from Home
- [x] Remove the Home Print Store link; confirm there is no corresponding catalog or Home-section database entry.
- [x] Delete the completed print-job record after explicit confirmation.
- [x] Verify Home no longer displays Kartogo Print.

## Home market access, Rides alignment and search refresh
- [x] Open partnered markets directly from both Home store links without category content.
- [x] Keep ride options, long places and fares aligned within mobile widths.
- [x] Refresh section-scoped colours and add fixed-prefix sliding search suggestions with pause and reduced-motion support.
- [x] Verify mobile/desktop navigation, search and Rides presentation.

## Rides long-address overflow correction
- [x] Constrain the pickup/drop grid and map; reproduced the long GPS address widening a 392px viewport to 609px, then verified Home Rides and the dedicated page at 320, 392, 430, 768 and 1280px with destination and vehicle selection, no horizontal overflow or runtime errors; 10 navigation tests passed.
- [x] Security review fixes: admin sessions tied to staff accounts, supplier views limited to own categories, sign-in codes, referral field, marketplace visibility, rider offers.

## Search, markets, checkout and address updates
- [x] Replace sliding search suggestions with quoted typewriter text and remove play/pause.
- [x] Open markets first on Categories while keeping all existing categories.
- [x] Verify mobile checkout at 320, 392, 768 and 1198px; summary day follows the selected delivery speed. Presentation stress-tested with local test state, no order submitted.
- [x] Verify the full Add new address form, validation, real area check, saving and default address after reload as a guest; 20 focused tests passed.

## High-priority core system implementation
- [x] Phase 0: Inspect existing modules/data and prepare the reuse-first implementation plan.
- [x] Phase 1 supported work: database catalogue/prices, physical-minus-reserved projection, atomic reserve/commit/release, order-edit reconciliation, conversion guards, stock metadata and CSV tools. Verified with rollback-only contracts and public product/cart checks.
- [x] Phase 2 supported work: eligible offers/acceptance, cross-order occupancy, break/resume, observed-time GPS freshness, real tracking/rider maps, delivery filters and recorded-promise delay counts. Verified SQL offer/acceptance contracts and focused tests; real-device trip remains below.
- [x] Phase 3 supported work: reuse retail/furniture inventory and separate product orders, existing service appointments and existing kitchen/menu portal; exact operational performance counts.
- [x] Phase 4 supported work: IST Today/Week/Month/All-time operational overview, multi-source order monitoring/details, alerts inbox/current counts, customer profiles/history/consent, operational summaries in existing reports.
- [x] Phase 5 supported work: stable operational notification/event identities, stock-cycle deduplication, atomic admin notice triggers and rider-scoped existing realtime subscription with authenticated polling fallback. No new public realtime access or policy changes.
- [x] Independent review and fixes: ledger conversion, substitution stock, stale GPS replay, acceptance eligibility and purchase-driven stock notification identity.
- [x] Verification: rollback-only catalogue/substitution/cancellation/dispatch/notification contracts; public prices/warehouse availability/guest cart, Categories at 320/392/1280px, Food and Rides. No live order/payment submitted.
- [ ] Full signed-in integration acceptance and real phone push — requires existing customer/seller/rider/admin app sessions and a notification-enabled device; no permissions or login architecture will be changed for testing.
- [ ] Owner-scoped legacy supplier warehouse imports — blocked by the deliberately unchanged category-based permission model; retain for the permissions upgrade.
- [ ] Dedicated healthcare workflows and real provider records; full restaurant-in-Studio integration; multi-batch inventory — not supplied by the present business model/workflows, and no generic medical substitute is introduced.
- [ ] Historical migration 0017 replay on a different catalogue — its already-applied rollback check names p7; applied migration history was not rewritten. Current shared Cloud applied successfully.
- [ ] Existing signed-out direct admin URL renders its shell — retained for the postponed sign-in phase; signed-in operational UI and permissions are not claimed verified.

## Unified management platform redesign (uploaded master document)
- [ ] Map requirements to existing portals and preserve postponed financial/auth systems
- [ ] Extend Grocery Seller navigation, product details, categories, stock and replenishment in Partner Studio
- [ ] Add safe batch receipts, FEFO stock allocation and expiry validation without duplicating ordering
- [ ] Add grouped persistent admin desktop sidebar and consistent management styling
- [ ] Add mobile-first rider Home / Orders / Earnings / History / Profile navigation
- [ ] Verify unit rules, database stock rollbacks, browser layouts and existing routes
- [ ] Enable the first real Grocery Seller — waiting for the business choice
- [ ] Document reused modules and remaining limitations
- [ ] Enable grocery tools for the existing Furniture Studio business without discarding furniture records — awaiting combined/grocery-only choice
