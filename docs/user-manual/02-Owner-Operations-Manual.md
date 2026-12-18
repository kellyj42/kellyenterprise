# 02 — Owner Operations Manual

This manual is the owner’s working sequence. Use the screen names shown in the left navigation. The system’s interface may receive future changes; when a label differs, follow the current screen and confirm the workflow in a safe environment.

## Lesson 1 — Initial system setup

### Sign in and learn the home screen

1. Open the application’s login page.
2. Enter the email address and password given to you by the system owner/administrator, then sign in.
3. On **Dashboard**, review **Sales today**, **Ledger net profit**, **Expenses today**, **Transactions today**, the **Cash session** panel, **Sales overview**, **Inventory status**, and **Recent activity**.
4. Treat the dashboard as a current-day snapshot, not a complete financial statement. It shows a limited number of recent records and low-stock items.
5. Use the left navigation to open the named modules. The sticky **Jump to section** selector is available on long Reports, Accounting, Inventory, Production, and Purchasing screens.

### Review settings before trading

1. Open **Settings**. It is available to an active **OWNER** role.
2. Confirm the payment methods you will accept: **Cash**, **Bank Transfer**, **MTN Mobile Money**, and **Airtel Money**. A method switched off cannot be selected for POS, purchasing, or expenses.
3. Payment method settings cannot be changed while a cash session is open. Close the session first.
4. Set the display theme if desired: **Light mode** or **Dark mode**. This is saved in the browser, not the accounting records.
5. The **K.E. Monitor** switch controls the assistant feature. It is not a substitute for the business reports.
6. Currency and timezone are not editable on the Settings page. The application uses UGX and Africa/Kampala dates/times.

### Understand the initial financial position

The chart of accounts is the organized list used to classify ledger entries. Current seed accounts include cash on hand, bank, mobile wallets, raw-material inventory, finished-goods inventory, equipment, accounts payable, owner’s capital, owner’s drawings, sales revenue, sales discounts, COGS, operating expenses, and Cash Over/Short. Open **Accounting → Chart of Accounts** to inspect the active account list.

Do not invent opening balances to make the Trial Balance look complete. The proposal describes an initial financial position, but the current application has no guided opening-balance wizard or editable initial-starting-capital workflow. Have the owner/accountant agree on opening assets, debts, and capital and on a safe entry method before live use.

## Lesson 2 — Manage products and prices

1. Open **Products**. The **Product catalog** lists active products by default. Use the status toggle to view deactivated products.
2. To add one, expand **Add product** and enter **SKU**, **Product name**, optional **Size**, **Selling price (UGX)**, and optional **Category**; then choose **Add product**.
3. Product creation also creates a linked zero-stock finished-goods item in pieces. An older product without a link shows **Link finished-goods stock**. Use this only when you have confirmed there is not already a matching stock item.
4. To edit, use the product row’s edit action, change **SKU**, **Product name**, **Size**, **Selling price (UGX)**, or **Category (optional)**, then choose **Save product**.
5. Use the row’s activate/deactivate control to stop/start future selling. Deactivation is not deletion and does not erase old sales.
6. To create a category, expand the category form and enter its name/description.

Seed examples shown in the project are Small Popcorn — UGX 500, Medium Popcorn — UGX 1,000, and Large Popcorn — UGX 2,000. Confirm that these are the actual prices before trading; seed examples are not proof of approved current prices.

A **SKU** is the product’s unique stock/catalog code (for example `POP-SM`). Do not reuse a code for a different product. Price updates affect future POS sales. Completed sale lines retain their historical product name, size, unit price, quantity, and recorded costs. Do not try to repair an old sale by changing the current product price; use the approved sale reversal process if the whole sale must be corrected.

## Lesson 3 — Inventory control

Open **Inventory**. The page provides **Add inventory item**, **Adjust stock**, **Physical stocktake**, **Inventory items**, **Stocktake history**, and **Recent stock movements**.

1. Create stock items with a unique **SKU**, **Item name**, type (**RAW_MATERIAL** or **FINISHED_GOOD**), unit, and **Low-stock threshold**. New items start at zero quantity.
2. Finished goods should be linked to a product. Raw materials should not be linked to a sellable product.
3. A purchase receipt raises quantity. Production consumes raw materials and adds finished goods. A sale deducts finished goods. Every stock movement should have a source or a reason.
4. To correct stock, use **Adjust stock**, select an item, choose direction, enter quantity and a clear reason, and submit. The server writes a movement and ledger entry. An increase is treated as an inventory adjustment; a decrease is treated as a stock loss/cost. Never use adjustments to disguise an unexplained difference.
5. For a count, physically count one item at a time. In **Physical stocktake**, select the item, enter **Physical count** and a reason, review the variance, and record/reconcile it. The stocktake history retains system count, physical count, and variance.
6. Compare the system balance to the physical count before adjusting. Check unrecorded sales, purchases, production, wrong units, spoilage, and counting mistakes first.
7. **Inventory status** and reorder levels help identify replenishment needs. Current inventory value is an estimate using on-hand stock × average unit cost; it is not a substitute for a full valuation audit.

