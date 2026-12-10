import React, { useMemo, useState } from 'react';
import { Copy, Edit2, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatIDR, formatNumber, roundDecimal, roundIDR } from '../lib/format.ts';
import type { Product } from '../types/index.ts';

export const ProductsView: React.FC = () => {
  const { t, products, recipes, upsertRecord, deleteRecord } = useWorkspace();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search]);

  const openNew = () => {
    setIsNew(true);
    setIsDuplicating(false);
    setEditing({
      sku: '',
      name: '',
      category: '',
      recipeId: '',
      unit: 'pcs',
      unitCost: 0,
      sellingPrice: 0,
      stockQty: 0,
      minStockQty: 5,
      active: true,
    });
  };

  const openEdit = (p: Product) => {
    setIsNew(false);
    setIsDuplicating(false);
    setEditing({ ...p });
  };

  const openDuplicate = (p: Product) => {
    setIsNew(true);
    setIsDuplicating(true);
    setEditing({
      sku: p.sku ? `${p.sku}-COPY` : '',
      name: `${p.name} ${t.products.copySuffix}`,
      category: p.category || '',
      recipeId: p.recipeId || '',
      unit: p.unit || 'pcs',
      unitCost: p.unitCost,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      minStockQty: p.minStockQty ?? 5,
      active: p.active,
      imageUrl: p.imageUrl,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim()) return;
    await upsertRecord<Product>(
      'products',
      {
        id: editing.id || '',
        sku: (editing.sku || '').trim(),
        name: editing.name.trim(),
        category: (editing.category || '').trim(),
        recipeId: editing.recipeId || undefined,
        unit: (editing.unit || 'pcs').trim(),
        unitCost: Math.max(0, roundIDR(Number(editing.unitCost) || 0)),
        sellingPrice: Math.max(0, roundIDR(Number(editing.sellingPrice) || 0)),
        stockQty: Math.max(0, roundDecimal(Number(editing.stockQty) || 0, 2)),
        minStockQty: Math.max(0, roundDecimal(Number(editing.minStockQty) || 0, 2)),
        active: editing.active ?? true,
        imageUrl: editing.imageUrl || undefined,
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
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.products.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.products.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.products.addProduct}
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
          <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.products.emptyHint}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((prod) => {
            const margin =
              prod.sellingPrice > 0
                ? roundDecimal(((prod.sellingPrice - prod.unitCost) / prod.sellingPrice) * 100, 1)
                : 0;
            return (
              <div
                key={prod.id}
                className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden flex flex-col shadow-xs"
              >
                {prod.imageUrl ? (
                  <div className="h-44 bg-[#FFF7FA] dark:bg-[#211E20] overflow-hidden">
                    <img
                      src={prod.imageUrl}
                      alt={prod.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-24 bg-[#FFF7FA] dark:bg-[#211E20] border-b border-[#F5D6E3] dark:border-[#393236] flex items-center justify-center text-[#F5A4C7] dark:text-[#B5A8AD]">
                    <Package className="w-6 h-6" />
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono">
                      {prod.sku || 'SKU'} · {prod.active ? t.common.active : t.common.inactive}
                    </div>
                    <h3 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">{prod.name}</h3>
                    <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                      {prod.category || t.nav.products}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#F5D6E3] dark:border-[#393236] pt-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">{t.products.sellingPrice}</span>
                      <span className="font-mono tabular-nums font-bold text-[#361E28] dark:text-[#F5EFF1]">
                        {formatIDR(prod.sellingPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">{t.products.unitCost}</span>
                      <span className="font-mono tabular-nums text-[#7E5C6B] dark:text-[#B5A8AD]">
                        {formatIDR(prod.unitCost)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">{t.products.margin}</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          margin > 0 ? 'text-[#648B70] dark:text-[#7EA88B]' : 'text-[#D9486E] dark:text-[#DF8790]'
                        }`}
                      >
                        {formatNumber(margin, 1)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">{t.products.stockQty}</span>
                      <span className="font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
                        {formatNumber(prod.stockQty, 2)} {prod.unit || 'pcs'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-2 border-t border-[#F5D6E3] dark:border-[#393236]">
                    <button
                      type="button"
                      onClick={() => openDuplicate(prod)}
                      title={t.products.duplicateProduct}
                      aria-label={t.products.duplicateProduct}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#D6407E] dark:hover:text-[#D99AA7] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(prod)}
                      title={t.common.edit}
                      aria-label={t.common.edit}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecord('products', prod.id)}
                      title={t.common.delete}
                      aria-label={t.common.delete}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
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
            className="w-full sm:max-w-lg bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {isDuplicating ? t.products.duplicateProduct : isNew ? t.products.addProduct : t.products.editProduct}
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
                  {t.products.name} *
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
                  {t.products.sku}
                </label>
                <input
                  type="text"
                  value={editing.sku || ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.common.category}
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
                  {t.products.unitCost}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editing.unitCost ?? 0}
                  onChange={(e) => setEditing({ ...editing, unitCost: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.products.sellingPrice}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editing.sellingPrice ?? 0}
                  onChange={(e) => setEditing({ ...editing, sellingPrice: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.products.stockQty}
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={editing.stockQty ?? 0}
                  onChange={(e) => setEditing({ ...editing, stockQty: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.common.unit}
                </label>
                <input
                  type="text"
                  value={editing.unit || 'pcs'}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.products.linkedRecipe}
                </label>
                <select
                  value={editing.recipeId || ''}
                  onChange={(e) => setEditing({ ...editing, recipeId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">-</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <label className="sm:col-span-2 flex items-center gap-2.5 text-sm text-[#361E28] dark:text-[#F5EFF1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.active ?? true}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  className="w-4 h-4 accent-[#F168A0] dark:accent-[#D99AA7]"
                />
                <span>{t.products.activeForSale}</span>
              </label>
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
