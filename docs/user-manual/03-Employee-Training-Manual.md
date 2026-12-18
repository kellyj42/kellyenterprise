# 03 — Employee Training Manual

This guide covers the current screens employees may need. Follow the owner’s cash-handling and approval rules. The app has OWNER, MANAGER, and CASHIER role names, but most operational server actions currently require only an active login; the interface does not enforce every action by role. The owner must therefore assign duties and supervise staff.

## 1. Log in safely

1. Use your own account and password at the login page.
2. Do not share passwords or leave the system signed in on a public/shared device.
3. If your account is disabled or you cannot sign in, contact the owner. Do not use a coworker’s account.
4. Use only the modules the owner has assigned to you. Report unexpected screens or missing access.

## 2. Before serving the first customer

1. The assigned person physically counts the till.
2. Open **Cash & Shifts**. If instructed, enter the real amount in **Opening float (UGX)**, add optional **Opening notes**, and choose **Open cash session**.
3. Check that the expected amount shown is reasonable before accepting cash. The opening float is not sales money.
4. Check with the owner that the popcorn on sale is ready, packaged, and represented by available finished-goods stock. Employees should not change prices, recipes, or stock to make a product appear.

## 3. Complete a POS sale

1. Open **Point of Sale**.
2. Under **Available products**, choose **Add** beside each requested item.
3. In **Current sale**, verify the item and quantity. Adjust the quantity carefully or use **Remove** to delete a line from the unsaved cart.
4. Confirm **Total due** with the customer.
5. Choose **Payment method**. For cash, enter exactly what the customer hands you in **Cash received (UGX)**. For non-cash, follow the owner’s instruction and select the method that matches the actual payment confirmation.
6. Do not complete a cash sale when no cash session is open. Do not say a transfer/mobile payment succeeded until it is confirmed through the business’s approved channel.
7. Choose **Complete [payment method] sale** once. Wait for the success message. Avoid repeated clicks while it is pending.
8. Give the correct change. Open the receipt from its receipt number in **Recent sales** if you need to review or print it.

**Example (illustrative sample prices):** 2 Small at UGX 500 = UGX 1,000; 1 Medium at UGX 1,000 = UGX 1,000; 1 Large at UGX 2,000 = UGX 2,000. Total = UGX 4,000. If the customer gives UGX 5,000, change is 5,000 − 4,000 = UGX 1,000.

## 4. Handle stock and product problems

- If a product is not listed, do not select a different size without asking. It may be inactive, unlinked, or out of stock.
- If the system reports insufficient stock, stop the sale for that quantity and notify the owner. Do not adjust inventory yourself unless specifically assigned and trained.
- If the wrong item was added before completion, use **Remove** or correct the quantity, then re-check the total.
- If a sale has completed incorrectly, tell the owner immediately with the receipt number. Do not create a second transaction to “cancel” it. Only an OWNER can reverse a sale in the current app.
- Report damaged or stale popcorn. The system does not automatically know that a product is damaged. The owner/production operator must record approved wastage or stock adjustments.

## 5. Cash handling during a shift

- Put cash received into the drawer promptly. Give the exact change.
- Never record an owner contribution, owner withdrawal, or cash adjustment unless the owner directs and verifies it. The current app allows any active user to submit cash movements; this is not a reason to use the action without approval.
- Tell the owner immediately about a till mistake, missing cash, extra cash, customer refund, or payment terminal discrepancy.
- A bank transfer/mobile-money sale does not add notes and coins to the till. Keep non-cash confirmation separate from drawer cash.

## 6. End-of-shift cash count

If the owner assigns you to close a session:

1. Stop taking payments and verify that each sale/expense was recorded.
2. Review **Session movements** and identify cash sales and cash outflows.
3. Count notes and coins by denomination. Do not include bank or mobile-wallet balances.
4. Enter the actual count in **Actual cash counted (UGX)**.
5. Compare it to the displayed expected cash. If different, recount and tell the owner what you found. A nonzero difference requires **Closing notes (optional)** to contain an explanation before the app will close.
6. Close only with permission and after making a truthful count. Keep the signed count sheet and hand over the till as instructed.

## 7. Protect business records

- Never share a password, invent a supplier, falsify a count, or change a product price without authorization.
- Never delete records to cover mistakes. The financial workflow uses traceable reversals and adjustments.
- Do not enter training sales, test purchases, or fake expenses in the live business environment.
- Write down the page, time, receipt/purchase number, and exact error message when something fails. Contact the owner instead of repeatedly submitting the same action.

## Actions requiring owner approval

The app enforces owner-only access for **Users**, **Settings**, the Monitor API, and **Reverse sale**. By business policy, employees should also get owner approval before changing prices, linking products to stock, making stock adjustments/stocktakes, creating recipes, recording production, recording purchases or supplier payments, recording expenses, making owner cash movements, or closing a cash session. Some of those actions are not technically restricted to owners in this version; approval is a business rule until role enforcement is expanded.
