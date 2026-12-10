import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatDateDDMMYYYY, formatIDR, roundIDR, todayJakartaISO } from '../lib/format.ts';
import type { Expense } from '../types/index.ts';

export const ExpensesView: React.FC = () => {
  const { t, expenses, hideSensitivePrices, upsertRecord, deleteRecord } = useWorkspace();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Expense> | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter(
        (e) =>
          !q ||
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
      )
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [expenses, search]);

  const totalExpenses = useMemo(
    () => filtered.reduce((sum, e) => sum + (e.amount || 0), 0),
    [filtered]
  );

  const openNew = () => {
    setIsNew(true);
    setEditing({
      date: todayJakartaISO(),
      category: t.expenses.categories[0],
      description: '',
      amount: 0,
      paymentMethod: t.expenses.paymentMethods[0],
      notes: '',
    });
  };

  const openEdit = (exp: Expense) => {
    setIsNew(false);
    setEditing({ ...exp });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.description?.trim()) return;
    await upsertRecord<Expense>(
      'expenses',
      {
        id: editing.id || '',
        date: editing.date || todayJakartaISO(),
        category: (editing.category || t.expenses.categories[0]).trim(),
        description: editing.description.trim(),
        amount: Math.max(0, roundIDR(Number(editing.amount) || 0)),
        paymentMethod: (editing.paymentMethod || '').trim(),
        notes: (editing.notes || '').trim(),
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
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.expenses.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.expenses.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.expenses.addExpense}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono tabular-nums">
          {t.common.total}:{' '}
          <strong className="text-[#361E28] dark:text-[#F5EFF1]">
            {hideSensitivePrices ? 'Rp ••••••' : formatIDR(totalExpenses)}
          </strong>
        </div>
      </div>

      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
            <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.expenses.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.common.date}</th>
                  <th className="text-left font-medium px-3 py-3">{t.expenses.category}</th>
                  <th className="text-left font-medium px-3 py-3">{t.expenses.description}</th>
                  <th className="text-left font-medium px-3 py-3">{t.expenses.paymentMethod}</th>
                  <th className="text-right font-medium px-3 py-3">{t.common.total}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs text-[#7E5C6B] dark:text-[#B5A8AD] whitespace-nowrap">
                      {formatDateDDMMYYYY(exp.date)}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{exp.category}</td>
                    <td className="px-3 py-3 font-medium text-[#361E28] dark:text-[#F5EFF1]">{exp.description}</td>
                    <td className="px-3 py-3 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{exp.paymentMethod || '-'}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                      {hideSensitivePrices ? 'Rp ••••••' : formatIDR(exp.amount)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          aria-label={t.common.edit}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRecord('expenses', exp.id)}
                          aria-label={t.common.delete}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
                {isNew ? t.expenses.addExpense : t.expenses.editExpense}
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
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.common.date} *
                </label>
                <input
                  type="date"
                  required
                  value={editing.date || ''}
                  onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.expenses.category} *
                </label>
                <select
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className={inputCls}
                >
                  {t.expenses.categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.expenses.description} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.expenses.amount} *
                </label>
                <input
                  type={hideSensitivePrices ? 'password' : 'number'}
                  min="0"
                  required
                  value={editing.amount ?? 0}
                  onChange={(e) => setEditing({ ...editing, amount: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.expenses.paymentMethod}
                </label>
                <select
                  value={editing.paymentMethod || ''}
                  onChange={(e) => setEditing({ ...editing, paymentMethod: e.target.value })}
                  className={inputCls}
                >
                  {t.expenses.paymentMethods.map((pm) => (
                    <option key={pm} value={pm}>{pm}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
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
