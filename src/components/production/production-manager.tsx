"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionJump } from "@/components/ui/section-jump";
import { Input } from "@/components/ui/input";
import {
  createRecipe,
  recordProductionBatch,
} from "../../../app/(app)/production/actions";
import { formatUGX } from "@/lib/currency";
import { initialFormActionState } from "@/lib/form-action-state";
import { getUnitConversionFactor } from "@/lib/units/conversion";

interface IngredientOption {
  id: string;
  name: string;
  sku: string;
  currentStock: string;
  unit: { id: string; symbol: string };
}

interface ProductionManagerProps {
  batchRequestKey: string;
  units: Array<{ id: string; name: string; symbol: string }>;
  products: Array<{ id: string; name: string; size: string | null }>;
  ingredients: IngredientOption[];
  recipes: Array<{
    id: string;
    name: string;
    version: number;
    yieldQty: string;
    productName: string;
    ingredients: Array<{
      id: string;
      inventoryItemId: string;
      name: string;
      quantity: string;
      unitId: string;
      unit: string;
    }>;
  }>;
  batches: Array<{
    id: string;
    batchNumber: string;
    productionDate: string;
    actualQty: string;
    wastageQty: string;
    totalBatchCost: string;
    productName: string;
    recipeName: string;
    consumptions: Array<{
      id: string;
      name: string;
      expectedQty: string;
      actualQty: string;
      varianceQty: string;
      wastageQty: string;
      unit: string;
    }>;
  }>;
}

interface RecipeIngredient {
  inventoryItemId: string;
  unitId: string;
  quantity: string;
}

function ActionMessage({
  error,
  message,
}: {
  error: boolean;
  message: string;
}) {
  if (!message) return null;

  return (
    <p
      role={error ? "alert" : "status"}
      className={`mt-3 text-sm ${error ? "text-red-600" : "text-emerald-700"}`}
    >
      {message}
    </p>
  );
}

function formatQuantity(value: string) {
  return new Intl.NumberFormat("en-UG", {
    maximumFractionDigits: 4,
  }).format(Number(value));
}

