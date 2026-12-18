# 01 — System Introduction

## What this system does

The K.E Business Management System is a browser-based operating record for the K.E popcorn business. It brings product setup, stock, production, purchases, sales, expenses, cash shifts, users, accounting entries, and reports into one application. Its purpose is to reduce separate paper records and make it easier to trace how ingredients became finished popcorn, how popcorn was sold, and where the money and stock went.

It is a record-keeping tool. It cannot count the physical cash drawer, inspect a storeroom, confirm a supplier’s invoice, or decide whether an expense was approved. A responsible person must compare the records with real goods, receipts, and cash.

## How the modules connect

```mermaid
flowchart LR
  S[Supplier] --> P[Purchasing]
  P --> R[Raw materials inventory]
  R --> M[Recipe and production]
  M --> F[Finished goods inventory]
  F --> POS[Point of Sale]
  POS --> C[Cash and shifts]
  POS --> J[Accounting ledger]
  P --> J
  M --> J
  E[Expenses] --> J
  C --> J
  J --> A[Accounting and Reports]
  R --> A
  POS --> A
```

| Module | Main job |
|---|---|
| Dashboard | Shows a current-day snapshot, recent transactions, a seven-day sales chart, and low-stock items. |
| Point of Sale | Records customer purchases, payment method, cash received/change, stock deductions, and receipts. |
| Products | Stores the sellable product name, SKU, size, category, and current selling price. |
| Inventory | Tracks raw materials and finished goods, adjustments, physical counts, and movements. |
| Production | Saves recipes and records batches that consume ingredients and add finished goods. |
| Purchasing | Saves suppliers, purchases, received inventory, amount paid, and later supplier payments. |
| Expenses | Records operating expenses and their payment method. |
| Cash & Shifts | Opens a cash session, lists cash movements, reconciles physical cash, and closes the session. |
| Accounting | Shows the chart of accounts, trial balance as of the selected end date, a selected-account ledger, and recent journal entries. |
| Reports | Brings together date-filtered sales, production, inventory, purchasing, expenses, cash, and ledger summaries. |
| Users | Lets an owner create accounts and manage user names, roles, active status, and passwords. |
| Settings | Lets an owner change appearance, payment methods, and the K.E. Monitor toggle. |

## What happens when a customer buys popcorn?

1. A cashier chooses in-stock, active finished goods in **Point of Sale** and enters quantities.
2. The system calculates the sale total from each product’s current selling price.
3. After successful completion, it saves a receipt number, sale date, item names and sizes, quantities, prices, totals, payment, and cost snapshots.
4. Finished-goods stock is reduced and stock movements are recorded.
5. The system posts accounting journal entries for revenue and, where a cost exists, cost of goods sold (COGS) and inventory.
6. A cash sale requires an open cash session and updates the expected drawer cash. A bank-transfer or enabled mobile-money sale is recorded to its ledger account and does not add cash to the till.
7. The receipt can be opened from **Point of Sale → Recent sales** and printed from its receipt page.

If the selected finished-goods item has no available stock, it is not offered as a sellable product. If the user enters too much quantity or the stock changes before the transaction commits, the server validates stock and may reject the sale.

## How production, purchases, and expenses affect the business

- **A purchase** adds received quantities to the relevant inventory item and updates its average unit cost. The part paid now reduces cash or another payment account; the unpaid part is recorded as Accounts Payable.
- **A production batch** deducts actual ingredients used, adds actual finished output, calculates batch cost from the recorded ingredient usage and stock average costs, and records both consumption and output movements. Output wastage is captured separately and is not added to finished stock. Ingredient overuse is shown as ingredient wastage/variance.
- **An operating expense** records a cost such as rent or transport and lowers profit. If paid in cash, it also lowers expected till cash and requires an open cash session. Purchasing ingredients is an inventory purchase, not automatically an operating expense.
- **A sale** earns revenue, reduces finished stock, recognizes COGS when recorded cost is available, and may bring in money. Revenue and physical cash are different: non-cash payments, change, owner movements, expenses, supplier payments, and discrepancies all affect the cash drawer differently.

