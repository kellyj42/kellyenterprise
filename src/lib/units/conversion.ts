const unitFactors = new Map<string, { dimension: string; toBase: string }>([
  ["kg", { dimension: "mass", toBase: "1" }],
  ["g", { dimension: "mass", toBase: "0.001" }],
  ["L", { dimension: "volume", toBase: "1" }],
  ["ml", { dimension: "volume", toBase: "0.001" }],
]);

export function getUnitConversionFactor(
  fromSymbol: string,
  toSymbol: string
): string | null {
  if (fromSymbol === toSymbol) return "1";

  const from = unitFactors.get(fromSymbol);
  const to = unitFactors.get(toSymbol);
  if (!from || !to || from.dimension !== to.dimension) return null;

  const numerator = Number(from.toBase);
  const denominator = Number(to.toBase);
  return String(numerator / denominator);
}
