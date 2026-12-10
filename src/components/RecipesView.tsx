import React, { useMemo, useState } from 'react';
import { Calculator, Copy, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatIDR, formatNumber, roundDecimal, roundIDR } from '../lib/format.ts';
import type { Recipe, RecipeItem } from '../types/index.ts';

interface Props {
  onOpenCalculator: (recipeId: string) => void;
}

export const RecipesView: React.FC<Props> = ({ onOpenCalculator }) => {
  const { t, recipes, ingredients, upsertRecord, deleteRecord } = useWorkspace();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Recipe> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);

  const ingredientMap = useMemo(
    () => new Map(ingredients.map((i) => [i.id, i])),
    [ingredients]
  );

  const resolveItems = (items: RecipeItem[]): RecipeItem[] =>
    items.map((line) => {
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [recipes, search]);

  const computeRecipeTotals = (r: Partial<Recipe>) => {
    const ingCost = (r.items || []).reduce((sum, line) => sum + (line.lineCost || 0), 0);
    const totalBatch = roundIDR(
      ingCost + (r.packagingCost || 0) + (r.laborCost || 0) + (r.overheadCost || 0)
    );
    const yieldQty = Math.max(0.01, Number(r.yieldQty) || 1);
    const unitCost = roundIDR(totalBatch / yieldQty);
    return { ingCost: roundIDR(ingCost), totalBatch, unitCost };
  };

  const openNew = () => {
    setIsNew(true);
    setIsDuplicating(false);
    setEditing({
      name: '',
      category: '',
      yieldQty: 1,
      yieldUnit: 'pcs',
      packagingCost: 0,
      laborCost: 0,
      overheadCost: 0,
      notes: '',
      items: [],
    });
  };

  const openEdit = (r: Recipe) => {
    setIsNew(false);
    setIsDuplicating(false);
    setEditing({ ...r, items: resolveItems(r.items) });
  };

  const openDuplicate = (r: Recipe) => {
    setIsNew(true);
    setIsDuplicating(true);
    setEditing({
      name: `${r.name} ${t.recipes.copySuffix}`,
      category: r.category || '',
      yieldQty: r.yieldQty,
      yieldUnit: r.yieldUnit,
      packagingCost: r.packagingCost || 0,
      laborCost: r.laborCost || 0,
      overheadCost: r.overheadCost || 0,
      notes: r.notes || '',
      items: resolveItems(r.items).map((it) => ({ ...it })),
    });
  };

  const addIngredientLine = () => {
    if (!editing) return;
    const first = ingredients[0];
    const line: RecipeItem = first
      ? {
          ingredientId: first.id,
          ingredientName: first.name,
          quantity: 100,
          unit: first.unit,
          unitCost: first.costPerUnit,
          lineCost: roundDecimal(100 * first.costPerUnit, 2),
        }
      : {
          ingredientId: 'custom',
          ingredientName: 'Ingredient',
          quantity: 1,
          unit: 'g',
          unitCost: 0,
          lineCost: 0,
        };
    setEditing({ ...editing, items: [...(editing.items || []), line] });
  };

  const updateLine = (idx: number, patch: Partial<RecipeItem>) => {
    if (!editing) return;
    const next = [...(editing.items || [])];
    const current = { ...next[idx], ...patch };
    if (patch.ingredientId) {
      const found = ingredients.find((i) => i.id === patch.ingredientId);
      if (found) {
        current.ingredientName = found.name;
        current.unit = found.unit;
        current.unitCost = found.costPerUnit;
      }
    }
    current.lineCost = roundDecimal((current.quantity || 0) * (current.unitCost || 0), 2);
    next[idx] = current;
    setEditing({ ...editing, items: next });
  };

  const removeLine = (idx: number) => {
    if (!editing) return;
    const next = [...(editing.items || [])];
    next.splice(idx, 1);
    setEditing({ ...editing, items: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim()) return;
    await upsertRecord<Recipe>(
      'recipes',
      {
        id: editing.id || '',
        name: editing.name.trim(),
        category: (editing.category || '').trim(),
        yieldQty: Math.max(0.1, roundDecimal(Number(editing.yieldQty) || 1, 2)),
        yieldUnit: (editing.yieldUnit || 'pcs').trim(),
        packagingCost: Math.max(0, roundIDR(Number(editing.packagingCost) || 0)),
        laborCost: Math.max(0, roundIDR(Number(editing.laborCost) || 0)),
        overheadCost: Math.max(0, roundIDR(Number(editing.overheadCost) || 0)),
        notes: (editing.notes || '').trim(),
        items: editing.items || [],
      },
      isNew
    );
    setEditing(null);
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.recipes.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.recipes.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.recipes.addRecipe}
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#7E5C6B] dark:text-[#B5A8AD] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.common.search}
          className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-10 text-center space-y-2 shadow-xs">
          <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
          <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.recipes.emptyHint}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((recipe) => {
            const liveItems = resolveItems(recipe.items);
            const totals = computeRecipeTotals({ ...recipe, items: liveItems });
            return (
              <div
                key={recipe.id}
                className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-5 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">{recipe.name}</h3>
                      <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">
                        {recipe.category || t.nav.recipes} · {t.recipes.yieldQty}:{' '}
                        <span className="font-mono tabular-nums">
                          {formatNumber(recipe.yieldQty, 2)} {recipe.yieldUnit}
                        </span>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openDuplicate(recipe)}
                        title={t.recipes.duplicateRecipe}
                        aria-label={t.recipes.duplicateRecipe}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#D6407E] dark:hover:text-[#D99AA7] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(recipe)}
                        title={t.common.edit}
                        aria-label={t.common.edit}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecord('recipes', recipe.id)}
                        title={t.common.delete}
                        aria-label={t.common.delete}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-[#F5D6E3] dark:border-[#393236] pt-3 space-y-1.5 text-xs">
                    {liveItems.slice(0, 4).map((line, i) => (
                      <div key={i} className="flex items-center justify-between text-[#7E5C6B] dark:text-[#B5A8AD]">
                        <span className="truncate pr-2">
                          {line.ingredientName} ({formatNumber(line.quantity, 2)} {line.unit})
                        </span>
                        <span className="font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                          {formatIDR(line.lineCost)}
                        </span>
                      </div>
                    ))}
                    {liveItems.length > 4 && (
                      <div className="text-[#7E5C6B] dark:text-[#B5A8AD]">+{liveItems.length - 4} more</div>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#F5D6E3] dark:border-[#393236] pt-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{t.recipes.costPerUnit}</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#D6407E] dark:text-[#D99AA7]">
                      {formatIDR(totals.unitCost)}
                    </div>
                    <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono tabular-nums">
                      {t.recipes.totalBatchCost}: {formatIDR(totals.totalBatch)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(recipe.id)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30] whitespace-nowrap transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
                    {t.recipes.useInCalculator}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full sm:max-w-2xl bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {isDuplicating ? t.recipes.duplicateRecipe : isNew ? t.recipes.addRecipe : t.recipes.editRecipe}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label={t.common.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#211E20]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.name} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.category}
                </label>
                <input
                  type="text"
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.yieldQty} *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  required
                  value={editing.yieldQty ?? 1}
                  onChange={(e) => setEditing({ ...editing, yieldQty: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.yieldUnit} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.yieldUnit || ''}
                  onChange={(e) => setEditing({ ...editing, yieldUnit: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.packagingCost}
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.packagingCost ?? 0}
                  onChange={(e) => setEditing({ ...editing, packagingCost: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.laborCost}
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.laborCost ?? 0}
                  onChange={(e) => setEditing({ ...editing, laborCost: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.recipes.overheadCost}
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.overheadCost ?? 0}
                  onChange={(e) => setEditing({ ...editing, overheadCost: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#F5D6E3] dark:border-[#393236] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                  {t.recipes.ingredientsList}
                </span>
                <button
                  type="button"
                  onClick={addIngredientLine}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
                  {t.recipes.addLine}
                </button>
              </div>

              {(editing.items || []).map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <select
                      value={line.ingredientId}
                      onChange={(e) => updateLine(idx, { ingredientId: e.target.value })}
                      className="w-full min-h-[40px] px-2.5 text-xs bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    >
                      <option value="">{t.recipes.selectIngredient}</option>
                      {ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} ({formatIDR(ing.costPerUnit)}/{ing.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-2.5 text-xs font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    />
                  </div>
                  <div className="col-span-3 text-right font-mono tabular-nums text-xs text-[#361E28] dark:text-[#F5EFF1]">
                    {formatIDR(line.lineCost)}
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                {t.common.notes}
              </label>
              <textarea
                rows={2}
                value={editing.notes || ''}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#F5D6E3] dark:border-[#393236]">
              <div className="text-xs font-mono tabular-nums text-[#7E5C6B] dark:text-[#B5A8AD]">
                {t.recipes.costPerUnit}:{' '}
                <strong className="text-[#D6407E] dark:text-[#D99AA7]">
                  {formatIDR(computeRecipeTotals(editing).unitCost)}
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896]"
                >
                  {t.common.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