## Beginner’s money and stock terms

| Term | Plain-language meaning | K.E example |
|---|---|---|
| Sales revenue | The selling value of completed sales, before considering the cost of the popcorn or business expenses. | Four packs sold for UGX 4,000 means sales revenue of UGX 4,000, even if some are paid by mobile money. |
| Cash received | Physical notes and coins accepted into the till. | A UGX 4,000 cash sale paid with UGX 5,000 gives UGX 5,000 received and UGX 1,000 change; only UGX 4,000 is kept from that sale. |
| Cost of goods sold (COGS) | The recorded cost of stock that was sold. | The system uses the stored unit cost for the popcorn sold. |
| Gross profit | Sales revenue minus COGS. | UGX 4,000 revenue − UGX 1,500 recorded COGS = UGX 2,500 gross profit. |
| Expense | A cost of running the business that is not a stock purchase. | Rent, transport, or electricity. |
| Net profit | Gross profit minus operating expenses and other recorded profit costs for the period. | UGX 2,500 gross profit − UGX 500 rent expense = UGX 2,000 net profit, before any unrecorded costs. |
| Inventory | Goods the business owns for later use or sale. | Kernels and oil are raw-material inventory; packaged popcorn ready to sell is finished-goods inventory. |
| Working capital | Money and short-term resources available to operate after short-term obligations are considered. | Till/bank balances and sellable stock compared with unpaid supplier bills. The app does not display a dedicated working-capital KPI. |
| Owner capital | Money the owner puts into the business. | A properly recorded owner contribution increases cash and owner’s capital; it is not sales revenue. |
| Owner drawings | Money the owner takes out for personal use. | A recorded withdrawal reduces till cash and is posted to Owner’s Drawings; it is not an operating expense. |
| Cash balance | The amount expected or counted in the drawer, distinct from bank or mobile-money balances. | Cash & Shifts shows expected cash and the actual count at closure. |
| Accounts Payable | Amount still owed to suppliers for recorded purchases. | A UGX 100,000 purchase with UGX 60,000 paid leaves UGX 40,000 payable. |

All amounts in the examples above are teaching examples, not K.E’s actual financial figures.

## A simple view of profit

Use the **Reports** page to compare sales, COGS, expenses, and net profit for a chosen period. In basic terms:

```text
Gross profit = sales revenue − cost of goods sold
Net profit   = gross profit − operating expenses − other recorded profit costs
```

Profit is not the same as money in the drawer. A business can earn a profit but have little till cash because customers paid by bank transfer, it bought stock on credit, paid suppliers, or withdrew cash. Profit is only as complete as the recorded costs and transactions.

## Access and business conventions

- Open the application’s login page and use an account created by an owner. The current session is a signed browser cookie with a seven-day expiry; server requests also check that the account still exists and is active.
- The left navigation uses these names: **Dashboard, Point of Sale, Products, Inventory, Production, Purchasing, Expenses, Cash & Shifts, Accounting, Reports, Users, Settings**. Some pages are owner-only.
- Prices and financial amounts are in **UGX**. Business-day filters and displayed times use **Africa/Kampala**.
- Payment choices are **Cash, Bank Transfer, MTN Mobile Money, Airtel Money** when enabled. Cash activity requires an open session.
- The system does not provide an editable currency/time-zone setup screen in the current UI. Ask the system maintainer before changing environment configuration.

## Suggested initial operating order

1. Confirm the business settings, active owner account, payment methods, and chart of accounts with the owner.
2. Review products and their linked finished-goods items; confirm selling prices and sizes.
3. Create raw-material items, units, and reorder levels; count opening stock through the authorized stocktake/adjustment process.
4. Register suppliers and record opening purchases/stock in a controlled way. Do not enter a made-up purchase just to create a starting quantity.
5. Link products to finished goods, create recipes, and confirm ingredient units are compatible.
6. Train the assigned operators in a separate test environment before using the live database.
7. Begin each trading period with a physical till count and an open cash session, then follow the daily checklist.

See [System Features and Limitations](09-System-Features-and-Limitations.md) before relying on a formal report or an unavailable proposal feature.
