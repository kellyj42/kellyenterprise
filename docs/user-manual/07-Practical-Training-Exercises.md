# 07 — Practical Training Exercises

## Safety rule for all exercises

The amounts and quantities below are **hypothetical training data**. Do not enter them in the live business database. Perform the hands-on parts only in a separate training database/environment approved by the owner. If no safe environment is available, complete the arithmetic on paper and ask the maintainer to provide a sandbox. Do not delete/reset live records to make practice possible.

## Exercise 1 — Register a product

**Objective:** Understand SKU, product details, price, and finished-goods link.

**Instructions:** In a safe environment, open **Products → Add product**. Enter SKU `TRAIN-SM`, name `Training Popcorn`, size `Small`, price UGX 500, and an existing test category if available. Add the product. Confirm a linked finished-goods stock item exists at zero pcs. Then change its price to UGX 550 and save.

**Expected result:** One active catalog product and one linked zero-stock finished good. Future sale price is UGX 550; old sales, if any, keep their historical price.

**Explanation:** The SKU identifies the item; the product price is what POS charges. A linked stock item is required for POS/production.

**Common mistakes:** Reusing a real SKU; assuming product creation gives stock; changing a price to fix a past receipt; creating a duplicate stock link.

## Exercise 2 — Record an inventory purchase

**Objective:** See inventory received and supplier payable.

**Illustrative data:** Buy 5 kg of training kernels at UGX 8,000/kg, pay UGX 20,000 now by cash; total is 5 × 8,000 = UGX 40,000; remaining payable is 40,000 − 20,000 = UGX 20,000.

**Instructions:** In the safe environment, register a training supplier if needed. Open **Purchasing → Record a purchase**. Add the raw-material test item with unit kg, quantity 5, cost per kg UGX 8,000, supplier, amount paid UGX 20,000, and payment method Cash. Submit once.

**Expected result:** Stock increases by 5 kg. Purchase total is UGX 40,000, amount paid UGX 20,000, and the outstanding amount is UGX 20,000. Cash paid requires an open cash session.

**Explanation:** Inventory receives the full amount; only the unpaid part is Accounts Payable.

**Common mistakes:** Entering total purchase cost as unit cost; using a nonmatching unit; recording this stock purchase as a rent expense; paying more than the cash-session balance.

## Exercise 3 — Create a recipe and production batch

**Objective:** Understand planned use, actual use, conversion, and output.

**Illustrative data:** Follow the 10-bag recipe and 20-bag batch in [06 — Inventory and Production Guide](06-Inventory-and-Production-Guide.md). Use only sandbox stock. Enter actual output 18, damaged output 2, and the illustrative ingredient amounts 4.2 kg kernels, 0.9 L oil, 0.2 kg salt.

**Instructions:** Create a recipe with yield 10 bags and the example amounts. Open **Record production batch**, choose a date and planned output 20, enter actual/damaged output and actual ingredient quantities, then record.

**Expected result:** Ingredients decrease by actual quantities; 18 good units enter finished goods; 2 damaged units do not. Total illustrative ingredient cost is UGX 22,400 if the assumed average costs match. The positive kernel variance is 0.2 kg.

**Explanation:** Expected use is scaled from recipe yield; actual amounts control stock deduction and batch cost.

**Common mistakes:** Entering expected values instead of measured actual use; failing to enter all ingredients; using incompatible units; recording the damaged quantity as good output.

## Exercise 4 — Sell three products

**Objective:** Use POS correctly and understand receipt records.

**Illustrative prices:** Small UGX 500; Medium UGX 1,000; Large UGX 2,000.

**Instructions:** In the sandbox, create/stock the corresponding finished goods. Open **Point of Sale**. Add 2 small, 1 medium, and 1 large. Review cart quantities, total, and payment method. Enter cash received UGX 4,000 and complete.

**Expected result:** Total 2×500 + 1×1,000 + 1×2,000 = **UGX 4,000**. Stock decreases by 2 small, 1 medium, and 1 large. A receipt number appears in Recent sales. If exact cash is entered, change is zero.

**Explanation:** The receipt captures current prices and sale line snapshots; cash sale also updates the open session.

**Common mistakes:** Forgetting a quantity; choosing a similarly named size; completing twice; practicing in live data; assuming sale revenue equals all cash received.

## Exercise 5 — Calculate and give change

**Objective:** Separate sale total from tender and change.

**Illustrative data:** A UGX 4,000 sale; customer gives UGX 5,000.

