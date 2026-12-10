import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Clock,
  Eye,
  FileDown,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { exportInvoicePDF } from '../lib/exports.ts';
import {
  addDaysISO,
  formatDateDDMMYYYY,
  formatIDR,
  formatInvoiceLongDate,
  formatNumber,
  roundIDR,
  todayJakartaISO,
} from '../lib/format.ts';
import type { Invoice, InvoiceStatus, Order, OrderLineItem } from '../types/index.ts';

const FloralBlossom: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
    {[0, 60, 120, 180, 240, 300].map((deg) => (
      <circle
        key={deg}
        cx={50 + Math.cos((deg * Math.PI) / 180) * 24}
        cy={50 + Math.sin((deg * Math.PI) / 180) * 24}
        r="19"
        fill="currentColor"
      />
    ))}
    <circle cx="50" cy="50" r="11" className="fill-white dark:fill-[#211E20]" />
  </svg>
);

const StudioCrestWhisk: React.FC<{ businessName: string }> = ({ businessName }) => (
  <div className="inline-flex flex-col items-center">
    <div className="relative px-5 py-2.5 rounded-2xl border border-[#F5A4C7] dark:border-[#393236] bg-white dark:bg-[#292427] text-center">
      <div className="text-sm font-bold italic tracking-tight text-[#D6407E] dark:text-[#D99AA7]">
        {businessName}
      </div>
      <svg
        viewBox="0 0 160 22"
        aria-hidden="true"
        className="w-32 h-4 mx-auto mt-0.5 text-[#F5A4C7] dark:text-[#B5A8AD]"
        fill="none"
      >
        <path
          d="M12 11 C40 2, 70 2, 96 11 C70 20, 40 20, 12 11 Z"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M12 11 C44 6, 72 6, 96 11 C72 16, 44 16, 12 11 Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <line x1="96" y1="11" x2="146" y2="11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="148" cy="11" r="2.2" fill="currentColor" />
      </svg>
    </div>
  </div>
);

