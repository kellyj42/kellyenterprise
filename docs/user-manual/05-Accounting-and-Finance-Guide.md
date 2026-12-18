# 05 — Accounting and Finance Guide

This guide explains the money records in everyday language. The application posts transactions to a double-entry ledger, but a code-reviewed screen is not a professional audit or a guarantee that every opening balance and old transaction is complete. Have an accountant review statements before statutory, tax, lending, or investor use.

## 1. The accounting record chain

- A **source transaction** is the business event: sale, purchase, expense, stock adjustment, production, cash movement, or reconciliation.
- A **journal entry** is the accounting summary of that event. It has a date, number, description, source, status, and one or more journal lines.
- A **journal line** is one account’s part of the entry. Each line has a debit or credit amount and belongs to one account.
- The **General Ledger (G/L)** groups journal lines by account so you can see what changed that account over a period.
- A **Trial Balance** lists each account’s total debit and credit activity or balance and checks that all debits equal all credits.

The source record and journal are written together for the major transactional workflows. If an entry is missing, do not create another source transaction just to force a journal; contact the owner/accountant to investigate.

## 2. Debits and credits without the jargon

Debits are entries in the left column; credits are entries in the right column. They do not simply mean “good” and “bad.” The type of account determines which side normally increases it.

| Account kind | Usually increases with | K.E examples |
|---|---|---|
| Assets | Debit | Cash, bank, inventory, equipment |
| Expenses and COGS | Debit | Rent, transport, cost of popcorn sold |
| Liabilities | Credit | Accounts Payable to suppliers |
| Owner equity/capital | Credit | Owner’s Capital |
| Income/revenue | Credit | Sales Revenue |
| Contra-revenue | Debit | Sales Discounts |

Every journal entry must balance: **sum of debits = sum of credits**. The two sides describe the same transaction from connected accounts. If one side were missing, the ledger would not explain where value came from or where it went.

## 3. Simple K.E examples

Figures below are hypothetical teaching examples. They are not actual business prices, expenses, costs, or balances.

### Cash popcorn sale

Suppose a cash sale total is UGX 4,000 and the system has recorded cost of sold popcorn as UGX 1,500.

| Account | Debit | Credit | Why |
|---|---:|---:|---|
| Cash on Hand | 4,000 | — | Till cash increased by the sale total kept after change. |
| Sales Revenue | — | 4,000 | The business earned sales revenue. |
| Cost of Goods Sold | 1,500 | — | The cost of popcorn sold is recognized. |
| Finished Goods Inventory | — | 1,500 | The stock asset decreased by its recorded cost. |

There are two balanced entries: cash/revenue (4,000 each) and COGS/inventory (1,500 each). Gross profit in this example is UGX 4,000 − UGX 1,500 = UGX 2,500.

For a non-cash sale, the debit goes to the relevant bank/mobile-money ledger account, not Cash on Hand. Actual till cash therefore does not equal all sales revenue.

### Purchase partly paid, partly on credit

Suppose ingredients costing UGX 100,000 are received, and UGX 60,000 is paid now from cash.

| Account | Debit | Credit |
|---|---:|---:|
| Raw Materials Inventory | 100,000 | — |
| Cash on Hand | — | 60,000 |
| Accounts Payable | — | 40,000 |

The inventory asset rises by the full received cost; cash falls by the part paid; the remaining obligation is a liability. Later payment reduces Accounts Payable and cash/bank. The whole purchase does not become an operating expense when received.

### Production transfer

Suppose actual ingredients consumed for a batch cost UGX 30,000. The system records Dr Finished Goods Inventory UGX 30,000 and Cr Raw Materials Inventory UGX 30,000. Total inventory value is transferred from materials to finished goods (subject to recorded quantities/costs); production itself is not a customer sale.

### Operating expense

Suppose UGX 8,000 rent is paid in cash: Dr Operating Expenses UGX 8,000 and Cr Cash on Hand UGX 8,000. Profit and cash both decrease, but for different reasons: the expense reduces profit; the credit reduces the cash asset.

### Owner contribution and drawings

- Owner contributes UGX 20,000 cash: Dr Cash on Hand 20,000; Cr Owner’s Capital 20,000. It is financing, not sales revenue.
- Owner withdraws UGX 5,000: Dr Owner’s Drawings 5,000; Cr Cash on Hand 5,000. It is an equity withdrawal, not a rent/operating expense.

### Reversal

If a completed sale is reversed, the system creates opposite journal lines for the posted revenue entry and COGS entry, marks the original journal entries **REVERSED**, links each to its reversal entry, restores sold stock, and marks the sale **REVERSED** with reason and time. The original record remains. Reversal is a traceable correction, not deletion. It is owner-only and full-sale only in the current UI.

## 4. Key financial terms

### Sales, gross profit, and net profit

