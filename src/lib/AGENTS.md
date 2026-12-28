# src/lib rules
- Admin sessions always belong to a staff account: the passcode never signs anyone in without an active admin phone, and sessions without a staff id are refused, so every admin can be audited and switched off.
- Sign-in codes are never cancelled by a new request; any unused, unexpired code for the phone is accepted and a wrong guess counts against all of them, so one person cannot cancel another's code.
- Supplier inventory views (dashboard, alerts, analytics, forecasts, notices) go through the shared product-scope helper, so suppliers only ever get figures for their own categories.

## Operational storage and reporting
- Catalogue identity/prices come from database records; availability uses the stock projection, and warehouse conversion is refused while catalogue holds exist, so the two stock ledgers cannot expose the same reserved unit.
- Order-item changes reconcile holds in the order transaction; terminal-status triggers own stock completion/release, so replacements and repeated requests cannot deduct a different product or deduct twice.
- Operational admin totals are SQL aggregates by source and Indian calendar period, separate from existing financial reports and type-specific status actions, so capped lists never become business totals.
- Operational notifications share stable movement/event identities in existing history; history failure stops sending, so retries and manual/purchase paths cannot produce unrecorded duplicate pushes.
