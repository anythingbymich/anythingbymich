import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { exportSalesReportExcel, exportSalesReportPDF, type SalesReportMetrics } from '../lib/exports.ts';
import {
  addDaysISO,
  formatDateDDMMYYYY,
  formatIDR,
  formatNumber,
  roundDecimal,
  roundIDR,
  todayJakartaISO,
} from '../lib/format.ts';

export const SalesReportsView: React.FC = () => {
  const { t, lang, orders, invoices, expenses, profile, hideSensitivePrices } = useWorkspace();
  const today = todayJakartaISO();
  const [fromDate, setFromDate] = useState(addDaysISO(today, -30));
  const [toDate, setToDate] = useState(today);

  const metrics: SalesReportMetrics = useMemo(() => {
    const periodOrders = orders.filter(
      (o) =>
        o.status !== 'cancelled' &&
        (!fromDate || o.orderDate >= fromDate) &&
        (!toDate || o.orderDate <= toDate)
    );
    const periodExpenses = expenses.filter(
      (e) => (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate)
    );
    const periodInvoices = invoices.filter(
      (inv) =>
        inv.status !== 'void' &&
        (!fromDate || inv.issueDate >= fromDate) &&
        (!toDate || inv.issueDate <= toDate)
    );

    const revenue = roundIDR(periodOrders.reduce((s, o) => s + (o.totalAmount || 0), 0));
    const cogs = roundIDR(periodOrders.reduce((s, o) => s + (o.totalCost || 0), 0));
    const grossProfit = roundIDR(revenue - cogs);
    const operatingExpenses = roundIDR(periodExpenses.reduce((s, e) => s + (e.amount || 0), 0));
    const netProfit = roundIDR(grossProfit - operatingExpenses);

    const invOut = periodInvoices.reduce(
      (s, inv) => s + Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0)),
      0
    );
    const ordOut = periodOrders
      .filter((o) => !o.invoiceId)
      .reduce((s, o) => s + Math.max(0, (o.totalAmount || 0) - (o.paidAmount || 0)), 0);
    const outstandingPayment = roundIDR(invOut + ordOut);

    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of periodOrders) {
      for (const item of o.items || []) {
        const key = item.productId || item.name;
        const prev = productMap.get(key) || { name: item.name, qty: 0, revenue: 0 };
        prev.qty = roundDecimal(prev.qty + (item.quantity || 0), 2);
        prev.revenue = roundIDR(prev.revenue + (item.lineTotal || 0));
        productMap.set(key, prev);
      }
    }
    const topProducts = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue);

    return {
      fromDate,
      toDate,
      revenue,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
      outstandingPayment,
      orders: periodOrders,
      expenses: periodExpenses,
      topProducts,
    };
  }, [orders, invoices, expenses, fromDate, toDate]);

  const grossMargin = metrics.revenue > 0 ? roundDecimal((metrics.grossProfit / metrics.revenue) * 100, 1) : 0;
  const netMargin = metrics.revenue > 0 ? roundDecimal((metrics.netProfit / metrics.revenue) * 100, 1) : 0;

  const cogsPct = metrics.revenue > 0 ? Math.min(100, Math.round((metrics.cogs / metrics.revenue) * 100)) : 0;
  const expPct =
    metrics.revenue > 0 ? Math.min(100 - cogsPct, Math.round((metrics.operatingExpenses / metrics.revenue) * 100)) : 0;
  const netPct = metrics.revenue > 0 ? Math.max(0, 100 - cogsPct - expPct) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">{t.reports.title}</h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.reports.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportSalesReportPDF(metrics, profile, lang)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1] text-xs font-semibold hover:bg-[#FFF7FA] dark:hover:bg-[#332D30] transition-colors whitespace-nowrap shadow-2xs"
          >
            <FileDown className="w-4 h-4 text-[#D6407E] dark:text-[#D99AA7]" />
            {t.reports.exportPDF}
          </button>
          <button
            type="button"
            onClick={() => exportSalesReportExcel(metrics, profile, lang)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t.reports.exportExcel}
          </button>
        </div>
      </div>

      {/* Date Range Controls */}
      <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-4 flex flex-col sm:flex-row sm:items-end gap-4 shadow-xs">
        <div>
          <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
            {t.reports.fromDate}
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 text-sm font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
            {t.reports.toDate}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 text-sm font-mono bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
          />
        </div>
        <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono pb-2">
          {t.reports.periodLabel}: {formatDateDDMMYYYY(fromDate)} – {formatDateDDMMYYYY(toDate)}
        </div>
      </div>

      {/* Profit & Loss Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-5 space-y-1.5 shadow-xs">
          <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{t.reports.revenue}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
            {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.revenue)}
          </div>
          <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono">
            {t.reports.cogs}: {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.cogs)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-5 space-y-1.5 shadow-xs">
          <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{t.reports.grossProfit}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
            {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.grossProfit)}
          </div>
          <div className="text-xs text-[#D6407E] dark:text-[#D99AA7] font-mono tabular-nums">
            {t.reports.profitMargin}: {hideSensitivePrices ? '•••%' : `${formatNumber(grossMargin, 1)}%`}
          </div>
        </div>

        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-5 space-y-1.5 shadow-xs">
          <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">{t.reports.netProfit}</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              metrics.netProfit >= 0
                ? 'text-[#648B70] dark:text-[#7EA88B]'
                : 'text-[#D9486E] dark:text-[#DF8790]'
            }`}
          >
            {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.netProfit)}
          </div>
          <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono tabular-nums">
            {t.reports.netMargin}: {hideSensitivePrices ? '•••%' : `${formatNumber(netMargin, 1)}%`} ·{' '}
            {t.reports.operatingExpenses}: {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.operatingExpenses)}
          </div>
        </div>
      </div>

      {/* Multi-tone Profit & Cost Composition Bar */}
      {metrics.revenue > 0 && !hideSensitivePrices && (
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
            <span className="font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.reports.revenue}</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#7E5C6B] dark:bg-[#B5A8AD]" />
                {t.reports.cogs} ({cogsPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F5A4C7] dark:bg-[#D99AA7]" />
                {t.reports.operatingExpenses} ({expPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#648B70] dark:bg-[#7EA88B]" />
                {t.reports.netProfit} ({netPct}%)
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#FFF7FA] dark:bg-[#191719] flex">
            {cogsPct > 0 && <div style={{ width: `${cogsPct}%` }} className="bg-[#7E5C6B] dark:bg-[#B5A8AD] h-full" />}
            {expPct > 0 && <div style={{ width: `${expPct}%` }} className="bg-[#F5A4C7] dark:bg-[#D99AA7] h-full" />}
            {netPct > 0 && <div style={{ width: `${netPct}%` }} className="bg-[#648B70] dark:bg-[#7EA88B] h-full" />}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#F5D6E3] dark:border-[#393236] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">
              {t.reports.ordersSummary}
            </h2>
            <span className="text-xs font-mono text-[#C49355] dark:text-[#D8AC72] font-semibold">
              {t.reports.outstandingPayment}: {hideSensitivePrices ? 'Rp ••••••' : formatIDR(metrics.outstandingPayment)}
            </span>
          </div>
          {metrics.orders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7E5C6B] dark:text-[#B5A8AD]">{t.common.noData}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FFF7FA] dark:bg-[#211E20] text-xs text-[#7E5C6B] dark:text-[#B5A8AD] border-b border-[#F5D6E3] dark:border-[#393236]">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">{t.orders.orderNumber}</th>
                    <th className="text-left font-medium px-3 py-3">{t.common.date}</th>
                    <th className="text-left font-medium px-3 py-3">{t.orders.customer}</th>
                    <th className="text-right font-medium px-5 py-3">{t.common.total}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
                  {metrics.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FFEFF5]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                        {o.orderNumber}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                        {formatDateDDMMYYYY(o.orderDate)}
                      </td>
                      <td className="px-3 py-3 text-[#361E28] dark:text-[#F5EFF1]">{o.customerName}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
                        {formatIDR(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#F5D6E3] dark:border-[#393236]">
            <h2 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.reports.topProducts}</h2>
          </div>
          {metrics.topProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7E5C6B] dark:text-[#B5A8AD]">{t.common.noData}</div>
          ) : (
            <ul className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
              {metrics.topProducts.map((p, i) => (
                <li key={i} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#361E28] dark:text-[#F5EFF1] truncate">{p.name}</div>
                    <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] font-mono tabular-nums">
                      {formatNumber(p.qty, 2)} {t.reports.unitsSold}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#D6407E] dark:text-[#D99AA7] whitespace-nowrap">
                    {hideSensitivePrices ? 'Rp ••••••' : formatIDR(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