- **Sales revenue** is recorded sale value. It is not equal to cash in the till.
- **COGS** is the cost assigned to items sold. If the inventory item has no reliable average cost, reported profit may not represent true profit.
- **Gross profit = sales revenue − COGS.** It indicates what is left from product sales before operating expenses.
- **Net profit** is the remaining result after COGS and recorded expenses/other profit costs. In this application, the Reports page derives values from the posted ledger for the selected period, including COGS, Operating Expenses, and Cash Over/Short.
- Profit does not show how much cash is physically available. Credit purchases, owner funding, non-cash payments, supplier payments, and inventory purchases all affect the relationship between profit and cash.

### Accounts Payable

Accounts Payable is what the business still owes suppliers on unpaid/part-paid purchases. The Purchasing page also computes supplier balances from each purchase’s total less amount paid. Compare those balances with actual supplier statements and payments; do not assume the app has imported supplier statements.

### Inventory and assets

Inventory is an asset until sold or consumed. Materials move into finished goods during production. When a sale occurs, the recorded cost moves from finished inventory to COGS. A physical count is needed because the ledger cannot see goods damaged or removed without an entry.

## 5. Chart of Accounts

Open **Accounting → Chart of Accounts**. Current seeded codes include:

| Code | Account | Type |
|---|---|---|
| 1000 | Cash on Hand | Asset |
| 1010 | Bank Account | Asset |
| 1020–1040 | Mobile money wallets (including MTN and Airtel) | Asset |
| 1100 | Raw Materials Inventory | Asset |
| 1200 | Finished Goods Inventory | Asset |
| 1300 | Equipment | Asset |
| 2000 | Accounts Payable | Liability |
| 3000 | Owner’s Capital | Equity |
| 3100 | Owner’s Drawings | Equity/drawings account |
| 4000 | Sales Revenue | Income |
| 4100 | Sales Discounts | Contra-revenue |
| 5000 | Cost of Goods Sold | Expense |
| 6000 | Operating Expenses | Expense |
| 6100 | Cash Over/Short | Expense |

The code list is visible in the actual app and may change with seed/migrations. The application does not currently provide a user interface to create or reorganize accounts. Do not alter account rows directly without maintainer/accountant approval.

## 6. What the financial screens show

### Accounting page

1. Set **From** and **To**, then choose **Apply period**.
2. **Trial Balance** shows cumulative debit/credit balances through the selected end date (despite the chosen start date, the underlying account totals are as-of the end date). Total debits and credits should match.
3. **General Ledger** lets you select an account and shows account lines in the selected period, oldest first. It does not currently show an opening balance or running balance after each line.
4. **Recent Journal Entries** shows up to the latest 30 entries in the chosen period, including status and account lines.
5. **Chart of Accounts** displays active accounts.

### Reports page

1. Set **From** and **To**, then choose **Run report**. Dates are Africa/Kampala business dates.
2. The page has sales and profit summary cards, Balance Sheet and Cash Flow Summary, cumulative account balances/period debit-credit activity, daily/weekly/monthly sales, sales by product size, raw-material consumption, stock movement, low-stock items, previous-month comparison, cash and supplier balances, expense categories, purchasing summary, production/cash/inventory, top products, ledger activity, recent expenses, and journal entries.
3. The Sales and expense comparison is date-filtered. Some operational balances (for example outstanding suppliers and current inventory) are intentionally “as of now” rather than historical balances as of the selected date.
4. The Reports page’s Cash Flow Summary takes activity from cash/bank/mobile ledger accounts. Its operating/financing/investing categories are heuristic, and the screen itself warns that categories are estimates. Treat it as a review aid, not a final formal cash-flow statement.
5. The Balance Sheet is based on cumulative posted journal balances through the selected end date. A warning appears when total assets do not equal liabilities plus equity. That warning must be investigated; it is not an automatic fix.

The proposal calls for formal financial statements and multiple management reports. See [09 — System Features and Limitations](09-System-Features-and-Limitations.md) for which items are full, partial, or not available.

## 6A. How to use each available report section

The **Reports** page is a combined dashboard rather than twenty separate report pages. Use its date fields first. Use **Jump to section** to navigate. Date-filtered entries use Kampala business dates; current inventory and some supplier balances are snapshots as of now.