**Instructions:** First calculate on paper. In the sandbox POS, enter total basket and **Cash received (UGX)** 5,000.

**Expected result:** Change = 5,000 − 4,000 = **UGX 1,000**. The receipt should show total, received, and change. Drawer’s net increase attributable to this sale is UGX 4,000.

**Explanation:** The amount handed over is not the revenue amount. Change must be returned.

**Common mistakes:** Entering only the sale total when more cash was given; giving change based on memory; including change as an extra sale.

## Exercise 6 — Record an operating expense

**Objective:** See the effect of a non-inventory expense.

**Illustrative data:** UGX 12,000 transport paid from the till.

**Instructions:** Open a sandbox cash session with sufficient funds. In **Expenses**, choose a relevant category, set **Paid from** to Cash, amount UGX 12,000, description “Training delivery transport,” and record.

**Expected result:** Expense history shows UGX 12,000, the ledger records Operating Expenses, and expected cash decreases by UGX 12,000.

**Explanation:** A true operating expense reduces profit; cash payment also reduces cash.

**Common mistakes:** Using Expenses for ingredients received into stock; entering a fraction when the form requires whole UGX; recording a cash expense without an open session.

## Exercise 7 — Reconcile opening and closing cash

**Objective:** Calculate cash expectations independently.

**Illustrative data:** Opening UGX 50,000; cash sales UGX 40,000; cash expense UGX 7,000; owner contribution UGX 5,000; supplier cash payment UGX 10,000; owner withdrawal UGX 3,000.

**Instructions:** Calculate expected cash on paper. In a sandbox session, record the corresponding sales/outflows/contribution/withdrawal with appropriate workflow and close after counting.

**Expected result:** 50,000 + 40,000 + 5,000 − 7,000 − 10,000 − 3,000 = **UGX 75,000 expected**. If physical count is UGX 74,500, discrepancy is 74,500 − 75,000 = **−UGX 500 shortage**. The discrepancy requires closing notes.

**Explanation:** Cash sales add to till; non-cash sales do not. Owner contribution is not revenue; withdrawal is not an expense.

**Common mistakes:** Including mobile money in till cash; forgetting change; counting opening float as sales; changing the count to force zero difference.

## Exercise 8 — Review sales and inventory reports

**Objective:** Select dates and interpret summaries.

**Instructions:** In the sandbox, use **Reports**. Set a date range covering only the exercise’s test transactions and choose **Run report**. Use **Jump to section** for daily/weekly/monthly sales, product size, top products, low-stock, and posted ledger activity.

**Expected result:** The report reflects only transactions and ledger entries in that range for date-filtered rows. Current inventory and some outstanding supplier balances are current snapshot values.

**Explanation:** Report date ranges are in Africa/Kampala. Compare sales, COGS, expenses, and net profit rather than relying on revenue alone.

**Common mistakes:** Selecting dates in the wrong order; mixing current balances with historical period totals; assuming the report is a formal audited statement.

## Exercise 9 — Identify a stock discrepancy

**Objective:** Investigate before reconciling.

**Illustrative data:** System says 12 kg kernels; physical count is 11.5 kg; difference is −0.5 kg.

**Instructions:** On paper or in a safe environment, review purchase receipts, production batches, stock movements, units, and unrecorded damage. Recount, then record an authorized physical stocktake with reason if the count is accepted.

**Expected result:** A stocktake records the physical count and variance; it should not erase the reason or source history.

**Explanation:** The difference can come from a missed production use, wrong units, receiving error, spoilage, theft, or count mistake.

**Common mistakes:** Immediate adjustment without recount; changing the item’s unit; counting damaged stock as saleable; double-recording the same loss.

## Exercise 10 — Read a Profit and Loss result

**Objective:** Distinguish revenue, COGS, gross profit, and net profit.

**Illustrative data:** Sales UGX 100,000; COGS UGX 45,000; operating expenses UGX 20,000; Cash Over/Short expense UGX 1,000.

**Instructions:** Calculate gross profit, then net profit. If available in sandbox, choose the matching period in Reports and compare its ledger-backed values.

**Expected result:** Gross profit = 100,000 − 45,000 = UGX 55,000. Net profit after these entries = 55,000 − 20,000 − 1,000 = **UGX 34,000**.

**Explanation:** The app shows selected-period net profit as a report summary, but does not currently offer a separate exportable formal Profit and Loss statement. Results depend on correctly posted source records and ledger entries.

**Common mistakes:** Subtracting purchase inventory twice as expense; treating owner capital as revenue; treating the net profit as physical till cash.
