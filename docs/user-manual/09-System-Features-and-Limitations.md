# 09 — System Features and Limitations

## How to read the status labels

- **IMPLEMENTED AND VERIFIED:** The feature was checked against its current database/code behavior or deployment state. This does not mean every business scenario has passed a live user acceptance test.
- **IMPLEMENTED BUT NOT VERIFIED:** Relevant page/action/schema exists, but this manual task did not run the end-to-end workflow with real users and representative data.
- **PARTIALLY IMPLEMENTED:** Some part is available, but a significant proposal or operational requirement is missing, summarized, heuristic, or restricted.
- **NOT IMPLEMENTED:** No usable current workflow/report was found in the inspected application.
- **CURRENTLY BROKEN:** The current application has an identified error blocking the feature. No persistent blocker was found at the time this manual was written; see the status notes below.

This is a source-backed operational classification, not a claim that the business data has been audited. Proposal requirements were compared with the repository, actual navigation and form labels, server actions, Prisma schema, and report queries. No live transactions were created for this guide.

## Core application feature status

| Feature | Status | What the current application does / limitation |
|---|---|---|
| Login and active-user check | IMPLEMENTED BUT NOT VERIFIED | Login uses an active account and a signed seven-day `ke_session`; server session reads reload user status/current role. No MFA, password reset/email recovery, or documented sign-in throttling workflow is present. |
| Roles and authorization | PARTIALLY IMPLEMENTED | Roles are OWNER, MANAGER, CASHIER. Owner-only server checks exist for Users, Settings, Monitor API, and sale reversal. Most operational mutations accept any active authenticated user, so manager/cashier separation is not comprehensive. |
| Dashboard | IMPLEMENTED BUT NOT VERIFIED | Shows today’s sales, ledger net profit, expenses and transaction count, cash session/cash activity, recent sales trend, inventory status, and recent activity. It is a current-day snapshot with limited recent rows, not a period-end statement. |
| Product catalog | IMPLEMENTED BUT NOT VERIFIED | Products can be created, edited, priced, categorized, activated/deactivated; new products create a zero-stock linked finished good; legacy products have a link action. No product price-history screen exists, although sale lines keep historical name/size/price snapshots. |
| Raw/finished inventory | IMPLEMENTED BUT NOT VERIFIED | Item creation, low-stock threshold, stock adjustments, physical stocktakes, movement history, current quantity, average unit cost, and product linkage are available. There is no multi-location warehouse/location workflow. |
| Recipe/BOM | IMPLEMENTED BUT NOT VERIFIED | Versioned recipe per product, output yield, raw-material list, unit checks, and notes. No formal approval/sign-off or recipe cost-change comparison report. |
| Production | IMPLEMENTED BUT NOT VERIFIED | Batch date, planned/actual output, damaged/rejected output, actual ingredient use, variance, costs, stock movements, and batch history. No food-safety, quality-control, supervisor approval, rework, or finished-goods expiration workflow is present. |
| Purchasing and suppliers | IMPLEMENTED BUT NOT VERIFIED | Supplier directory, purchase received into stock, unit costs, partial/full/no payment, later supplier payments, payment status, and recent purchase list. No purchase return/reversal or deletion workflow. |
| Expenses | IMPLEMENTED BUT NOT VERIFIED | Expense category, description, whole-UGX amount, payment method, optional reference, journal posting, recent history. No approval, budget, receipt upload, or expense edit/void workflow was found. |
| Cash session and reconciliation | IMPLEMENTED BUT NOT VERIFIED | One active session; opening float, cash movements, expected cash, actual count, closing discrepancy note, cash over/short entry, and recent closed sessions. Not all cash movement actions are owner-only in the server. |
| POS sales | IMPLEMENTED BUT NOT VERIFIED | Cart, available-stock validation, payment method, full total, cash received/change, receipt numbering, stock deduction, revenue/COGS posting. Current checkout does not support split tender or partial payment. |
| Sale receipt | IMPLEMENTED BUT NOT VERIFIED | Receipt view at `/pos/receipt/[saleId]`, linked from Recent sales, printable through the browser. No receipt email/SMS delivery workflow. |
| Sale reversal | IMPLEMENTED BUT NOT VERIFIED | Owner-only full reversal with required reason, linked reversal journals, status/history, stock restoration, and cash refund rules. No partial line refund, return-to-stock condition, or non-cash refund settlement workflow beyond ledger reversal. |
| General accounting ledger | PARTIALLY IMPLEMENTED | Chart of Accounts, posted journals, Trial Balance as-of date, selected-account General Ledger activity, and journal history exist. The G/L does not show a running balance per line; only the latest 30 journal entries are shown. Opening balances require separate review. |
| User administration | IMPLEMENTED BUT NOT VERIFIED | Owner can add users, edit name/email/role/active status/password, and remove eligible users; last active owner protections exist. No invite/email reset workflow. |
| Business settings | PARTIALLY IMPLEMENTED | Owner can toggle cash, bank transfer, MTN mobile money, Airtel mobile money, theme, and Monitor. Payment settings are locked while a cash session is open. Business identity, currency, timezone, receipt prefix/counter, starting capital, and chart setup are not configurable from this page. |
| Audit trail | IMPLEMENTED BUT NOT VERIFIED | Important source writes and administrative actions create audit records. The database audit table is not tamper-proof against a database administrator; no retention/export/immutable external log service is supplied. |
| Idempotency schema/migration | IMPLEMENTED AND VERIFIED | The pending Prisma migration creating `IdempotencyRequest` and the related cash enum/account changes was applied; Prisma reported the database schema up to date. This verifies migration state, not every runtime retry scenario. |