| Section/report | What it measures | Decision it supports | Warning signs to investigate |
|---|---|---|---|
| Sales summary | Ledger-backed sales revenue for selected dates and completed sale count. | Compare sales volume/value over time. | Completed sales with no journal link, reversals missing from the chosen dates, or a mismatch with receipt/payment evidence. |
| Cost of goods sold | Recorded cost of stock sold in the period. | Check whether product cost leaves enough gross margin. | Zero/missing costs, sudden cost shifts, or COGS not moving with sales. |
| Gross profit | Sales less recorded COGS. | Decide whether product prices/costs need review. | Negative/very low margin; investigate selling prices, average costs, discounts, or missing entries. |
| Operating expenses | Expense amounts/transaction counts; also grouped by category. | Find recurring/high-cost categories. | Large “Other” amounts, duplicate expenses, cash expense without support, or a category inconsistent with its description. |
| Net profit | Period ledger result after COGS, operating expenses, and cash-over/short. | Assess whether recorded trading activity was profitable. | Negative result, unusual Cash Over/Short, or ledger omissions. This is not cash on hand. |
| Previous-month comparison | Selected-period measures compared with the calculated previous period. | Spot increases/decreases needing explanation. | Large movement without business explanation; periods may differ in length. |
| Daily sales | Completed sales totals per business date; only latest seven daily buckets are shown. | Identify quiet or high-volume days. | Missing day during trading, abrupt drop, or trend inconsistent with receipts. |
| Weekly sales | Completed sales grouped by Monday-based week. | Plan stock and staffing patterns. | Week totals distorted by a partial week or by an incomplete selected range. |
| Monthly sales | Completed sales grouped by month in the selected date range. | Review broad sales trend. | A partial month compared as if it were a full month. |
| Sales by product size | Quantity and sale value grouped by stored size. | Compare demand by size and plan production mix. | “No size recorded” rows or size labels that differ for the same product. |
| Top products | Up to ten product names by recorded sale value. | Identify popular/high-value items. | High value but low margin; top-ten view omits the rest of the catalog. |
| Production | Batch count, actual finished output, and recorded batch cost for selected dates. | Check production workload and output. | Batches with zero/abnormal cost, low actual output, or damaged output not matching production notes. |
| Raw-material consumption | Actual batch consumption and cost by ingredient. | Plan replenishment and spot unusual usage. | Ingredient overuse, missing consumption, or quantity expressed in unexpected units. |
| Inventory valuation | Active on-hand quantity × average unit cost at current time. | Approximate current stock value. | Negative/zero costs, stale counts, or high value with no physical confirmation. It is not historical valuation. |
| Stock movement | Movement totals grouped by movement type. | See whether purchases, production, sales, adjustments, or reversals explain quantity changes. | High adjustment activity, large negative movements, or costs inconsistent with quantities. |
| Low-stock items | Active items at/below their reorder level. | Decide what needs inspection/reordering. | A threshold set to zero or too high; the report does not create a purchase order. |
| Purchasing summary | Count/value received and amount paid for selected dates. | Review receiving and cash/credit mix. | Large unpaid amount, purchase not supported by invoice, or paid total inconsistent with supplier record. |
| Supplier balances | Current unpaid/partial purchases, grouped by supplier. | Prioritize supplier payments and reconcile statements. | Balance disagrees with supplier statement; app uses purchase total less recorded payments. |
| Cash movements/reconciliation | Movement totals by type and expected/last-counted till status. Cash & Shifts lists recent closed sessions. | Review cash in/out and find mismatches. | Any unexplained discrepancy, repeated shortages, or confusion of non-cash payments with till cash. |
| Balance Sheet | Ledger-backed assets, liabilities, and equity through selected end date. | Review financial position and whether it balances. | Assets do not equal liabilities plus equity; missing opening balances or unposted legacy activity need investigation. |
| Cash Flow Summary | Net changes in cash-equivalent ledger accounts and estimated activity categories. | Review whether recorded cash-equivalent balances rose/fell. | Category does not match transaction source; classification is currently estimated, not a validated formal statement. |
| Account balances / General Ledger summary | Cumulative account balance through end date plus selected-period debit/credit totals. | Find which account changed and its net position. | Unexpected balance, large unsupported lines, or confusing cumulative balance with selected-period activity. |
| Trial Balance | Cumulative debit/credit totals through end date; accounting page shows whether totals agree. | Confirm arithmetic balance and identify account totals for review. | Totals out of balance, unusual account amounts, or a balanced ledger assumed to mean correct source data. |
| General Ledger detail | Lines for one selected account in the chosen date range. | Trace account movements to entry/date/description. | Missing source detail, repeated postings, reversed entries, or gaps; no running balance is shown. |
| Recent journal entries | Up to 30 recent entries in the chosen period with account lines and status. | Trace a posted source transaction. | Unbalanced entry, unexpected status/source, or entries missing from the source history. |

Each row describes what is currently visible. For the full-versus-partial-versus-not-implemented proposal comparison, use the feature matrix in [09 — System Features and Limitations](09-System-Features-and-Limitations.md).

## 7. How cash reconciliation reaches accounting

At close, actual cash minus expected cash is the discrepancy. A shortage is negative; an overage is positive. A nonzero difference needs a note. The close action records the physical count and creates an adjustment journal to Cash Over/Short. It does not change the historical sales totals to hide the difference. Preserve the reason and investigate patterns over time.

## 8. Financial review routine

For a chosen period:

1. Check completed/reversed sales and reconcile receipt totals with payment evidence.
2. Compare revenue and COGS; inspect products with unexpectedly low gross profit.
3. Check expenses by category and match them with receipts.
4. Compare purchases paid, unpaid supplier balances, inventory quantities, and supplier statements.
5. Review cash sessions, physical counts, adjustments, and Cash Over/Short.
6. Confirm Trial Balance debits equal credits and inspect any unexpected account balance.
7. Check that Balance Sheet assets equal liabilities plus equity. Investigate legacy transactions or missing opening balances.
8. Ask an accountant to validate statements and valuation methods before relying on them externally.