Details and unit examples are in [06 — Inventory and Production Guide](06-Inventory-and-Production-Guide.md).

## Lesson 4 — Suppliers and purchasing

1. Check **Inventory** for quantities at/below their reorder thresholds and physically inspect the stock.
2. Open **Purchasing** and expand **Add supplier**. Enter **Supplier name**, optional phone, email, and address, then add the supplier. The **Supplier directory** allows editing and activation/deactivation.
3. Expand **Record a purchase**. Add at least one stock line. For each line choose inventory item, purchase unit, **Quantity**, and **Cost / [unit]**. Choose a supplier if known. Add notes for invoice/reference context.
4. Enter **Amount paid now (UGX)**. For an unpaid credit purchase, enter zero. If any amount is paid now, choose the available **Payment method**. A cash payment requires an open cash session and enough expected cash.
5. Submit the purchase once. The system records the purchase, inventory quantities, weighted average costs, a journal entry, and (if paid) a purchase payment. The unpaid portion remains an Accounts Payable balance.
6. Check **Recent purchases** and verify the supplier, quantities, cost, paid amount, and outstanding balance.
7. To pay a balance later, use the payment form on the purchase row; enter the payment method and amount. Do not pay more than the remaining amount.

The application’s current receiving flow increases inventory as the purchase is recorded. It does not offer purchase reversal/return or deletion. If entered incorrectly, stop and ask the owner/accountant to agree on a correcting transaction; do not enter a fake negative purchase.

## Lesson 5 — Recipes and production

Open **Production**. The page has **Create recipe**, **Record production batch**, **Active recipes**, and **Recent production batches**.

1. Make sure the product already has an active linked finished-goods inventory item, and that each ingredient is an active raw-material item with sufficient stock.
2. Expand **Create recipe**. Select a product, enter **Recipe name** and **Output yield**, add each raw-material ingredient, choose the recipe unit and quantity, and enter optional notes. Save the recipe version.
3. A recipe is the planned ingredients needed for a stated output. For example, a recipe yielding 10 bags can state the expected grams of kernels and milliliters of oil used for those 10 bags.
4. Expand **Record production batch**. Select a recipe; enter **Production date**, **Planned output**, **Actual finished output**, and **Damaged / rejected output**. For every ingredient, review the expected-use suggestion and enter the actual amount used. Add notes if helpful, then record the batch.
5. The system checks that actual output plus damaged output does not exceed planned output and that sufficient ingredient stock exists. It converts compatible mass or volume units (kg↔g, L↔ml) and compatible same units. It does not convert arbitrary units such as “bag” to “piece.”
6. After recording, check raw-material stock, finished-goods stock, **Recent production batches**, the batch date, output, damage, ingredient variances, and cost.

The batch’s input cost comes from actual ingredient consumption × current average stock costs. Ingredient overuse is calculated against the planned recipe use and displayed as variance/wastage. Finished output is added to finished-goods stock; recorded damaged output is not added as saleable stock. See [06 — Inventory and Production Guide](06-Inventory-and-Production-Guide.md).

## Lesson 6 — Open the business day and manage cash

1. Physically count the till float before trading. Record the actual notes/coins, not a target amount.
2. Open **Cash & Shifts**. If no session is open, enter **Opening float (UGX)** and optional **Opening notes**, then choose **Open cash session**.
3. Only one cash session may be open at a time. After the first session, the next opening float must match the prior closed session’s physical count. If cash was added/removed between sessions, record and document it according to the owner’s process; do not invent a different opening balance.
4. In the open shift, the page displays **Expected cash** and movement history. Record an owner contribution as **Owner contribution / Cash in**. Record a withdrawal as **Owner withdrawal / Cash out**. Use **Cash adjustment** only for an explained correction. Enter **Amount (UGX)** and a meaningful **Description**, then **Record movement**.
5. An owner contribution increases cash and owner capital; a withdrawal reduces cash and posts to Owner’s Drawings. An adjustment posts to Cash Over/Short. Cash movements are not sales.

Opening float is the cash already in the drawer before the day’s sales. It is not daily sales revenue. A starting float is not counted as today’s earned revenue.

