# 06 — Inventory and Production Guide

## 1. The two kinds of stock

- **Raw materials** are ingredients and supplies consumed during production: kernels, oil, salt, sugar, or packaging when tracked as inventory.
- **Finished goods** are products ready for sale, such as a small or large packaged popcorn item. A finished good must be linked to a catalog product before the POS can sell it.
- **Quantity on hand** is the system’s current stock. It is a calculated business record, not a physical sensor.
- **Unit of measure** says how quantity is expressed: for example, kg, g, L, ml, pack, or pcs.
- **Reorder level** is the threshold below which the owner should investigate replenishment. It is an alert threshold, not an automatic purchase order.

The Products page now creates a linked finished-goods item in pcs for new products. Legacy products without a link show **Link finished-goods stock**. Verify there is no existing item before using that link; it starts at zero stock.

## 2. How stock changes

| Business event | Typical quantity change |
|---|---|
| Purchase received | Raw material or finished-goods stock increases. Average unit cost is recalculated from the prior stock value and received purchase cost. |
| Production ingredient use | Raw-material stock decreases by actual quantity used, converted into the inventory unit. |
| Production output | Finished-goods stock increases by actual finished output only. |
| POS sale | Finished-goods stock decreases by quantity sold. The sale records cost snapshots for COGS. |
| Sale reversal | Recorded sold quantity is restored; historical cost is used to restore the inventory value. |
| Stock adjustment | Authorized increase/decrease creates a stock movement, reason, and accounting effect. |
| Physical stocktake | Physical count is compared with recorded quantity; the accepted variance updates stock and keeps a stocktake record. |

Do not add stock from a purchase and then add it again with an adjustment. Do not reduce stock for production damage if the production batch already recorded that damage and only actual good output entered finished inventory; avoid double-counting losses.

## 3. Units and conversions

The current conversion helper supports mass conversions between **kg** and **g**, volume conversions between **L** and **ml**, and identical units (factor 1). It does not convert mass to volume, “bag” to “piece,” or arbitrary pack sizes. Set recipe units that are compatible with the ingredient’s inventory unit. Example: a recipe can use 250 g of an ingredient whose stock is tracked in kg; the app converts 250 g to 0.25 kg.

If a unit is incompatible, the system rejects recipe/batch/purchase validation. Do not choose a false unit simply to pass validation. Ask the owner to standardize the unit and conversion approach first.

## 4. Create and use inventory items

In **Inventory → Add inventory item**:

1. Enter a unique **SKU** and **Item name**.
2. Select the correct type: **RAW_MATERIAL** or **FINISHED_GOOD**.
3. Choose a unit and set **Low-stock threshold**.
4. If creating a finished good from this screen, link it to the correct product. Product creation is the simpler route for new sellable products because it also creates the stock link.
5. Save. The item starts at zero stock; it does not create an opening quantity.

Use **Inventory items** to view stock, unit, reorder threshold, active status, and recent information. Deactivation stops using an item in ordinary selection but is not a stock disposal or deletion.

## 5. Record stock adjustments and physical counts

### Adjustment

Use **Adjust stock** only for an approved, explained correction (for example, a verified opening count or documented damage not already recorded). Select the item, direction, quantity, and reason. The app writes a `StockMovement`, updates `currentStock`, and posts the accounting impact: an increase debits inventory and credits an adjustment/COGS account; a decrease debits expense/COGS and credits inventory. Confirm the exact account behavior with the accountant for unusual circumstances.

### Stocktake

1. Go to **Physical stocktake**.
2. Select one inventory item and count the real quantity in its displayed unit.
3. Enter **Physical count** and a reason such as “weekly count, shelf A, counted by two staff.”
4. Compare the system quantity and variance. Recount if the variance is unexpected.
5. Record and reconcile only after the owner accepts the count. The history keeps system quantity, physical quantity, variance, reason, and movement reference.

When a count differs, investigate before recording: unentered receiving, an omitted sale, a batch with the wrong ingredient quantity, a unit mismatch, damage, theft, or a counting error. An adjustment changes the record; it does not explain the cause by itself.

## 6. Inventory value and cost

The system stores an **average unit cost** for inventory. When a purchase is received, it calculates a new weighted average based on previous quantity/value plus the new quantity/value. Production costs use actual ingredients consumed multiplied by the ingredient’s average unit cost. Output is added to finished goods at batch cost per actual good output. POS uses recorded finished-goods costs to calculate COGS.

The report’s current inventory value is calculated as on-hand quantity × average unit cost for active items. It is an estimate based on the application’s entries. It may be unreliable if opening quantities/costs, purchases, counts, damage, or legacy records were not correctly recorded. It is not a physical appraisal or independently audited valuation.

