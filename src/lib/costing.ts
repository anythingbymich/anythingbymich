import { roundDecimal, roundIDR } from './format.ts';
import type { Ingredient, Product, Recipe, RecipeItem } from '../types/index.ts';

export function resolveRecipeItems(
  items: RecipeItem[],
  ingredientMap: Map<string, Ingredient>
): RecipeItem[] {
  return items.map((line) => {
    const ing = ingredientMap.get(line.ingredientId);
    if (!ing) return line;
    const unitCost = ing.costPerUnit;
    return {
      ...line,
      ingredientName: ing.name,
      unit: ing.unit,
      unitCost,
      lineCost: roundDecimal((line.quantity || 0) * unitCost, 2),
    };
  });
}

export function computeRecipeTotals(
  r: Partial<Recipe>,
  ingredientMap?: Map<string, Ingredient>
): { ingCost: number; totalBatch: number; unitCost: number } {
  const items = ingredientMap ? resolveRecipeItems(r.items || [], ingredientMap) : r.items || [];
  const ingCost = items.reduce((sum, line) => sum + (line.lineCost || 0), 0);
  const totalBatch = roundIDR(ingCost + (r.laborCost || 0) + (r.overheadCost || 0));
  const yieldQty = Math.max(0.01, Number(r.yieldQty) || 1);
  const unitCost = roundDecimal(totalBatch / yieldQty, 4);
  return { ingCost: roundIDR(ingCost), totalBatch, unitCost };
}

export function computeProductUnitCost(
  p: Partial<Product>,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>
): number {
  if (p.recipeId) {
    const rec = recipeMap.get(p.recipeId);
    if (rec && typeof p.grams === 'number') {
      const { unitCost: recipeUnitCost } = computeRecipeTotals(rec, ingredientMap);
      const grams = Math.max(0, Number(p.grams) || 0);
      const pkg = Math.max(0, roundIDR(Number(p.packagingCost) || 0));
      return roundIDR(recipeUnitCost * grams + pkg);
    }
  }
  return Math.max(0, roundIDR(Number(p.unitCost) || 0));
}
