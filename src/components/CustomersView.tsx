import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatIDR, formatNumber } from '../lib/format.ts';
import type { Customer } from '../types/index.ts';

export const CustomersView: React.FC = () => {
  const { t, customers, orders, upsertRecord, deleteRecord } = useWorkspace();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const [isNew, setIsNew] = useState(false);

  const customerStats = useMemo(() => {
    const map = new Map<string, { count: number; spent: number; outstanding: number }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const key = o.customerId || o.customerName;
      const prev = map.get(key) || { count: 0, spent: 0, outstanding: 0 };
      prev.count += 1;
      prev.spent += o.totalAmount || 0;
      prev.outstanding += Math.max(0, (o.totalAmount || 0) - (o.paidAmount || 0));
      map.set(key, prev);
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, search]);

  const openNew = () => {
    setIsNew(true);
    setEditing({ name: '', phone: '', email: '', address: '', notes: '' });
  };

  const openEdit = (c: Customer) => {
    setIsNew(false);
    setEditing({ ...c });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim()) return;
    await upsertRecord<Customer>(
      'customers',
      {
        id: editing.id || '',
        name: editing.name.trim(),
        phone: (editing.phone || '').trim(),
        email: (editing.email || '').trim(),
        address: (editing.address || '').trim(),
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
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.customers.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.customers.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.customers.addCustomer}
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

      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
            <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.customers.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.customers.name}</th>
                  <th className="text-left font-medium px-3 py-3">{t.customers.phone}</th>
                  <th className="text-right font-medium px-3 py-3">{t.customers.totalOrders}</th>
                  <th className="text-right font-medium px-3 py-3">{t.customers.totalSpent}</th>
                  <th className="text-right font-medium px-3 py-3">{t.customers.outstanding}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                {filtered.map((cust) => {
                  const st = customerStats.get(cust.id) ||
                    customerStats.get(cust.name) || { count: 0, spent: 0, outstanding: 0 };
                  return (
                    <tr key={cust.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#361E28] dark:text-[#F5EFF1]">{cust.name}</div>
                        <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] truncate max-w-[240px]">
                          {cust.address || cust.email || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#7E5C6B] dark:text-[#B5A8AD] whitespace-nowrap">
                        {cust.phone || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
                        {formatNumber(st.count)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                        {formatIDR(st.spent)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            st.outstanding > 0
                              ? 'text-[#C49355] dark:text-[#D8AC72] font-semibold'
                              : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
                          }
                        >
                          {formatIDR(st.outstanding)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(cust)}
                            aria-label={t.common.edit}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRecord('customers', cust.id)}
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
                {isNew ? t.customers.addCustomer : t.customers.editCustomer}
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

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.customers.name} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                    {t.customers.phone}
                  </label>
                  <input
                    type="text"
                    value={editing.phone || ''}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                    {t.customers.email}
                  </label>
                  <input
                    type="email"
                    value={editing.email || ''}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.customers.address}
                </label>
                <textarea
                  rows={2}
                  value={editing.address || ''}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
                />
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