## Report-by-report proposal comparison

The proposal’s 20 named management reports are compared below with what the current `/reports` and `/accounting` screens actually provide.

| Proposal report | Status | Current behavior and limit |
|---|---|---|
| Daily Sales | PARTIALLY IMPLEMENTED | Reports groups completed sales by Kampala business date; only the latest seven daily buckets are rendered. |
| Weekly Sales | PARTIALLY IMPLEMENTED | Completed sales are combined by Monday-based week within the selected date interval. It is a summary, not a separate printable report. |
| Monthly Sales | PARTIALLY IMPLEMENTED | Sales are summarized by month within selected dates; no separate exportable report. |
| Product Sales | PARTIALLY IMPLEMENTED | Top products by product name and sales value, limited to top 10. It does not provide a full drill-down by receipt/customer. |
| Sales by Product Size | IMPLEMENTED BUT NOT VERIFIED | Grouped by stored product size for the selected period. |
| Gross Profit | PARTIALLY IMPLEMENTED | Summary card calculates revenue less COGS from ledger activity for the period. It is not a separate formal report with per-product margins. |
| Net Profit | PARTIALLY IMPLEMENTED | Summary card derives posted ledger income less COGS, operating expenses, and cash-over/short. Legacy/unposted records can be omitted. |
| Production Report | PARTIALLY IMPLEMENTED | Batch count, output, batch cost, and recent batches exist. Not a printable batch-cost/scrap analysis with supervisor approval. |
| Raw Material Consumption | IMPLEMENTED BUT NOT VERIFIED | Report groups actual production consumption by inventory item and cost for chosen dates. |
| Inventory Valuation | PARTIALLY IMPLEMENTED | Current on-hand quantity × average cost is shown; historical as-of-date valuation is not. |
| Stock Movement | PARTIALLY IMPLEMENTED | Report groups movements by type and total quantity/cost; detailed item-level history is in Inventory and has a limited recent view. |
| Low-Stock Report | IMPLEMENTED BUT NOT VERIFIED | Reports lists active items at/below reorder level; dashboard also shows inventory status. It does not generate replenishment orders. |
| Purchasing Report | PARTIALLY IMPLEMENTED | Purchasing summary shows counts/value received/paid for the period; detailed purchases are in Purchasing, with recent entries only. |
| Supplier Balances | PARTIALLY IMPLEMENTED | Outstanding balances are computed from purchase totals minus paid amounts and listed by supplier; compare with supplier statements. |
| Expenses by Category | IMPLEMENTED BUT NOT VERIFIED | Groups expenses by category and selected date period. No budget-vs-actual or expense approval report. |
| Cash Reconciliation | PARTIALLY IMPLEMENTED | Cash & Shifts shows current session and recent closed sessions with expected/actual/discrepancy; Reports shows cash movement types and latest cash status. No comprehensive multi-period reconciliation statement/export. |
| Profit and Loss Statement | PARTIALLY IMPLEMENTED | Reports has revenue/COGS/expenses/gross and net profit summaries and comparison. There is no separate formal P&L statement/export with all accounts and accounting notes. |
| Balance Sheet | PARTIALLY IMPLEMENTED | Reports displays ledger-backed asset, liability, and equity totals through selected end date and warns if out of balance. Opening balance completeness and account classification require accountant review. |
| Trial Balance | IMPLEMENTED BUT NOT VERIFIED | Accounting lists cumulative debits/credits through selected end date and a balanced/out-of-balance indicator. It is not an independently reconciled closing package. |
| General Ledger | PARTIALLY IMPLEMENTED | Accounting provides selected account lines within the selected date range, plus recent journal entries. No opening balance/running balance per line or full ledger export. |