export function ProductionManager({
  batchRequestKey,
  units,
  products,
  ingredients,
  recipes,
  batches,
}: ProductionManagerProps) {
  const [recipeIngredients, setRecipeIngredients] = useState<
    RecipeIngredient[]
  >([]);
  const [selectedIngredientId, setSelectedIngredientId] = useState("");
  const [selectedBatchRecipeId, setSelectedBatchRecipeId] = useState("");
  const [plannedBatchQty, setPlannedBatchQty] = useState("");
  const [actualIngredientQuantities, setActualIngredientQuantities] =
    useState<Record<string, string>>({});
  const [recipeState, recipeAction, recipePending] = useActionState(
    async (previousState: typeof initialFormActionState, formData: FormData) => {
      const result = await createRecipe(previousState, formData);
      if (!result.error) {
        setRecipeIngredients([]);
        setSelectedIngredientId("");
      }
      return result;
    },
    initialFormActionState
  );
  const [batchState, batchAction, batchPending] = useActionState(
    async (
      previousState: typeof initialFormActionState,
      formData: FormData
    ) => {
      const result = await recordProductionBatch(previousState, formData);
      if (!result.error) {
        setSelectedBatchRecipeId("");
        setPlannedBatchQty("");
        setActualIngredientQuantities({});
      }
      return result;
    },
    initialFormActionState
  );
  const ingredientsById = new Map(
    ingredients.map((ingredient) => [ingredient.id, ingredient])
  );
  const selectedBatchRecipe = recipes.find(
    (recipe) => recipe.id === selectedBatchRecipeId
  );

  function getExpectedConsumption(
    recipeQuantity: string,
    recipeYield: string
  ) {
    const planned = Number(plannedBatchQty);
    if (!Number.isFinite(planned) || planned <= 0) return "";
    return ((Number(recipeQuantity) * planned) / Number(recipeYield)).toFixed(4);
  }

  function addIngredient() {
    if (
      !selectedIngredientId ||
      recipeIngredients.some(
        (ingredient) => ingredient.inventoryItemId === selectedIngredientId
      )
    ) {
      return;
    }

    setRecipeIngredients((current) => [
      ...current,
      {
        inventoryItemId: selectedIngredientId,
        unitId: ingredientsById.get(selectedIngredientId)?.unit.id ?? "",
        quantity: "1",
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <SectionJump sections={[
        { id: "production-actions", label: "Create recipe or record batch" },
        { id: "production-recipes", label: "Active recipes" },
        { id: "production-batches", label: "Recent production batches" },
      ]} />
      <div id="production-actions" className="scroll-mt-24 grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <details open={products.length === 0 || ingredients.length === 0}>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Create recipe
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Choose recipe units such as g or ml; stock consumption is
                converted to the item&apos;s inventory unit.
              </span>
            </summary>
          {products.length === 0 || ingredients.length === 0 ? (
            <p className="text-sm text-amber-800">
              Create a product with finished-goods inventory and at least one
              active raw-material inventory item before adding a recipe.
            </p>
          ) : (
            <form action={recipeAction} className="space-y-4">
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(recipeIngredients)}
              />
              <div>
                <label
                  htmlFor="recipeProduct"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Finished product
                </label>
                <select
                  id="recipeProduct"
                  name="productId"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Select a product
                  </option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {[product.name, product.size].filter(Boolean).join(" ")}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="recipeName"
                  name="name"
                  label="Recipe name"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Standard batch"
                />
                <Input
                  id="recipeYield"
                  name="yieldQty"
                  label="Output yield"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  defaultValue="1"
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <label
                    htmlFor="recipeIngredient"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Raw material
                  </label>
                  <select
                    id="recipeIngredient"
                    value={selectedIngredientId}
                    onChange={(event) =>
                      setSelectedIngredientId(event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">Select an ingredient</option>
                    {ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="self-end"
                  disabled={
                    !selectedIngredientId ||
                    recipeIngredients.some(
                      (ingredient) =>
                        ingredient.inventoryItemId === selectedIngredientId
                    )
                  }
                  onClick={addIngredient}
                >
                  Add ingredient
                </Button>
              </div>
              {recipeIngredients.length > 0 && (
                <div className="space-y-2">
                  {recipeIngredients.map((ingredient) => {
                    const item = ingredientsById.get(
                      ingredient.inventoryItemId
                    );
                    if (!item) return null;
                    const selectedUnit = units.find(
                      (unit) => unit.id === ingredient.unitId
                    );
                    const compatibleUnits = units.filter(
                      (unit) =>
                        getUnitConversionFactor(
                          unit.symbol,
                          item.unit.symbol
                        ) !== null
                    );
                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-[minmax(0,1fr)_6rem_7rem_auto] items-center gap-2 rounded-xl border border-gray-200 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.currentStock} {item.unit.symbol} available
                          </p>
                        </div>
                        <select
                          aria-label={`Recipe unit for ${item.name}`}
                          value={ingredient.unitId}
                          onChange={(event) =>
                            setRecipeIngredients((current) =>
                              current.map((entry) =>
                                entry.inventoryItemId === item.id
                                  ? { ...entry, unitId: event.target.value }
                                  : entry
                              )
                            )
                          }
                          className="w-full rounded-xl border border-gray-300 bg-white px-2 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                        >
                          {compatibleUnits.map((unit) => (
                            <option key={unit.id} value={unit.id}>
                              {unit.symbol}
                            </option>
                          ))}
                        </select>
                        <Input
                          id={`recipe-ingredient-${item.id}`}
                          label={`Qty (${selectedUnit?.symbol ?? item.unit.symbol})`}
                          type="number"
                          min="0.0001"
                          step="0.0001"
                          value={ingredient.quantity}
                          onChange={(event) =>
                            setRecipeIngredients((current) =>
                              current.map((entry) =>
                                entry.inventoryItemId === item.id
                                  ? { ...entry, quantity: event.target.value }
                                  : entry
                              )
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecipeIngredients((current) =>
                              current.filter(
                                (entry) =>
                                  entry.inventoryItemId !== item.id
                              )
                            )
                          }
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                          aria-label={`Remove ${item.name}`}
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div>
                <label
                  htmlFor="recipeNotes"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="recipeNotes"
                  name="notes"
                  maxLength={250}
                  rows={2}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                disabled={recipePending || recipeIngredients.length === 0}
              >
                {recipePending ? "Saving recipe..." : "Save recipe version"}
              </Button>
              <ActionMessage
                error={recipeState.error}
                message={recipeState.message}
              />
            </form>
          )}
          </details>
        </Card>

        <Card>
          <details open={recipes.length === 0}>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Record production batch
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Expected ingredient use follows planned output. Enter actual
                quantities used to record variances and wastage.
              </span>
            </summary>
          {recipes.length === 0 ? (
            <p className="text-sm text-gray-500">
              Create an active recipe before recording production.
            </p>
          ) : (
            <form action={batchAction} className="space-y-4">
              <input type="hidden" name="requestKey" value={batchRequestKey} />
              <div>
                <label
                  htmlFor="productionRecipe"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Recipe
                </label>
                <select
                  id="productionRecipe"
                  name="recipeId"
                  required
                  value={selectedBatchRecipeId}
                  onChange={(event) => {
                    setSelectedBatchRecipeId(event.target.value);
                    setActualIngredientQuantities({});
                  }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Select a recipe
                  </option>
                  {recipes.map((recipe) => (
                    <option key={recipe.id} value={recipe.id}>
                      {recipe.productName} · {recipe.name} (v{recipe.version})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="productionDate"
                  name="productionDate"
                  label="Production date"
                  type="date"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  id="plannedQty"
                  name="plannedQty"
                  label="Planned output"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  value={plannedBatchQty}
                  onChange={(event) => setPlannedBatchQty(event.target.value)}
                  required
                />
                <Input
                  id="actualQty"
                  name="actualQty"
                  label="Actual finished output"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  required
                />
                <Input
                  id="wastageQty"
                  name="wastageQty"
                  label="Damaged / rejected output"
                  type="number"
                  min="0"
                  step="0.0001"
                  required
                />
              </div>
              {selectedBatchRecipe && (
                <div className="space-y-3 rounded-xl border border-gray-200 p-4">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      Actual ingredient quantities used
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Expected quantities are suggested from planned output.
                      Replace each with the quantity actually used.
                    </p>
                  </div>
                  {selectedBatchRecipe.ingredients.map((recipeIngredient) => {
                    const inventoryItem = ingredientsById.get(
                      recipeIngredient.inventoryItemId
                    );
                    const expectedQuantity = getExpectedConsumption(
                      recipeIngredient.quantity,
                      selectedBatchRecipe.yieldQty
                    );
                    const enteredQuantity =
                      actualIngredientQuantities[
                        recipeIngredient.inventoryItemId
                      ] ?? expectedQuantity;
                    return (
                      <div
                        key={recipeIngredient.id}
                        className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-[minmax(0,1fr)_10rem]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {recipeIngredient.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Expected: {expectedQuantity || "enter planned output"}{" "}
                            {recipeIngredient.unit}
                            {inventoryItem && (
                              <>
                                {" "}
                                · Stock: {inventoryItem.currentStock}{" "}
                                {inventoryItem.unit.symbol}
                              </>
                            )}
                          </p>
                        </div>
                        <Input
                          id={`actual-consumption-${recipeIngredient.inventoryItemId}`}
                          label={`Actual used (${recipeIngredient.unit})`}
                          type="number"
                          min="0"
                          step="0.0001"
                          value={enteredQuantity}
                          onChange={(event) =>
                            setActualIngredientQuantities((current) => ({
                              ...current,
                              [recipeIngredient.inventoryItemId]:
                                event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              <input
                type="hidden"
                name="consumptions"
                value={JSON.stringify(
                  selectedBatchRecipe
                    ? selectedBatchRecipe.ingredients.map((item) => ({
                        inventoryItemId: item.inventoryItemId,
                        quantity:
                          actualIngredientQuantities[item.inventoryItemId] ??
                          getExpectedConsumption(
                            item.quantity,
                            selectedBatchRecipe.yieldQty
                          ),
                      }))
                    : []
                )}
              />
              <div>
                <label
                  htmlFor="batchNotes"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="batchNotes"
                  name="notes"
                  maxLength={250}
                  rows={2}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <Button type="submit" disabled={batchPending}>
                {batchPending ? "Recording batch..." : "Record production"}
              </Button>
              <ActionMessage
                error={batchState.error}
                message={batchState.message}
              />
            </form>
          )}
          </details>
        </Card>
      </div>

      <Card id="production-recipes">
        <CardHeader
          title="Active recipes"
          description="Saving a new recipe for a product replaces its active version."
        />
        {recipes.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No active recipes yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {recipes.map((recipe) => (
              <div
                key={recipe.id}
                className="rounded-xl border border-gray-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {recipe.productName}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {recipe.name} · yield {recipe.yieldQty}
                    </p>
                  </div>
                  <Badge tone="amber">v{recipe.version}</Badge>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-gray-600">
                  {recipe.ingredients.map((ingredient) => (
                    <li key={ingredient.id}>
                      {ingredient.name}: {ingredient.quantity} {ingredient.unit}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card id="production-batches">
        <CardHeader
          title="Recent production batches"
          description="Latest recorded output and calculated material cost"
        />
        {batches.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No production batches recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Batch</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Product / Recipe</th>
                  <th className="px-4 py-3 text-right font-semibold">Output</th>
                  <th className="px-4 py-3 text-right font-semibold">Material cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                      {batch.batchNumber}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {batch.productionDate}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-gray-800">
                        {batch.productName}
                      </p>
                      <p className="text-xs text-gray-500">{batch.recipeName}</p>
                      {batch.consumptions.length > 0 && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs font-semibold text-amber-700">
                            Ingredient usage and variance
                          </summary>
                          <ul className="mt-2 space-y-2">
                            {batch.consumptions.map((consumption) => {
                              const variance = Number(consumption.varianceQty);
                              const wastage = Number(consumption.wastageQty);
                              return (
                                <li
                                  key={consumption.id}
                                  className="rounded-lg bg-gray-50 p-2 text-xs"
                                >
                                  <p className="font-semibold text-gray-800">
                                    {consumption.name}
                                  </p>
                                  <p className="mt-1 text-gray-600">
                                    Expected {formatQuantity(consumption.expectedQty)}{" "}
                                    {consumption.unit} · Used{" "}
                                    {formatQuantity(consumption.actualQty)}{" "}
                                    {consumption.unit}
                                  </p>
                                  <p
                                    className={`mt-1 font-medium ${
                                      variance > 0
                                        ? "text-amber-800"
                                        : variance < 0
                                          ? "text-emerald-700"
                                          : "text-gray-500"
                                    }`}
                                  >
                                    Variance {variance > 0 ? "+" : ""}
                                    {formatQuantity(consumption.varianceQty)}{" "}
                                    {consumption.unit}
                                    {wastage > 0 &&
                                      ` · Wastage ${formatQuantity(consumption.wastageQty)} ${consumption.unit}`}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>
                        </details>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">
                      {batch.actualQty} finished · {batch.wastageQty} damaged
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      {formatUGX(batch.totalBatchCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
