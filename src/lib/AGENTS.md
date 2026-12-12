# src/lib rules
- Admin sessions always belong to a staff account: the passcode never signs anyone in without an active admin phone, and sessions without a staff id are refused, so every admin can be audited and switched off.
- Sign-in codes are never cancelled by a new request; any unused, unexpired code for the phone is accepted and a wrong guess counts against all of them, so one person cannot cancel another's code.
- Supplier inventory views (dashboard, alerts, analytics, forecasts, notices) go through the shared product-scope helper, so suppliers only ever get figures for their own categories.
