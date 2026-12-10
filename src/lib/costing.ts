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

export function generateProductSku(
  name: string,
  existingProducts: Product[],
  excludeId?: string
): string {
  const withoutCopy = (name || '')
    .replace(/\((copy|salinan)\)/gi, ' ')
    .trim();
  const words = withoutCopy
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (words.length === 0) return '';

  let prefix = words.slice(0, 2).join(' ').toUpperCase();
  if (prefix.length > 28) {
    const first = words[0].toUpperCase();
    prefix = first.length <= 28 ? first : first.slice(0, 28);
  }

  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}\\s*-\\s*(\\d+)$`, 'i');

  let maxNum = 0;
  for (const prod of existingProducts) {
    if (excludeId && prod.id === excludeId) continue;
    const match = (prod.sku || '').trim().match(pattern);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  return `${prefix} - ${maxNum + 1}`;
}
