# 04 — Daily Business Operations Checklist

Use this checklist with the owner’s written cash and stock procedures. “System” means the application records or displays the item; “Physical” means a person must inspect, count, or retain evidence.

## Before opening

| Done | Type | Check |
|---|---|---|
| ☐ | System | Confirm the login page and **Dashboard** load. If unavailable, use the business’s approved paper contingency and report the outage. Do not backfill guesses. |
| ☐ | System + physical | Sign in with the assigned user account; confirm date/time are Kampala business time. |
| ☐ | Physical | Count opening notes/coins by denomination with a witness if required. Record the count on the approved cash sheet. |
| ☐ | System | In **Cash & Shifts**, open the session with the actual amount under **Opening float (UGX)** and enter useful **Opening notes (optional)**. |
| ☐ | System | Verify the displayed expected cash matches the physical float. If this is not the first session, the next opening float must match the last session’s physical count. Stop and contact the owner if it does not. |
| ☐ | Physical | Inspect saleable popcorn, packaging, cleanliness, and known damage. |
| ☐ | System + physical | Check **Inventory** and available POS stock against important physical quantities. Report discrepancies before accepting sales. |
| ☐ | System + physical | Confirm production is complete and batches were recorded with actual date, actual finished output, damaged output, and ingredient amounts used. |
| ☐ | System | Confirm correct products and prices in **Products** and **Point of Sale**. Employees should not change them without owner approval. |

## During operations

| Done | Type | Check |
|---|---|---|
| ☐ | System | Record each customer sale in **Point of Sale** before handing over product. Confirm product, size, quantity, payment method, and total. |
| ☐ | Physical | Count cash given by the customer and give correct change. Do not treat bank/mobile confirmation as till cash. |
| ☐ | System | Complete the POS once and wait for confirmation. Open **Recent sales** receipt if verification or printing is needed. |
| ☐ | Physical + system | Report damage immediately. Ensure the authorized person records production wastage or a stock adjustment with a reason. |
| ☐ | System + physical | Check reorder thresholds and actual storage before ordering. Use **Purchasing** for items received into inventory. |
| ☐ | System + physical | Record an operating expense in **Expenses** only when it is not a stock purchase. Keep the supporting receipt. |
| ☐ | System + physical | Record owner contribution/withdrawal or an adjustment in **Cash & Shifts** only with authorization and a clear description. |
| ☐ | Physical | Keep till cash secured; maintain payment slips and supplier invoices for later reconciliation. |
| ☐ | System | If a submission fails or is slow, check history before retrying. Capture receipt/reference number and error message; avoid creating a second transaction. |

## After closing

| Done | Type | Check |
|---|---|---|
| ☐ | System | Review **Point of Sale → Recent sales** and check receipts against the day’s order/payment records. Confirm reversed sales are clearly marked. |
| ☐ | Physical + system | Stop trading, count the drawer by denomination, and separate out non-cash balances. |
| ☐ | System | Review **Cash & Shifts → Session movements** for opening float, sales in, expenses out, supplier payments, owner movements, and adjustments. |
| ☐ | Physical + system | Compare actual cash to **Expected cash**. Difference = actual cash count − expected cash. Recount and investigate before closing. |
| ☐ | System | Enter the true count in **Actual cash counted (UGX)**. If the difference is nonzero, add factual **Closing notes (optional)** and then use **Close cash session**. |
| ☐ | System | Check **Recent closed sessions** for opening, expected closing, actual counted, and discrepancy values. |
| ☐ | Physical | Sign/retain the count sheet and receipts; hand over the drawer using the owner’s process. |
| ☐ | System | Review **Dashboard** and **Reports** for unexpected sales, profit, expenses, production, purchases, stock, or ledger activity. Reports default to the current Kampala month through today; set dates when reviewing another period. |
| ☐ | Physical + system | Arrange stock counts for high-value or high-turnover items. Use **Physical stocktake** with a reason rather than silently editing quantity. |
| ☐ | Escalation | Tell the owner about unexplained cash/stock differences, wrong transactions, missing supplier records, application errors, or suspected misuse. |

## Cash expectation reminder

Expected drawer cash is based on opening float plus and minus recorded cash movements. Cash sales raise it; cash expenses, cash supplier payments, refunds, and withdrawals lower it; contributions raise it. Bank and mobile-money receipts do not change drawer cash. Closing a mismatch requires an explanatory note and records a Cash Over/Short adjustment. Do not change a physical count to force agreement.

## If the system is unavailable

1. Stop if the business cannot safely confirm price, stock, or payment status.
2. If the owner has approved a paper contingency, record the minimum required information on the numbered offline form: date/time, product and quantity, total, payment method, amount received/change, employee, and customer receipt/reference.
3. Secure the forms and cash. Do not duplicate the transaction until the system is restored and the owner reconciles what was already entered.
4. The application currently has no documented offline sync/import workflow. The owner must direct how paper records are reconciled; do not invent an import button.