## Lesson 7 — Sell popcorn in Point of Sale

1. Open **Point of Sale**. Only active products linked to active finished-goods stock with a positive balance appear under **Available products**.
2. Select **Add** on a product. Repeat for other products. In **Current sale**, adjust the quantity using its quantity field or remove a line with **Remove**.
3. Review each item, quantity, price, and **Total due**.
4. Choose **Payment method**. For Cash, enter **Cash received (UGX)**. It must be at least the total; change is calculated. Cash sales require an open session. For a non-cash method, record the exact sale total as paid; the current form does not collect partial tender or payment splits.
5. Choose **Complete Cash sale** or **Complete [method] sale**. Wait for confirmation. Do not double-click or refresh and repeat; request keys protect against duplicate submissions, and a replay may say the transaction was already completed.
6. In **Recent sales**, open the receipt number to inspect the digital receipt. Choose **Print receipt** if a paper copy is needed.
7. The receipt shows items, quantity, unit price, subtotal, discount (usually zero in the current POS form), total, payment method, amount received, change, date, and status. Check it before handing it to the customer.

**Example using the stated sample prices:** 2 Small × UGX 500 = UGX 1,000; 1 Medium × UGX 1,000 = UGX 1,000; 1 Large × UGX 2,000 = UGX 2,000. Total = **UGX 4,000**. If the customer gives UGX 5,000, enter UGX 5,000 as cash received and give UGX 1,000 change. The till should retain UGX 4,000 from that sale.

If the wrong product was selected, insufficient stock is reported, or a completed sale must be undone, pause and tell the owner. An **OWNER** may use **Reverse sale** in Recent sales, enter a reason, and confirm. Reversal is full-sale only; it reverses revenue/COGS journals, restores recorded stock, and for cash refunds requires an open session with enough cash. It cannot partially reverse a sale.

## Lesson 8 — Record operating expenses

1. Open **Expenses** and expand **Record expense**.
2. Choose **Expense category**, **Paid from**, enter **Amount (UGX)** as a whole UGX amount, add a clear **Description**, and optional **Reference**; then **Record expense**.
3. Use categories such as Rent, Transport, Electricity, Packaging, Equipment, Marketing, or Other when available. Describe the real business purpose; keep the receipt outside the app for supporting evidence.
4. Cash expenses require an open session and cannot exceed its expected cash. Bank/mobile expenses use the selected payment ledger account.
5. Check **Recent expenses** for expense number, date, category/details, paid-from method, amount, and ledger reference.

Do not record kernels, oil, or bags bought for inventory as operating expenses when they are being received into stock. Record them through **Purchasing**. See [05 — Accounting and Finance Guide](05-Accounting-and-Finance-Guide.md).

## Lesson 9 — Close and reconcile the cash session

This is a physical control. Do it with the drawer present, not from memory.

### Before counting

1. Stop taking payments temporarily. Make sure each completed sale and paid expense/purchase was entered.
2. Review **Session movements** for opening float, cash sales, cash expenses, supplier payments, owner contributions/withdrawals, and adjustments. Investigate unexplained entries before closing.
3. Separate non-cash receipts. Bank transfer and mobile-money amounts are not drawer cash and should not be included in the physical cash count.

### Count and close

1. Count notes and coins by denomination, ideally with a second person witnessing the count. Add the amounts to get physical cash.
2. In **Close and reconcile**, enter **Actual cash counted (UGX)**. The screen shows the **Expected cash** and calculates the difference.
3. Difference = actual count − expected cash. A negative figure is a shortage; a positive figure is an overage; zero means the counts match.
4. If there is any difference, enter **Closing notes (optional)** with an explanation; the server requires a note when the discrepancy is nonzero. A note should describe what was checked, not guess who is responsible.
5. Choose **Close cash session** only after the count and movement review are complete. The session becomes closed. A recorded discrepancy creates a cash adjustment and a journal entry to Cash Over/Short.
6. Review **Recent closed sessions**, including expected cash, actual count, and discrepancy. Keep the underlying cash count sheet/receipts according to the business record process.

### Worked cash example (illustrative only)

Start with UGX 50,000 float. During the shift: cash sales UGX 120,000; owner contributes UGX 10,000; cash expenses UGX 15,000; supplier payment UGX 20,000; owner withdrawal UGX 5,000. Expected cash:

```text
50,000 + 120,000 + 10,000 − 15,000 − 20,000 − 5,000 = UGX 140,000
```

