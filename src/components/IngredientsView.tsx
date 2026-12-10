import React, { useMemo, useState } from 'react';
import { AlertCircle, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { computeProductUnitCost } from '../lib/costing.ts';
import { formatIDR, formatNumber, roundDecimal } from '../lib/format.ts';
import type { Ingredient, Product, Recipe } from '../types/index.ts';

export const IngredientsView: React.FC = () => {
  const { t, ingredients, recipes, products, hideSensitivePrices, upsertRecord, deleteRecord, showToast } = useWorkspace();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');
  const [editing, setEditing] = useState<Partial<Ingredient> | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients
      .filter((item) => {
        if (stockFilter === 'low' && item.stockQty > item.minStockQty) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.supplier || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [ingredients, search, stockFilter]);

  const totalInventoryValue = useMemo(
    () => ingredients.reduce((sum, i) => sum + i.stockQty * i.costPerUnit, 0),
    [ingredients]
  );

  const openNew = () => {
    setIsNew(true);
    setEditing({
      name: '',
      unit: 'g',
      costPerUnit: 0,
      stockQty: 0,
      minStockQty: 0,
      supplier: '',
    });
  };

  const openEdit = (item: Ingredient) => {
    setIsNew(false);
    setEditing({ ...item });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim() || !editing.unit?.trim()) return;
    const savedIngredient = await upsertRecord<Ingredient>(
      'ingredients',
      {
        id: editing.id || '',
        name: editing.name.trim(),
        unit: editing.unit.trim(),
        costPerUnit: Math.max(0, roundDecimal(Number(editing.costPerUnit) || 0, 2)),
        stockQty: Math.max(0, roundDecimal(Number(editing.stockQty) || 0, 2)),
        minStockQty: Math.max(0, roundDecimal(Number(editing.minStockQty) || 0, 2)),
        supplier: (editing.supplier || '').trim(),
      },
      isNew
    );

    if (!isNew) {
      let updatedRecipesCount = 0;
      const updatedRecipeIds = new Set<string>();
      const nextRecipeMap = new Map(recipes.map((r) => [r.id, r]));

      for (const rec of recipes) {
        let changed = false;
        const nextItems = rec.items.map((line) => {
          if (line.ingredientId !== savedIngredient.id) return line;
          const nextUnitCost = savedIngredient.costPerUnit;
          const nextLineCost = roundDecimal((line.quantity || 0) * nextUnitCost, 2);
          if (
            line.unitCost !== nextUnitCost ||
            line.lineCost !== nextLineCost ||
            line.ingredientName !== savedIngredient.name ||
            line.unit !== savedIngredient.unit
          ) {
            changed = true;
            return {
              ...line,
              ingredientName: savedIngredient.name,
              unit: savedIngredient.unit,
              unitCost: nextUnitCost,
              lineCost: nextLineCost,
            };
          }
          return line;
        });

        if (changed) {
          updatedRecipesCount += 1;
          updatedRecipeIds.add(rec.id);
          const updatedRec: Recipe = { ...rec, items: nextItems };
          nextRecipeMap.set(rec.id, updatedRec);
          await upsertRecord<Recipe>(
            'recipes',
            updatedRec,
            false,
            true
          );
        }
      }

      if (updatedRecipeIds.size > 0) {
        const nextIngredientMap = new Map(ingredients.map((i) => [i.id, i]));
        nextIngredientMap.set(savedIngredient.id, savedIngredient);
        for (const prod of products) {
          if (!prod.recipeId || !updatedRecipeIds.has(prod.recipeId) || typeof prod.grams !== 'number') continue;
          const nextUnitCost = computeProductUnitCost(prod, nextRecipeMap, nextIngredientMap);
          if (prod.unitCost !== nextUnitCost) {
            await upsertRecord<Product>(
              'products',
              {
                ...prod,
                unitCost: nextUnitCost,
              },
              false,
              true
            );
          }
        }
      }

      if (updatedRecipesCount > 0) {
        showToast(
          t.ingredients.syncedRecipesToast.replace('{count}', String(updatedRecipesCount)),
          'success'
        );
      }
    }

    setEditing(null);
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">
            {t.ingredients.title}
          </h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.ingredients.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.ingredients.addIngredient}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#7E5C6B] dark:text-[#B5A8AD] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.search}
              className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#211E20] border border-[#F5D6E3] dark:border-[#393236] rounded-xl">
            <button
              type="button"
              onClick={() => setStockFilter('all')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                stockFilter === 'all'
                  ? 'bg-[#FFEFF5] dark:bg-[#292427] text-[#D6407E] dark:text-[#D99AA7]'
                  : 'text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]'
              }`}
            >
              {t.common.all}
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('low')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                stockFilter === 'low'
                  ? 'bg-[#FFEFF5] dark:bg-[#292427] text-[#D6407E] dark:text-[#D99AA7]'
                  : 'text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]'
              }`}
            >
              {t.ingredients.lowStock}
            </button>
          </div>
        </div>

        <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono tabular-nums">
          {t.ingredients.stockValue}:{' '}
          <span className="font-semibold text-[#361E28] dark:text-[#F5EFF1]">
            {hideSensitivePrices ? 'Rp ••••••' : formatIDR(totalInventoryValue)}
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
            <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.ingredients.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.ingredients.name}</th>
                  <th className="text-right font-medium px-3 py-3">{t.ingredients.costPerUnit}</th>
                  <th className="text-right font-medium px-3 py-3">{t.ingredients.stockQty}</th>
                  <th className="text-left font-medium px-3 py-3">{t.ingredients.supplier}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                {filtered.map((item) => {
                  const isLow = item.stockQty <= item.minStockQty;
                  return (
                    <tr key={item.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3 font-medium text-[#361E28] dark:text-[#F5EFF1]">
                        <div>{item.name}</div>
                        {isLow && (
                          <div className="flex items-center gap-1 text-xs text-[#C49355] dark:text-[#D8AC72] mt-0.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.ingredients.lowStock}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                        {hideSensitivePrices ? 'Rp ••••••' : formatIDR(item.costPerUnit, item.costPerUnit % 1 !== 0)} / {item.unit}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            isLow
                              ? 'text-[#C49355] dark:text-[#D8AC72] font-semibold'
                              : 'text-[#361E28] dark:text-[#F5EFF1]'
                          }
                        >
                          {formatNumber(item.stockQty, 2)} {item.unit}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{item.supplier || '-'}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={t.common.edit}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRecord('ingredients', item.id)}
                            aria-label={t.common.delete}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full sm:max-w-lg bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {isNew ? t.ingredients.addIngredient : t.ingredients.editIngredient}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.ingredients.name} *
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
                  {t.ingredients.unit} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.unit || ''}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.ingredients.costPerUnit}
                </label>
                <input
                  type={hideSensitivePrices ? 'password' : 'number'}
                  step="any"
                  min="0"
                  required
                  value={editing.costPerUnit ?? 0}
                  onChange={(e) => setEditing({ ...editing, costPerUnit: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.ingredients.stockQty}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editing.stockQty ?? 0}
                  onChange={(e) => setEditing({ ...editing, stockQty: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.ingredients.minStockQty}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editing.minStockQty ?? 0}
                  onChange={(e) => setEditing({ ...editing, minStockQty: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.ingredients.supplier}
                </label>
                <input
                  type="text"
                  value={editing.supplier || ''}
                  onChange={(e) => setEditing({ ...editing, supplier: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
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
          </form>
        </div>
      )}
    </div>
  );
};
