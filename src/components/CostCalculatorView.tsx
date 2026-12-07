import React, { useEffect, useMemo, useState } from 'react';
import { Check, PackagePlus } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatIDR, formatNumber, roundDecimal, roundIDR } from '../lib/format.ts';
import type { Product } from '../types/index.ts';

interface Props {
  initialRecipeId?: string | null;
}

export const CostCalculatorView: React.FC<Props> = ({ initialRecipeId }) => {
  const { t, recipes, upsertRecord, showToast } = useWorkspace();

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(initialRecipeId || '');
  const [productName, setProductName] = useState<string>('');
  const [batchYield, setBatchYield] = useState<number>(4);
  const [ingredientCost, setIngredientCost] = useState<number>(180000);
  const [packagingCost, setPackagingCost] = useState<number>(26000);
  const [laborCost, setLaborCost] = useState<number>(35000);
  const [overheadCost, setOverheadCost] = useState<number>(15000);
  const [targetMargin, setTargetMargin] = useState<number>(55);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (initialRecipeId) {
      setSelectedRecipeId(initialRecipeId);
    }
  }, [initialRecipeId]);

  useEffect(() => {
    if (!selectedRecipeId) return;
    const rec = recipes.find((r) => r.id === selectedRecipeId);
    if (!rec) return;
    const ingSum = rec.items.reduce((s, i) => s + (i.lineCost || 0), 0);
    setProductName(rec.name);
    setBatchYield(Math.max(1, rec.yieldQty));
    setIngredientCost(roundIDR(ingSum));
    setPackagingCost(roundIDR(rec.packagingCost || 0));
    setLaborCost(roundIDR(rec.laborCost || 0));
    setOverheadCost(roundIDR(rec.overheadCost || 0));
  }, [selectedRecipeId, recipes]);

  const calc = useMemo(() => {
    const safeYield = Math.max(1, Number(batchYield) || 1);
    const totalBatchCost = roundIDR(
      (Number(ingredientCost) || 0) +
        (Number(packagingCost) || 0) +
        (Number(laborCost) || 0) +
        (Number(overheadCost) || 0)
    );
    const unitHpp = roundIDR(totalBatchCost / safeYield);
    const marginClamped = Math.min(95, Math.max(0, Number(targetMargin) || 0));
    const suggestedPrice =
      marginClamped >= 99 ? unitHpp : roundIDR(unitHpp / (1 - marginClamped / 100));
    const grossProfitUnit = roundIDR(suggestedPrice - unitHpp);
    const grossProfitBatch = roundIDR(grossProfitUnit * safeYield);
    const markupPercent = unitHpp > 0 ? roundDecimal((grossProfitUnit / unitHpp) * 100, 1) : 0;

    const batchRevenue = suggestedPrice * safeYield;
    const costRatio = batchRevenue > 0 ? Math.min(100, Math.round((totalBatchCost / batchRevenue) * 100)) : 0;
    const profitRatio = batchRevenue > 0 ? Math.max(0, 100 - costRatio) : 0;

    return {
      totalBatchCost,
      unitHpp,
      suggestedPrice,
      grossProfitUnit,
      grossProfitBatch,
      markupPercent,
      costRatio,
      profitRatio,
    };
  }, [batchYield, ingredientCost, packagingCost, laborCost, overheadCost, targetMargin]);

  const handleSaveAsProduct = async () => {
    const name = productName.trim() || recipes.find((r) => r.id === selectedRecipeId)?.name || 'New Product';
    await upsertRecord<Product>(
      'products',
      {
        id: '',
        sku: `ABM-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        name,
        category: recipes.find((r) => r.id === selectedRecipeId)?.category || '',
        recipeId: selectedRecipeId || undefined,
        unit: recipes.find((r) => r.id === selectedRecipeId)?.yieldUnit || 'pcs',
        unitCost: calc.unitHpp,
        sellingPrice: calc.suggestedPrice,
        stockQty: 0,
        minStockQty: 5,
        active: true,
      },
      true
    );
    setSavedBanner(true);
    showToast(t.costCalc.productSaved, 'success');
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] text-[#30282B] dark:text-[#F5EFF1] placeholder:text-[#82767A] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#B76E79] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#30282B] dark:text-[#F5EFF1]">{t.costCalc.title}</h1>
        <p className="text-sm text-[#82767A] dark:text-[#B5A8AD] mt-0.5">{t.costCalc.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-5 shadow-xs">
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1.5">
              {t.costCalc.loadFromRecipe}
            </label>
            <select
              value={selectedRecipeId}
              onChange={(e) => setSelectedRecipeId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] text-[#30282B] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#B76E79] dark:focus:border-[#D99AA7]"
            >
              <option value="">{t.costCalc.manualMode}</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({formatNumber(r.yieldQty)} {r.yieldUnit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.products.name}
              </label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Basque Cheesecake 18cm"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.batchYield}
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={batchYield}
                onChange={(e) => setBatchYield(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.ingredientTotal}
              </label>
              <input
                type="number"
                min="0"
                value={ingredientCost}
                onChange={(e) => setIngredientCost(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.packagingPerBatch}
              </label>
              <input
                type="number"
                min="0"
                value={packagingCost}
                onChange={(e) => setPackagingCost(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.laborPerBatch}
              </label>
              <input
                type="number"
                min="0"
                value={laborCost}
                onChange={(e) => setLaborCost(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.overheadPerBatch}
              </label>
              <input
                type="number"
                min="0"
                value={overheadCost}
                onChange={(e) => setOverheadCost(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
                {t.costCalc.targetMargin}:{' '}
                <span className="font-mono font-semibold text-[#B76E79] dark:text-[#D99AA7]">{targetMargin}%</span>
              </label>
              <input
                type="range"
                min="10"
                max="85"
                value={targetMargin}
                onChange={(e) => setTargetMargin(Number(e.target.value))}
                className="w-full accent-[#B76E79] dark:accent-[#D99AA7] mt-2"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-5 shadow-xs">
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F8EEF0] dark:bg-[#211E20] border border-[#EEE7E8] dark:border-[#393236]">
              <div className="text-xs font-medium text-[#82767A] dark:text-[#B5A8AD]">
                {t.costCalc.suggestedPrice}
              </div>
              <div className="text-3xl font-bold font-mono tabular-nums text-[#B76E79] dark:text-[#D99AA7] mt-1">
                {formatIDR(calc.suggestedPrice)}
              </div>
              <div className="text-xs text-[#82767A] dark:text-[#B5A8AD] font-mono tabular-nums mt-1">
                {t.costCalc.markupPercent}: {formatNumber(calc.markupPercent, 1)}%
              </div>
            </div>

            {/* Cost vs Margin visual bar */}
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full overflow-hidden bg-[#FAF8F7] dark:bg-[#191719] flex">
                <div style={{ width: `${calc.costRatio}%` }} className="bg-[#82767A] dark:bg-[#B5A8AD] h-full" />
                <div style={{ width: `${calc.profitRatio}%` }} className="bg-[#648B70] dark:bg-[#7EA88B] h-full" />
              </div>
              <div className="flex justify-between text-[11px] text-[#82767A] dark:text-[#B5A8AD] font-mono">
                <span>HPP {calc.costRatio}%</span>
                <span className="text-[#648B70] dark:text-[#7EA88B]">Margin {calc.profitRatio}%</span>
              </div>
            </div>

            <div className="border-t border-[#EEE7E8] dark:border-[#393236] pt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#82767A] dark:text-[#B5A8AD]">{t.costCalc.totalProductionCost}</span>
                <span className="font-mono tabular-nums font-semibold text-[#30282B] dark:text-[#F5EFF1]">
                  {formatIDR(calc.totalBatchCost)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#82767A] dark:text-[#B5A8AD]">{t.costCalc.unitHpp}</span>
                <span className="font-mono tabular-nums font-semibold text-[#30282B] dark:text-[#F5EFF1]">
                  {formatIDR(calc.unitHpp)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#82767A] dark:text-[#B5A8AD]">{t.costCalc.grossProfitPerUnit}</span>
                <span className="font-mono tabular-nums font-semibold text-[#648B70] dark:text-[#7EA88B]">
                  {formatIDR(calc.grossProfitUnit)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#82767A] dark:text-[#B5A8AD]">{t.costCalc.grossProfitPerBatch}</span>
                <span className="font-mono tabular-nums font-semibold text-[#648B70] dark:text-[#7EA88B]">
                  {formatIDR(calc.grossProfitBatch)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAsProduct}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#B76E79] text-white text-sm font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors shadow-2xs"
          >
            {savedBanner ? <Check className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
            {t.costCalc.saveAsProduct}
          </button>
        </div>
      </div>
    </div>
  );
};