Suppose the physical count is UGX 138,000. The difference is 138,000 − 140,000 = **−UGX 2,000 shortage**. Review receipts, cash given as change, unentered cash movements, and the physical count. Enter the real count and a factual note. Do not change the count to make the difference disappear.

Expected cash is derived from opening float and signed cash movements. It is not total sales revenue: non-cash sales do not enter the drawer, and sales change, paid expenses, supplier payments, owner movements, and prior discrepancies affect it.

## Lesson 10 — Understand the accounting records

Open **Accounting** to review the **Chart of Accounts**, **Trial Balance**, **General Ledger**, and **Recent Journal Entries**. A source event such as a sale or purchase creates balanced debit and credit lines. Use the Trial Balance to confirm total debits equal total credits; use the General Ledger to inspect one account’s activity for the selected dates. A debit is not automatically an expense and a credit is not automatically income—account type determines what the side means.

For worked K.E examples of sales, COGS, purchases, production, expenses, capital, drawings, and reversal entries, study [05 — Accounting and Finance Guide](05-Accounting-and-Finance-Guide.md) before interpreting a statement.

## Lesson 11 — Read financial reports

Open **Reports** and use the **From** / **To** dates and **Run report**. The default period is the current Kampala month through today. Use **Jump to section** to move among the long page sections. Review sales, COGS, expenses, gross/net profit, comparison with the previous month, purchases, supplier balances, expenses by category, production, cash movements, current inventory, product sales, Balance Sheet, Cash Flow Summary, account balances, and posted journal activity.

Trial Balance figures in Accounting are cumulative through the selected end date, while General Ledger entries and recent journal entries use the selected date range. The General Ledger shows account activity, but not a running balance after every row.

For report meanings and known limitations see [05 — Accounting and Finance Guide](05-Accounting-and-Finance-Guide.md) and [09 — System Features and Limitations](09-System-Features-and-Limitations.md). Treat the Cash Flow grouping and formal statement outputs cautiously until the owner/accountant validates them against the source ledger.

## Owner administration — Users, access, and record protection

1. Open **Users** (owner-only). Create each employee with their own name, email, initial password, and role. The current roles are OWNER, MANAGER, CASHIER; passwords must be at least eight characters.
2. Do not share an owner login. Create an individual account so actions can be attributed to a user.
3. An owner can edit a user’s name, email, role, active status, or password. The current screen prevents an owner from changing their own role/active status and prevents removing the last active owner.
4. The server checks an account is active on protected requests; deactivation blocks subsequent requests. Ask the user to log out and avoid shared devices.
5. In the current implementation, the OWNER role is enforced for User management, Settings, the Monitor API, and sale reversals. Ordinary operational server actions require an active login but do not consistently enforce separate MANAGER/CASHIER limits. Do not promise staff a permission boundary that the app does not currently enforce.
6. Never delete or alter records to hide an error. Use available reversal/reconciliation workflows, preserve receipts and supplier invoices, and contact the owner/maintainer for unavailable corrections.

## Lesson 12 — Handle errors and unusual situations

| Situation | Safe response |
|---|---|
| Sale seems duplicated | Check Recent sales and receipt number before retrying. Idempotency protects a repeated submission with the same request key; it cannot recognize two separate intentional submissions. |
| Wrong completed sale | Ask an owner to reverse the entire sale with a reason. Re-enter a corrected sale only after confirming the customer/payment/stock position. |
| Customer paid too little | Do not complete a cash sale below total. Ask for the balance or an authorized payment method. The form requires exact full total for non-cash payment. |
| Stock does not match | Stop adjustments until physical recount and movements/purchases/production/sales are checked. Use a stocktake with a factual reason. |
| Damaged output | Enter actual damaged/rejected output on the production batch. Keep it out of saleable finished stock. Do not silently reduce stock without a movement/reason. |
| Cash mismatch | Recount, reconcile receipts and session movements, document the difference, then close with the actual count. Escalate unexplained or suspected theft immediately. |
| Purchase or supplier payment error | Preserve invoice/payment evidence. There is no purchase reversal feature. Ask the owner/accountant for an approved correcting workflow; do not create false purchases or payments. |
| App/database error | Note page, time, message, receipt/batch/purchase number, and action just taken. Do not click repeatedly or create a substitute transaction until checking whether the first one committed. Contact the system maintainer. |

## Owner’s period-end routine

At least weekly, reconcile physical inventory to the system, check supplier balances against invoices, review expense receipts, compare cash sessions to signed counts, inspect reversals and adjustments, and compare report totals with ledger entries. At month-end, have a qualified accountant review opening balances, inventory valuation, profit, liabilities, owner equity, and the Balance Sheet before using them for formal tax or financing decisions.