export const InvoicesView: React.FC = () => {
  const { t, lang, invoices, products, customers, orders, profile, upsertRecord, deleteRecord } = useWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [paymentModal, setPaymentModal] = useState<{ invoice: Invoice; amount: number } | null>(null);
  const [creating, setCreating] = useState<Partial<Invoice> | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  }, [invoices, search, statusFilter]);

  const openNewInvoice = () => {
    const today = todayJakartaISO();
    setCreating({
      invoiceNumber: `INV-${today.slice(0, 4)}-${String(invoices.length + 1).padStart(3, '0')}`,
      customerId: '',
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      issueDate: today,
      dueDate: addDaysISO(today, 7),
      status: 'unpaid',
      items: [],
      subtotal: 0,
      discount: 0,
      taxAmount: 0,
      totalAmount: 0,
      paidAmount: 0,
      notes: profile?.invoiceNotes || '',
    });
  };

  const addCreateItem = () => {
    if (!creating) return;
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
          name: 'Item',
          quantity: 1,
          unit: 'pcs',
          unitPrice: 0,
          unitCost: 0,
          lineTotal: 0,
          lineCost: 0,
        };
    const nextItems = [...(creating.items || []), line];
    const total = roundIDR(nextItems.reduce((s, i) => s + i.lineTotal, 0));
    setCreating({ ...creating, items: nextItems, subtotal: total, totalAmount: total });
  };

  const updateCreateLine = (idx: number, patch: Partial<OrderLineItem>) => {
    if (!creating) return;
    const next = [...(creating.items || [])];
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
    const subtotal = roundIDR(next.reduce((s, i) => s + i.lineTotal, 0));
    setCreating({ ...creating, items: next, subtotal, totalAmount: subtotal });
  };

  const syncLinkedOrderPaidAmount = async (orderId: string | undefined, paidAmount: number) => {
    if (!orderId) return;
    const linked = orders.find((o) => o.id === orderId);
    if (!linked || linked.paidAmount === paidAmount) return;
    await upsertRecord<Order>('orders', { ...linked, paidAmount }, false, true);
  };

  const getNextInvoiceStatus = (status: InvoiceStatus): 'unpaid' | 'partial' | 'paid' => {
    if (status === 'unpaid') return 'partial';
    if (status === 'partial') return 'paid';
    return 'unpaid';
  };

  const getInvoiceStepMeta = (
    status: InvoiceStatus
  ): {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    cls: string;
  } => {
    switch (status) {
      case 'paid':
        return {
          label: t.invoices.statuses.paid,
          icon: CheckCircle2,
          cls: 'bg-[#648B70] text-white dark:bg-[#7EA88B] dark:text-[#191719] border-[#648B70] dark:border-[#7EA88B] hover:bg-[#54785F] dark:hover:bg-[#6E997B]',
        };
      case 'partial':
        return {
          label: t.invoices.statuses.partial,
          icon: CircleDashed,
          cls: 'bg-[#C49355]/15 dark:bg-[#D8AC72]/20 text-[#9B6E34] dark:text-[#D8AC72] border-[#C49355]/60 dark:border-[#D8AC72]/60 hover:bg-[#C49355]/25 dark:hover:bg-[#D8AC72]/30',
        };
      default:
        return {
          label: t.invoices.statuses.unpaid,
          icon: Clock,
          cls: 'bg-[#FFEFF5] dark:bg-[#DF8790]/15 text-[#D9486E] dark:text-[#DF8790] border-[#F5A4C7] dark:border-[#DF8790]/45 hover:bg-[#FFDCEB] dark:hover:bg-[#DF8790]/25',
        };
    }
  };

  const handleStatusChange = async (inv: Invoice, nextStatus: 'unpaid' | 'partial' | 'paid') => {
    if (inv.status === 'void') return;
    const total = roundIDR(inv.totalAmount || 0);
    const nextPaid =
      nextStatus === 'paid'
        ? total
        : nextStatus === 'partial'
        ? roundIDR(total / 2)
        : 0;
    const updated = await upsertRecord<Invoice>(
      'invoices',
      { ...inv, status: nextStatus, paidAmount: nextPaid },
      false
    );
    await syncLinkedOrderPaidAmount(inv.orderId, nextPaid);
    if (previewInvoice?.id === inv.id) setPreviewInvoice(updated);
  };

  const handleQuickStatusToggle = async (inv: Invoice) => {
    if (inv.status === 'void') return;
    await handleStatusChange(inv, getNextInvoiceStatus(inv.status));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creating || !creating.customerName?.trim()) return;
    const items = creating.items || [];
    const totalAmount = roundIDR(items.reduce((s, i) => s + i.lineTotal, 0));
    const chosenStatus = (creating.status || 'unpaid') as InvoiceStatus;
    const paidAmount =
      chosenStatus === 'paid'
        ? totalAmount
        : chosenStatus === 'partial'
        ? Number(creating.paidAmount) > 0 && Number(creating.paidAmount) < totalAmount
          ? roundIDR(Number(creating.paidAmount))
          : roundIDR(totalAmount / 2)
        : 0;
    const status: InvoiceStatus =
      chosenStatus === 'void'
        ? 'void'
        : paidAmount >= totalAmount && totalAmount > 0
        ? 'paid'
        : paidAmount > 0 || chosenStatus === 'partial'
        ? 'partial'
        : 'unpaid';

    await upsertRecord<Invoice>(
      'invoices',
      {
        id: '',
        invoiceNumber: (creating.invoiceNumber || '').trim() || `INV-${Date.now().toString(36).toUpperCase()}`,
        customerId: creating.customerId || '',
        customerName: creating.customerName.trim(),
        customerPhone: (creating.customerPhone || '').trim(),
        customerAddress: (creating.customerAddress || '').trim(),
        issueDate: creating.issueDate || todayJakartaISO(),
        dueDate: creating.dueDate || addDaysISO(todayJakartaISO(), 7),
        status,
        items,
        subtotal: totalAmount,
        discount: 0,
        taxAmount: 0,
        totalAmount,
        paidAmount,
        notes: (creating.notes || '').trim(),
      },
      true
    );
    setCreating(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModal) return;
    const { invoice, amount } = paymentModal;
    if (invoice.status === 'void') return;
    const nextPaid = Math.min(invoice.totalAmount, roundIDR(invoice.paidAmount + Math.max(0, amount)));
    const nextStatus: InvoiceStatus =
      nextPaid >= invoice.totalAmount ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
    const updated = await upsertRecord<Invoice>(
      'invoices',
      { ...invoice, paidAmount: nextPaid, status: nextStatus },
      false
    );
    await syncLinkedOrderPaidAmount(invoice.orderId, nextPaid);
    if (previewInvoice?.id === invoice.id) setPreviewInvoice(updated);
    setPaymentModal(null);
  };

  const handleVoid = async (inv: Invoice) => {
    if (inv.status === 'void') return;
    const updated = await upsertRecord<Invoice>('invoices', { ...inv, status: 'void' }, false);
    if (previewInvoice?.id === inv.id) setPreviewInvoice(updated);
  };

  const businessName = profile?.businessName || 'anythingbymich';

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.invoices.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.invoices.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNewInvoice}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          {t.invoices.addInvoice}
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#211E20] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-x-auto">
          {(['all', 'unpaid', 'partial', 'paid', 'void'] as const).map((st) => (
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
              {st === 'all' ? t.common.all : t.invoices.statuses[st]}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1]">{t.common.noData}</p>
            <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] max-w-md mx-auto">{t.invoices.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.invoices.invoiceNumber}</th>
                  <th className="text-left font-medium px-3 py-3">{t.orders.customer}</th>
                  <th className="text-left font-medium px-3 py-3">{t.invoices.issueDate}</th>
                  <th className="text-left font-medium px-3 py-3">{t.invoices.dueDate}</th>
                  <th className="text-left font-medium px-3 py-3">{t.common.status}</th>
                  <th className="text-right font-medium px-3 py-3">{t.common.total}</th>
                  <th className="text-right font-medium px-3 py-3">{t.invoices.outstandingPayment}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                {filtered.map((inv) => {
                  const outstanding =
                    inv.status === 'void' ? 0 : Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0));
                  const currentStep = getInvoiceStepMeta(inv.status);
                  const nextStep = getInvoiceStepMeta(getNextInvoiceStatus(inv.status));
                  const StepIcon = currentStep.icon;
                  const tooltip = t.calendar.nextStepTooltip.replace('{next}', nextStep.label);
                  return (
                    <tr key={inv.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-3 py-3 font-medium text-[#361E28] dark:text-[#F5EFF1]">{inv.customerName}</td>
                      <td className="px-3 py-3 font-mono text-xs text-[#7E5C6B] dark:text-[#B5A8AD] whitespace-nowrap">
                        {formatDateDDMMYYYY(inv.issueDate)}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#7E5C6B] dark:text-[#B5A8AD] whitespace-nowrap">
                        {formatDateDDMMYYYY(inv.dueDate)}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        {inv.status === 'void' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7E5C6B] dark:text-[#B5A8AD]">
                            <Lock className="w-3.5 h-3.5" />
                            <span>{t.invoices.statuses.void}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickStatusToggle(inv)}
                            title={tooltip}
                            aria-label={`${inv.invoiceNumber}: ${currentStep.label}. ${tooltip}`}
                            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs whitespace-nowrap active:scale-[0.98] ${currentStep.cls}`}
                          >
                            <StepIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{currentStep.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap">
                        {formatIDR(inv.totalAmount)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            outstanding > 0
                              ? 'text-[#C49355] dark:text-[#D8AC72] font-semibold'
                              : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
                          }
                        >
                          {formatIDR(outstanding)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(inv)}
                            title={t.common.view}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportInvoicePDF(inv, profile, lang)}
                            title={t.invoices.downloadPDF}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#D6407E] dark:text-[#D99AA7] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          {inv.status !== 'void' && inv.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() =>
                                setPaymentModal({
                                  invoice: inv,
                                  amount: Math.max(0, inv.totalAmount - inv.paidAmount),
                                })
                              }
                              title={t.invoices.recordPayment}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#648B70] dark:text-[#7EA88B] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteRecord('invoices', inv.id)}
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

      {/* Live Bilingual Refined Romantic Rose Invoice Preview Modal */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full sm:max-w-3xl bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] overflow-hidden max-h-[92vh] flex flex-col shadow-xl">
            <div className="px-6 py-4 bg-white dark:bg-[#292427] border-b border-[#F5D6E3] dark:border-[#393236] flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {t.invoices.previewTitle} · {previewInvoice.invoiceNumber}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportInvoicePDF(previewInvoice, profile, lang)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896]"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  {t.invoices.downloadPDF}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  aria-label={t.common.close}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#211E20]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Invoice Sheet Body */}
            <div className="relative p-6 sm:p-8 overflow-y-auto bg-white dark:bg-[#211E20] space-y-6 text-sm overflow-x-hidden">
              {/* Subtle Corner Floral Accents */}
              <FloralBlossom className="pointer-events-none absolute -top-6 -left-6 w-24 h-24 text-[#FFEFF5] dark:text-[#393236]" />
              <FloralBlossom className="pointer-events-none absolute bottom-16 -right-8 w-24 h-24 text-[#FFEFF5] dark:text-[#393236]" />

              {/* Top Row: Billed To Card + Brand Crest & INVOICE Header */}
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                <div className="sm:w-[56%] rounded-2xl bg-[#F168A0] text-white p-5 space-y-2 shadow-2xs">
                  <div className="text-[11px] font-bold tracking-wider uppercase opacity-90">
                    {t.invoices.billedToTitle}
                  </div>
                  <div className="text-base font-bold uppercase tracking-wide leading-snug">
                    {previewInvoice.customerName}
                  </div>
                  {(previewInvoice.customerAddress || previewInvoice.customerPhone) && (
                    <div className="text-xs leading-relaxed opacity-95 space-y-0.5">
                      {previewInvoice.customerAddress && <div>{previewInvoice.customerAddress}</div>}
                      {previewInvoice.customerPhone && <div className="font-mono">{previewInvoice.customerPhone}</div>}
                    </div>
                  )}
                </div>

                <div className="sm:w-[40%] flex flex-col sm:items-end justify-between gap-3">
                  <StudioCrestWhisk businessName={businessName} />
                  <div className="sm:text-right space-y-0.5">
                    <div className="text-2xl font-extrabold tracking-widest text-[#D6407E] dark:text-[#D99AA7]">
                      {lang === 'id' ? 'FAKTUR' : 'INVOICE'}
                    </div>
                    <div className="font-mono text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                      {previewInvoice.invoiceNumber} · {t.invoices.statuses[previewInvoice.status]}
                    </div>
                  </div>
                </div>
              </div>

              {/* Date Bar */}
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-1 pt-2">
                <div className="text-xs font-bold tracking-wide text-[#361E28] dark:text-[#F5EFF1]">
                  {formatInvoiceLongDate(previewInvoice.issueDate, lang)}
                </div>
                <div className="text-xs font-mono text-[#7E5C6B] dark:text-[#B5A8AD]">
                  {t.invoices.issueDate}: {formatDateDDMMYYYY(previewInvoice.issueDate)} | {t.invoices.dueDate}:{' '}
                  {formatDateDDMMYYYY(previewInvoice.dueDate)}
                </div>
              </div>

              {/* Items Table with Soft Rose Rounded Header */}
              <div className="relative z-10 space-y-2">
                <div className="grid grid-cols-12 items-center px-4 py-2.5 rounded-xl bg-[#FFEFF5] dark:bg-[#292427] text-[11px] font-bold tracking-wider uppercase text-[#D6407E] dark:text-[#D99AA7]">
                  <div className="col-span-5">{t.invoices.itemDesc}</div>
                  <div className="col-span-3 text-right">{t.invoices.unitPrice}</div>
                  <div className="col-span-1 text-center">{t.common.quantity}</div>
                  <div className="col-span-3 text-right">{t.common.total}</div>
                </div>

                <div className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                  {previewInvoice.items.map((it, i) => (
                    <div key={i} className="grid grid-cols-12 items-center px-4 py-2.5 text-xs">
                      <div className="col-span-5 font-semibold text-[#361E28] dark:text-[#F5EFF1] pr-2">
                        {it.name}
                        {it.unit && (
                          <span className="block text-[11px] font-normal text-[#7E5C6B] dark:text-[#B5A8AD]">
                            ({it.unit})
                          </span>
                        )}
                      </div>
                      <div className="col-span-3 text-right font-mono tabular-nums text-[#7E5C6B] dark:text-[#B5A8AD]">
                        {it.unitPrice === 0 ? '0' : formatIDR(it.unitPrice)}
                      </div>
                      <div className="col-span-1 text-center font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
                        {formatNumber(it.quantity, 2)}
                      </div>
                      <div className="col-span-3 text-right font-mono tabular-nums font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                        {it.lineTotal === 0 ? '0' : formatIDR(it.lineTotal)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Divider & Totals */}
                <div className="border-t border-[#F5D6E3] dark:border-[#393236] pt-4 flex justify-end">
                  <div className="w-full sm:w-72 space-y-2 text-xs">
                    <div className="flex justify-between px-3">
                      <span className="font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.common.subtotal}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                        {formatIDR(previewInvoice.subtotal ?? previewInvoice.totalAmount)}
                      </span>
                    </div>
                    {(previewInvoice.discount ?? 0) > 0 && (
                      <div className="flex justify-between px-3 text-[#7E5C6B] dark:text-[#B5A8AD]">
                        <span>{t.common.discount}</span>
                        <span className="font-mono tabular-nums">-{formatIDR(previewInvoice.discount ?? 0)}</span>
                      </div>
                    )}
                    {(previewInvoice.taxAmount ?? 0) > 0 && (
                      <div className="flex justify-between px-3 text-[#7E5C6B] dark:text-[#B5A8AD]">
                        <span>{t.common.tax}</span>
                        <span className="font-mono tabular-nums">{formatIDR(previewInvoice.taxAmount ?? 0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center px-3.5 py-2 rounded-xl bg-[#FFEFF5] dark:bg-[#292427] text-sm font-bold text-[#D6407E] dark:text-[#D99AA7]">
                      <span className="uppercase">{t.common.total}</span>
                      <span className="font-mono tabular-nums">{formatIDR(previewInvoice.totalAmount)}</span>
                    </div>
                    {previewInvoice.paidAmount > 0 && previewInvoice.paidAmount < previewInvoice.totalAmount && (
                      <>
                        <div className="flex justify-between px-3 text-[#648B70] dark:text-[#7EA88B]">
                          <span>{t.invoices.paidAmount}</span>
                          <span className="font-mono tabular-nums">{formatIDR(previewInvoice.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between px-3 font-bold text-[#C49355] dark:text-[#D8AC72]">
                          <span>{t.invoices.outstandingPayment}</span>
                          <span className="font-mono tabular-nums">
                            {formatIDR(Math.max(0, previewInvoice.totalAmount - previewInvoice.paidAmount))}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Row: Payment To Card + Thank You Floral Stamp + Signature */}
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-6 items-end pt-3">
                <div className="sm:col-span-7 space-y-4">
                  <div className="rounded-xl bg-[#FFF7FA] dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] p-4 space-y-1.5 text-xs">
                    <div className="font-bold tracking-wider uppercase text-[#361E28] dark:text-[#F5EFF1]">
                      {t.invoices.paymentToTitle}
                    </div>
                    {profile?.bankName && (
                      <div className="font-semibold uppercase text-[#361E28] dark:text-[#F5EFF1]">
                        {profile.bankName}
                      </div>
                    )}
                    {profile?.bankAccountNumber && (
                      <div className="font-mono font-bold text-[#361E28] dark:text-[#F5EFF1]">
                        {profile.bankAccountNumber}
                      </div>
                    )}
                    {profile?.bankAccountName && (
                      <div className="font-semibold uppercase text-[#361E28] dark:text-[#F5EFF1]">
                        {profile.bankAccountName}
                      </div>
                    )}
                    <p className="pt-1.5 text-[#7E5C6B] dark:text-[#B5A8AD] leading-relaxed">
                      {previewInvoice.notes || profile?.invoiceNotes || t.invoices.defaultPaymentNote}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pl-2">
                    <FloralBlossom className="w-11 h-11 text-[#FFEFF5] dark:text-[#393236] shrink-0" />
                    <span className="text-[10px] font-bold tracking-widest uppercase text-[#7E5C6B] dark:text-[#B5A8AD]">
                      {t.invoices.thankYouStamp}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-5 text-center space-y-3 pb-2">
                  <div className="text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                    {t.invoices.closingNote}
                  </div>
                  <div className="text-xl font-bold italic text-[#D6407E] dark:text-[#D99AA7] pt-2">
                    {businessName}
                  </div>
                  {(profile?.phone || profile?.email) && (
                    <div className="text-[11px] text-[#7E5C6B] dark:text-[#B5A8AD]">
                      {[profile.phone, profile.email].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] flex flex-wrap items-center justify-between gap-2">
              {previewInvoice.status === 'void' ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                  <Lock className="w-3.5 h-3.5" />
                  {t.common.lockedTerminal}
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const currentStep = getInvoiceStepMeta(previewInvoice.status);
                    const nextStep = getInvoiceStepMeta(getNextInvoiceStatus(previewInvoice.status));
                    const StepIcon = currentStep.icon;
                    const tooltip = t.calendar.nextStepTooltip.replace('{next}', nextStep.label);
                    return (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusToggle(previewInvoice)}
                        title={tooltip}
                        className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs whitespace-nowrap active:scale-[0.98] ${currentStep.cls}`}
                      >
                        <StepIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{currentStep.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => handleVoid(previewInvoice)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                  >
                    {t.invoices.voidInvoice}
                  </button>
                </div>
              )}
              {previewInvoice.status !== 'void' && previewInvoice.status !== 'paid' && (
                <button
                  type="button"
                  onClick={() =>
                    setPaymentModal({
                      invoice: previewInvoice,
                      amount: Math.max(0, previewInvoice.totalAmount - previewInvoice.paidAmount),
                    })
                  }
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#648B70] text-white text-xs font-semibold hover:bg-[#54785F] dark:bg-[#7EA88B] dark:text-[#191719] dark:hover:bg-[#6E977B]"
                >
                  {t.invoices.recordPayment}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-sm bg-white dark:bg-[#292427] rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">
              {t.invoices.recordPayment} · {paymentModal.invoice.invoiceNumber}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                {t.invoices.paymentAmount}
              </label>
              <input
                type="number"
                min="1"
                max={Math.max(1, paymentModal.invoice.totalAmount - paymentModal.invoice.paidAmount)}
                required
                value={paymentModal.amount}
                onChange={(e) => setPaymentModal({ ...paymentModal, amount: Number(e.target.value) })}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896]"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Invoice Modal */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full sm:max-w-2xl bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.invoices.addInvoice}</h2>
              <button
                type="button"
                onClick={() => setCreating(null)}
                aria-label={t.common.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#211E20]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.invoices.invoiceNumber} *
                </label>
                <input
                  type="text"
                  required
                  value={creating.invoiceNumber || ''}
                  onChange={(e) => setCreating({ ...creating, invoiceNumber: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.orders.customer} *
                </label>
                <select
                  value={creating.customerId || ''}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    setCreating({
                      ...creating,
                      customerId: e.target.value,
                      customerName: c ? c.name : creating.customerName,
                      customerPhone: c?.phone || '',
                      customerAddress: c?.address || '',
                    });
                  }}
                  className={inputCls}
                >
                  <option value="">{t.orders.selectCustomer}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.customers.name} *
                </label>
                <input
                  type="text"
                  required
                  value={creating.customerName || ''}
                  onChange={(e) => setCreating({ ...creating, customerName: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.invoices.issueDate}
                </label>
                <input
                  type="date"
                  required
                  value={creating.issueDate || ''}
                  onChange={(e) => setCreating({ ...creating, issueDate: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.invoices.dueDate}
                </label>
                <input
                  type="date"
                  required
                  value={creating.dueDate || ''}
                  onChange={(e) => setCreating({ ...creating, dueDate: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1.5">
                  {t.common.status}
                </label>
                {(() => {
                  const cur = (creating.status || 'unpaid') as InvoiceStatus;
                  const next = getNextInvoiceStatus(cur);
                  const currentStep = getInvoiceStepMeta(cur);
                  const nextStep = getInvoiceStepMeta(next);
                  const StepIcon = currentStep.icon;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const total = creating.totalAmount || 0;
                        const nextPaid =
                          next === 'paid' ? total : next === 'partial' ? roundIDR(total / 2) : 0;
                        setCreating({ ...creating, status: next, paidAmount: nextPaid });
                      }}
                      title={t.calendar.nextStepTooltip.replace('{next}', nextStep.label)}
                      className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-all shadow-2xs active:scale-[0.98] ${currentStep.cls}`}
                    >
                      <StepIcon className="w-4 h-4 shrink-0" />
                      <span>{currentStep.label}</span>
                      <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
                    </button>
                  );
                })()}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#F5D6E3] dark:border-[#393236] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.orders.items}</span>
                <button
                  type="button"
                  onClick={addCreateItem}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
                  {t.orders.addItem}
                </button>
              </div>

              {(creating.items || []).map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <select
                      value={line.productId || ''}
                      onChange={(e) => updateCreateLine(idx, { productId: e.target.value })}
                      className="w-full min-h-[40px] px-2 text-xs bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    >
                      <option value="">{t.orders.selectProduct}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={line.quantity}
                      onChange={(e) => updateCreateLine(idx, { quantity: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-2 text-xs font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      value={line.unitPrice}
                      onChange={(e) => updateCreateLine(idx, { unitPrice: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-2 text-xs font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-lg"
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono text-xs text-[#361E28] dark:text-[#F5EFF1]">
                    {formatNumber(line.lineTotal)}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#F5D6E3] dark:border-[#393236]">
              <div className="text-xs font-mono text-[#361E28] dark:text-[#F5EFF1]">
                {t.common.total}: <strong>{formatIDR(creating.totalAmount || 0)}</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(null)}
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