## Current breakages and verification scope

- A runtime error was reported because `IdempotencyRequest` did not exist in the configured database. The pending migration was subsequently deployed successfully; Prisma’s migration-status command reported **Database schema is up to date**. This known blocker is **resolved**, not currently broken.
- The manuals were checked against source/schema and available UI code. No end-to-end operations were performed for this documentation task; operational workflows are therefore labeled **Implemented but not verified** unless explicitly limited/partial.
- No actual business figures or account balances were read for this manual. Example values are labeled hypothetical.

## Not implemented as dedicated current workflows

These capabilities should not be included in employee procedures as if the app provides them:

- Email/SMS delivery of a receipt; the current receipt is a browser view with browser printing.
- Product price-history screen; historical sale-line snapshots exist, but no price-change timeline page was found.
- Purchase return/reversal, supplier-payment reversal, expense void/edit, or deletion of completed financial activity.
- Partial sale reversal, partial customer refund, split tender, or payment settlement reconciliation against bank/mobile provider statements.
- A full, exportable formal Profit and Loss statement; the current report gives profit summary figures.
- A fully classified formal Cash Flow statement; the current Cash Flow Summary has estimated categories.
- Historical inventory valuation at a selected past date, item-level all-time movement export, automatic reorder purchase orders, or multiple stock locations.
- A running balance per General Ledger line, formal opening-balance wizard, or financial statement note/closing workflow.
- Complete enforced role separation for MANAGER/CASHIER operational actions. The owner must set business procedures until the server policy is expanded.
- Offline transaction synchronization, receipt image upload, budget/approval workflow, and a guided training/sandbox environment.

“Not implemented” above describes the specific dedicated workflow or screen. Some underlying records exist (for example, receipt print, purchase balances, journal lines, or role names) but do not provide the missing capability by themselves.

## Conditions before employee rollout

1. The owner should confirm the current product prices, opening inventory quantities/costs, supplier balances, cash float policy, and chart opening balances.
2. Run supervised sales, production, purchasing, expense, reversal, and cash-close scenarios in a safe training environment, not in live data.
3. Decide in writing which employees may enter cash movements, stock adjustments, stocktakes, purchases, expenses, and production; role enforcement does not yet provide complete separation.
4. Have an accountant review the Balance Sheet and Cash Flow classifications, especially opening balances, inventory valuation, and historical data.
5. Define a paper outage, backup, receipt-retention, discrepancy escalation, and audit-log retention process.

See the [Owner Operations Manual](02-Owner-Operations-Manual.md), [Employee Training Manual](03-Employee-Training-Manual.md), and [Accounting and Finance Guide](05-Accounting-and-Finance-Guide.md) for safe operating instructions.

## Source areas checked

- Proposal: `docs/K.E Popcorn Business Management System – Project Proposal.pdf` (29-page proposal reviewed earlier in this project session; this guide uses its reported workflow and 20-report requirements).
- Navigation and dashboard: `src/components/layout/nav-items.tsx`, `app/(app)/dashboard/page.tsx`, `src/components/dashboard/dashboard-view.tsx`.
- Page actions and screens: `app/(app)/pos/`, `products/`, `inventory/`, `production/`, `purchases/`, `expenses/`, `cash/`, `accounting/`, `reports/`, `users/`, and `settings/`; client forms are under `src/components/`.
- Data and rules: `prisma/schema.prisma`, `prisma/seed.ts`, `src/schemas/`, `src/lib/production/calculate-consumption.ts`, and `src/lib/units/conversion.ts`.
- Authentication and access: `src/lib/auth.ts`, `src/middleware.ts`, and the server-side role checks in the owner-only actions/routes.
- Database migration state: `20261218120000_financial_integrity_idempotency` was applied to the configured database and Prisma reported the schema up to date after the runtime missing-table error.
