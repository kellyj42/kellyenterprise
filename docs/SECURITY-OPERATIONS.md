# Security and audit operations

## Authentication and session behavior

- `ke_session` is an HMAC-SHA256 signed token with a seven-day expiry. Its cookie is `httpOnly`, `SameSite=Lax`, and `Secure` in production. `AUTH_SECRET` must be set and at least 16 characters.
- Middleware validates token signature and expiry to gate page/API navigation. It is a coarse authentication gate; it does not consult the database.
- Server code must use `getSession()` (or an action helper that calls it) before reading or mutating protected data. `getSession()` verifies the token and then reloads the user. Missing, deleted, or inactive users are rejected; role, name, and email are taken from the current database row. Deactivation and role changes therefore take effect on the next server request, without waiting for token expiry.
- Server actions and API handlers are separate trust boundaries. A protected page layout or hidden UI control does not authorize a mutation. Each action must check the actor and any required role itself.
- Logout clears the browser cookie. It does not maintain a server-side token denylist; database user deactivation is the immediate account-wide revocation mechanism.

## Authorization boundaries

- Any authenticated, active user may use ordinary operational actions: point of sale, cash, expenses, inventory, purchasing, production, and product catalog actions. These actions require a current session but do not otherwise distinguish cashier and owner roles.
- Owner role is required for user management, system settings, the monitor API, and sale reversal. Those server-side handlers check the current active user and role. The owner-only controls in the UI are presentation only; the server checks are authoritative.
- Reports, accounting, and other authenticated application pages are available to any active user. Their current implementation is not a per-account or per-report permission system.
- Public paths are the login, login/logout endpoints, and health endpoint. `/api/monitor` separately requires an active owner. No other API route is currently defined.

## Audit coverage

Successful critical changes write an `AuditLog` record in the same database transaction as the mutation where the operation is transactional. Covered events include sale completion/reversal, expenses, purchases and supplier payments, stock adjustments and stocktakes, production batches and recipe versions, cash session open/movements/reconciliation, user creation/role/status/deletion, product/category/inventory/supplier changes, and system setting changes. Failed credential checks are logged without storing the submitted email or password.

Audit details are intentionally limited to operational identifiers, changed values, and amounts needed for review. Do not put passwords, session tokens, or payment credentials in audit details. Idempotent retries that make no new mutation do not create a second success event.

## Operational review

- Review `AuditLog` entries for unusual login failures, user/role changes, reversals, stock changes, and owner cash movements.
- Restrict direct database access because application audit records are not tamper-proof against a database administrator.
- Preserve audit rows with business records during backup and restore. This project does not currently define a retention schedule, export workflow, or immutable external audit sink.