## 7. Recipes and Bill of Materials (BOM)

A **recipe** is the planned ingredient list for one stated output. **Bill of Materials (BOM)** is another name for the list of materials needed to make a product. A recipe is versioned: saving a new recipe for a product replaces its active version while keeping older versions as history.

To create one, open **Production → Create recipe**:

1. Select the active product with finished-goods inventory.
2. Enter **Recipe name** and **Output yield** (the quantity of finished product the ingredient list is intended to make).
3. Add each active raw-material inventory item, select a compatible unit, and enter its planned quantity.
4. Add optional notes and save the recipe version.

Expected consumption for a batch is:

```text
expected ingredient quantity = recipe quantity × planned batch output ÷ recipe output yield
```

This scales the recipe’s planned materials up or down for a different batch size.

## 8. Production batch step by step

Open **Production → Record production batch**:

1. Select the active recipe.
2. Enter the actual **Production date** (the date the batch was made), **Planned output**, **Actual finished output**, and **Damaged / rejected output**.
3. For every recipe ingredient, review the system’s expected amount and enter the **actual amount used**. This is essential: the app deducts actual usage, not merely the recipe estimate.
4. Add notes for unusual yield, quality, damage, or measuring conditions.
5. Submit once and wait for confirmation.
6. Review the batch in **Recent production batches**. The row shows date, product, finished/damaged output, cost, and ingredient variance/wastage details.

Server rules require a positive planned output and positive actual finished output, a recipe with active raw materials, enough stock, and compatible units. Actual good output plus damaged output cannot exceed planned output. The application does not enforce a food-safety release check or a supervisor sign-off; the business must define those controls.

## 9. Illustrative popcorn production example

**Every quantity and cost below is hypothetical training data, not a K.E recipe or actual cost.**

Assume a recipe yields 10 bags and lists:

| Ingredient | Recipe amount for 10 bags | Illustrative average cost |
|---|---:|---:|
| Kernels | 2.0 kg | UGX 4,000 per kg |
| Oil | 0.5 L | UGX 6,000 per L |
| Salt | 0.1 kg | UGX 1,000 per kg |

An operator plans 20 bags. Expected use doubles:

- Kernels: 2.0 × 20 ÷ 10 = **4.0 kg**
- Oil: 0.5 × 20 ÷ 10 = **1.0 L**
- Salt: 0.1 × 20 ÷ 10 = **0.2 kg**

After cooking and packaging, the operator records 18 good bags, 2 damaged/rejected bags, and actual use of 4.2 kg kernels, 0.9 L oil, and 0.2 kg salt. Good output plus damage equals planned output: 18 + 2 = 20.

Actual ingredient cost:

```text
Kernels: 4.2 kg × UGX 4,000 = UGX 16,800
Oil:     0.9 L  × UGX 6,000 = UGX  5,400
Salt:    0.2 kg × UGX 1,000 = UGX    200
Total illustrative batch cost             = UGX 22,400
```

The ingredient variance is +0.2 kg kernels (more used than expected), −0.1 L oil (less used than expected), and zero salt. Positive overuse is displayed as ingredient wastage; using less is shown as a negative variance, not positive wastage. Actual ingredient stock is reduced by the entered use. Eighteen good bags are added to finished stock; the two damaged bags are not available to sell. At a simple illustration, batch cost divided by 18 good bags is UGX 1,244.444… per good bag, rounded by the system for stored unit cost. The system’s actual average-cost formulas and decimal rounding determine the posted stock value.

The current ledger moves the total ingredient cost into finished-goods inventory and divides it across actual good output. It records damaged quantity, but does not create a separate scrap-cost expense/accounting line for those two damaged bags. This means the cost of wasted ingredients is carried in the cost of the good output in the current costing approach; treat wastage cost reporting as incomplete.

The business should define how to document the disposition of damaged goods (discarded, reworked, or otherwise controlled) outside the quantity entry. A “damaged” quantity should not be counted as saleable stock.

## 10. Reconcile stock across the full cycle

For each raw material:

```text
expected ending quantity = opening quantity + purchases + stock increases − production use − other approved decreases
```

For each finished product:

```text
expected ending quantity = opening quantity + good production output + approved increases − POS sales − approved decreases
```

Then physically count, compare by the same unit, inspect stock movements, and record an approved stocktake. Do not compare kilograms with grams without conversion. Reconcile high-turnover items more often than slow-moving items.

See [02 — Owner Operations Manual](02-Owner-Operations-Manual.md) for purchase and cash steps, and [07 — Practical Training Exercises](07-Practical-Training-Exercises.md) for a safe practice batch.
