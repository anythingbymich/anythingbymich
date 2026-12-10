import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit2,
  FileText,
  Lock,
  PackageCheck,
  Plus,
  Search,
  Trash2,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import {
  addDaysISO,
  formatDateDDMMYYYY,
  formatIDR,
  formatNumber,
  generateRecordId,
  roundDecimal,
  roundIDR,
  todayJakartaISO,
} from '../lib/format.ts';
import type { Invoice, Order, OrderLineItem, OrderStatus } from '../types/index.ts';

interface Props {
  onOpenInvoices: () => void;
}

export const OrdersView: React.FC<Props> = ({ onOpenInvoices }) => {
  const { t, orders, products, customers, profile, upsertRecord, deleteRecord, showToast } =
    useWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [editing, setEditing] = useState<Partial<Order> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);

  const matchingCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const sorted = [...customers].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (!q) return true;
        const cust = customers.find((c) => c.id === o.customerId);
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (cust?.phone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
  }, [orders, customers, search, statusFilter]);

  const computeTotals = (items: OrderLineItem[], discount = 0, taxRate = 0) => {
    const subtotal = roundIDR(items.reduce((s, i) => s + (i.lineTotal || 0), 0));
    const totalCost = roundIDR(items.reduce((s, i) => s + (i.lineCost || 0), 0));
    const afterDisc = Math.max(0, subtotal - roundIDR(discount));
    const taxAmount = roundIDR((afterDisc * taxRate) / 100);
    const totalAmount = roundIDR(afterDisc + taxAmount);
    return { subtotal, totalCost, taxAmount, totalAmount };
  };

  const openNew = () => {
    const today = todayJakartaISO();
    const num = `ORD-${today.slice(0, 4)}-${String(orders.length + 1).padStart(3, '0')}`;
    setIsNew(true);
    setCustomerSearch('');
    setCustomerDropdownOpen(false);
    setEditing({
      orderNumber: num,
      customerId: '',
      customerName: '',
      orderDate: today,
      dueDate: today,
      dueTime: '',
      status: 'pending',
      items: [],
      subtotal: 0,
      discount: 0,
      taxAmount: 0,
      totalAmount: 0,
      totalCost: 0,
      paidAmount: 0,
      notes: '',
    });
  };

  const openEdit = (ord: Order) => {
    if (ord.status === 'cancelled') return;
    setIsNew(false);
    setCustomerSearch(ord.customerName || '');
    setCustomerDropdownOpen(false);
    setEditing({ ...ord, items: ord.items.map((it) => ({ ...it })) });
  };

  const addItemLine = () => {
    if (!editing) return;
    const first = products[0];
    const line: OrderLineItem = first
      ? {
          productId: first.id,
          name: first.name,
          quantity: 1,
          unit: first.unit || 'pcs',
          unitPrice: first.sellingPrice,
          unitCost: first.unitCost,
          lineTotal: first.sellingPrice,
          lineCost: first.unitCost,
        }
      : {
          name: 'Custom Item',
          quantity: 1,
          unit: 'pcs',
          unitPrice: 0,
          unitCost: 0,
          lineTotal: 0,
          lineCost: 0,
        };
    const nextItems = [...(editing.items || []), line];
    const totals = computeTotals(nextItems, editing.discount || 0, profile?.taxRatePercent || 0);
    setEditing({ ...editing, items: nextItems, ...totals });
  };

  const updateLine = (idx: number, patch: Partial<OrderLineItem>) => {
    if (!editing) return;
    const next = [...(editing.items || [])];
    const cur = { ...next[idx], ...patch };
    if (patch.productId) {
      const p = products.find((x) => x.id === patch.productId);
      if (p) {
        cur.name = p.name;
        cur.unit = p.unit || 'pcs';
        cur.unitPrice = p.sellingPrice;
        cur.unitCost = p.unitCost;
      }
    }
    cur.lineTotal = roundIDR((cur.quantity || 0) * (cur.unitPrice || 0));
    cur.lineCost = roundIDR((cur.quantity || 0) * (cur.unitCost || 0));
    next[idx] = cur;
    const totals = computeTotals(next, editing.discount || 0, profile?.taxRatePercent || 0);
    setEditing({ ...editing, items: next, ...totals });
  };

  const removeLine = (idx: number) => {
    if (!editing) return;
    const next = [...(editing.items || [])];
    next.splice(idx, 1);
    const totals = computeTotals(next, editing.discount || 0, profile?.taxRatePercent || 0);
    setEditing({ ...editing, items: next, ...totals });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.customerName?.trim()) return;
    const items = editing.items || [];
    const totals = computeTotals(items, editing.discount || 0, profile?.taxRatePercent || 0);
    await upsertRecord<Order>(
      'orders',
      {
        id: editing.id || '',
        orderNumber: (editing.orderNumber || '').trim() || `ORD-${Date.now().toString(36).toUpperCase()}`,
        customerId: editing.customerId || '',
        customerName: editing.customerName.trim(),
        orderDate: editing.orderDate || todayJakartaISO(),
        dueDate: editing.dueDate || editing.orderDate || todayJakartaISO(),
        dueTime: (editing.dueTime || '').trim(),
        status: (editing.status || 'pending') as OrderStatus,
        items,
        subtotal: totals.subtotal,
        discount: Math.max(0, roundIDR(editing.discount || 0)),
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        totalCost: totals.totalCost,
        paidAmount: Math.max(0, roundIDR(Number(editing.paidAmount) || 0)),
        notes: (editing.notes || '').trim(),
        invoiceId: editing.invoiceId || '',
      },
      isNew
    );
    setEditing(null);
  };

  const getNextStatus = (status: OrderStatus): OrderStatus => {
    switch (status) {
      case 'pending':
        return 'in_production';
      case 'in_production':
        return 'ready';
      case 'ready':
        return 'delivered';
      case 'delivered':
        return 'received';
      default:
        return 'in_production';
    }
  };

  const getStepMeta = (status: OrderStatus): {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    cls: string;
  } => {
    switch (status) {
      case 'in_production':
        return {
          label: t.orders.toggleSteps.making,
          icon: UtensilsCrossed,
          cls: 'bg-[#FFEFF5] dark:bg-[#D99AA7]/20 text-[#D6407E] dark:text-[#D99AA7] border-[#F5A4C7] dark:border-[#D99AA7]/60 hover:bg-[#FFDCEB] dark:hover:bg-[#D99AA7]/30',
        };
      case 'ready':
        return {
          label: t.orders.toggleSteps.ready,
          icon: PackageCheck,
          cls: 'bg-[#C49355]/15 dark:bg-[#D8AC72]/20 text-[#9B6E34] dark:text-[#D8AC72] border-[#C49355]/60 dark:border-[#D8AC72]/60 hover:bg-[#C49355]/25 dark:hover:bg-[#D8AC72]/30',
        };
      case 'delivered':
        return {
          label: t.orders.toggleSteps.delivered,
          icon: Truck,
          cls: 'bg-[#F168A0] text-white dark:bg-[#D99AA7] dark:text-[#191719] border-[#F168A0] dark:border-[#D99AA7] hover:bg-[#D94B86] dark:hover:bg-[#C88896]',
        };
      case 'received':
        return {
          label: t.orders.toggleSteps.received,
          icon: CheckCircle2,
          cls: 'bg-[#648B70] text-white dark:bg-[#7EA88B] dark:text-[#191719] border-[#648B70] dark:border-[#7EA88B] hover:bg-[#54785F] dark:hover:bg-[#6E997B]',
        };
      default:
        return {
          label: t.orders.statuses.pending,
          icon: Clock,
          cls: 'bg-[#FFF7FA] dark:bg-[#191719] text-[#7E5C6B] dark:text-[#B5A8AD] border-[#F5D6E3] dark:border-[#393236] hover:bg-[#FFEFF5] dark:hover:bg-[#292427] hover:text-[#D6407E] dark:hover:text-[#D99AA7]',
        };
    }
  };

  const handleQuickStatusToggle = async (ord: Order) => {
    if (ord.status === 'cancelled') return;
    const nextStatus = getNextStatus(ord.status);
    await upsertRecord<Order>(
      'orders',
      {
        ...ord,
        status: nextStatus,
      },
      false
    );
  };

  const handleGenerateInvoice = async (ord: Order) => {
    if (ord.invoiceId) {
      onOpenInvoices();
      return;
    }
    const cust = customers.find((c) => c.id === ord.customerId || c.name === ord.customerName);
    const invId = generateRecordId('inv');
    const today = todayJakartaISO();
    const invNum = `INV-${today.slice(0, 4)}-${String(Math.floor(100 + Math.random() * 900))}`;
    const status =
      ord.paidAmount >= ord.totalAmount && ord.totalAmount > 0
        ? 'paid'
        : ord.paidAmount > 0
        ? 'partial'
        : 'unpaid';

    await upsertRecord<Invoice>(
      'invoices',
      {
        id: invId,
        invoiceNumber: invNum,
        orderId: ord.id,
        customerId: ord.customerId || cust?.id || '',
        customerName: ord.customerName,
        customerPhone: cust?.phone || '',
        customerAddress: cust?.address || '',
        issueDate: today,
        dueDate: ord.dueDate || addDaysISO(today, 7),
        status,
        items: ord.items,
        subtotal: ord.subtotal ?? ord.totalAmount,
        discount: ord.discount ?? 0,
        taxAmount: ord.taxAmount ?? 0,
        totalAmount: ord.totalAmount,
        paidAmount: ord.paidAmount,
        notes: ord.notes || profile?.invoiceNotes || '',
      },
      true
    );

    await upsertRecord<Order>(
      'orders',
      {
        ...ord,
        invoiceId: invId,
      },
      false
    );

    showToast(t.orders.invoiceCreated, 'success');
    onOpenInvoices();
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.orders.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.orders.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.orders.addOrder}
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#7E5C6B] dark:text-[#B5A8AD] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.orders.searchCustomerPlaceholder}
            aria-label={t.orders.searchCustomerPlaceholder}
            className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#211E20] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-x-auto">
          {(['all', 'pending', 'in_production', 'ready', 'delivered', 'received', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-[#FFEFF5] dark:bg-[#292427] text-[#D6407E] dark:text-[#D99AA7]'
                  : 'text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]'
              }`}
            >
              {st === 'all' ? t.common.all : t.orders.statuses[st]}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
            <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.orders.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.orders.orderNumber}</th>
                  <th className="text-left font-medium px-3 py-3">{t.orders.dueDate}</th>
                  <th className="text-left font-medium px-3 py-3">{t.common.status}</th>
                  <th className="text-right font-medium px-3 py-3">{t.common.total}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                {filtered.map((ord) => {
                  const outstanding = Math.max(0, (ord.totalAmount || 0) - (ord.paidAmount || 0));
                  const isLocked = ord.status === 'cancelled';
                  const currentStep = getStepMeta(ord.status);
                  const nextStep = getStepMeta(getNextStatus(ord.status));
                  const StepIcon = currentStep.icon;
                  const tooltip = t.calendar.nextStepTooltip.replace('{next}', nextStep.label);
                  return (
                    <tr key={ord.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-mono text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                          {ord.orderNumber}
                        </div>
                        <div className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1] truncate max-w-[170px]">
                          {ord.customerName}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-[#361E28] dark:text-[#F5EFF1]">
                          {ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : formatDateDDMMYYYY(ord.orderDate)}
                        </div>
                        <div className="inline-flex items-center gap-1 font-mono text-[11px] text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">
                          <Clock className="w-3 h-3 text-[#D6407E] dark:text-[#D99AA7]" />
                          <span>{ord.dueTime ? `${ord.dueTime} WIB` : t.calendar.timeNotSet}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9486E] dark:text-[#DF8790]">
                            <Lock className="w-3.5 h-3.5" />
                            <span>{t.orders.statuses.cancelled}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickStatusToggle(ord)}
                            title={tooltip}
                            aria-label={`${ord.orderNumber}: ${currentStep.label}. ${tooltip}`}
                            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs whitespace-nowrap active:scale-[0.98] ${currentStep.cls}`}
                          >
                            <StepIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{currentStep.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-75 shrink-0" />
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-medium text-[#361E28] dark:text-[#F5EFF1]">
                          {formatIDR(ord.totalAmount)}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            outstanding > 0
                              ? 'text-[#C49355] dark:text-[#D8AC72] font-semibold'
                              : 'text-[#648B70] dark:text-[#7EA88B]'
                          }`}
                        >
                          {outstanding > 0 ? `${t.orders.outstandingPayment}: ${formatIDR(outstanding)}` : t.common.paid}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => handleGenerateInvoice(ord)}
                              title={ord.invoiceId ? t.orders.viewInvoice : t.orders.generateInvoice}
                              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
                              <span className="hidden sm:inline">
                                {ord.invoiceId ? t.orders.viewInvoice : t.orders.generateInvoice}
                              </span>
                            </button>
                          )}
                          {isLocked ? (
                            <span className="min-h-[38px] inline-flex items-center gap-1 px-2 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openEdit(ord)}
                              aria-label={t.common.edit}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteRecord('orders', ord.id)}
                            aria-label={t.common.delete}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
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
            className="w-full sm:max-w-2xl bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {isNew ? t.orders.addOrder : t.orders.editOrder}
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
                  {t.orders.orderNumber} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.orderNumber || ''}
                  onChange={(e) => setEditing({ ...editing, orderNumber: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.common.status}
                </label>
                <select
                  value={editing.status || 'pending'}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as OrderStatus })}
                  className={inputCls}
                >
                  {(['pending', 'in_production', 'ready', 'delivered', 'received', 'cancelled'] as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>{t.orders.statuses[st]}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.orders.customer} *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#7E5C6B] dark:text-[#B5A8AD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={customerSearch}
                      onFocus={() => setCustomerDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setCustomerDropdownOpen(false), 150)}
                      onChange={(e) => {
                        setCustomerSearch(e.target.value);
                        setCustomerDropdownOpen(true);
                      }}
                      placeholder={t.orders.searchSavedCustomer}
                      className="w-full min-h-[42px] pl-9 pr-8 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
                    />
                    {customerSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerSearch('');
                          setCustomerDropdownOpen(true);
                        }}
                        aria-label={t.common.close}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {customerDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] shadow-lg divide-y divide-[#F5D6E3]/60 dark:divide-[#393236]">
                        {matchingCustomers.length === 0 ? (
                          <div className="px-3 py-2.5 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                            {t.orders.noMatchingCustomer}
                          </div>
                        ) : (
                          matchingCustomers.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setEditing({
                                  ...editing,
                                  customerId: c.id,
                                  customerName: c.name,
                                });
                                setCustomerSearch(c.name);
                                setCustomerDropdownOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-[#FFEFF5] dark:hover:bg-[#332D30] transition-colors flex flex-col"
                            >
                              <span className="text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                                {c.name}
                              </span>
                              {(c.phone || c.address) && (
                                <span className="text-[11px] text-[#7E5C6B] dark:text-[#B5A8AD] truncate">
                                  {[c.phone, c.address].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    required
                    value={editing.customerName || ''}
                    onChange={(e) => setEditing({ ...editing, customerName: e.target.value })}
                    placeholder={t.customers.name}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                    {t.orders.orderDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={editing.orderDate || ''}
                    onChange={(e) => setEditing({ ...editing, orderDate: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                    {t.orders.dueDate}
                  </label>
                  <input
                    type="date"
                    value={editing.dueDate || ''}
                    onChange={(e) => setEditing({ ...editing, dueDate: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                    {t.orders.dueTime}
                  </label>
                  <input
                    type="time"
                    value={editing.dueTime || ''}
                    onChange={(e) => setEditing({ ...editing, dueTime: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#F5D6E3] dark:border-[#393236] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.orders.items}</span>
                <button
                  type="button"
                  onClick={addItemLine}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
                  {t.orders.addItem}
                </button>
              </div>

              {(editing.items || []).map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <select
                      value={line.productId || ''}
                      onChange={(e) => updateLine(idx, { productId: e.target.value })}
                      className="w-full min-h-[40px] px-2 text-xs bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    >
                      <option value="">{t.orders.selectProduct}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatIDR(p.sellingPrice)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, { quantity: roundDecimal(Number(e.target.value), 2) })}
                      className="w-full min-h-[40px] px-2 text-xs font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="0"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(idx, { unitPrice: roundIDR(Number(e.target.value)) })}
                      className="w-full min-h-[40px] px-2 text-xs font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono tabular-nums text-xs text-[#361E28] dark:text-[#F5EFF1]">
                    {formatNumber(line.lineTotal)}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#F5D6E3] dark:border-[#393236] pt-4">
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.common.discount} (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.discount ?? 0}
                  onChange={(e) => {
                    const disc = Math.max(0, roundIDR(Number(e.target.value)));
                    const totals = computeTotals(editing.items || [], disc, profile?.taxRatePercent || 0);
                    setEditing({ ...editing, discount: disc, ...totals });
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.orders.paidAmount}
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.paidAmount ?? 0}
                  onChange={(e) => setEditing({ ...editing, paidAmount: Number(e.target.value) })}
                  className={`${inputCls} font-mono`}
                />
              </div>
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
                {t.common.total}:{' '}
                <strong className="text-[#361E28] dark:text-[#F5EFF1]">{formatIDR(editing.totalAmount || 0)}</strong>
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
