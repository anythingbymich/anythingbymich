import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CalendarDays,
  FilePlus2,
  Package,
  Plus,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatDateDDMMYYYY, formatIDR, formatNumber, roundIDR } from '../lib/format.ts';
import type { AppSection } from '../types/index.ts';

interface Props {
  onNavigate: (section: AppSection) => void;
}

export const DashboardView: React.FC<Props> = ({ onNavigate }) => {
  const {
    t,
    ingredients,
    products,
    orders,
    invoices,
    expenses,
    loadSampleData,
    loadingData,
  } = useWorkspace();

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = validOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const cogs = validOrders.reduce((sum, o) => sum + (o.totalCost || 0), 0);
    const grossProfit = roundIDR(revenue - cogs);
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const netProfit = roundIDR(grossProfit - totalExpenses);

    const activeInvoices = invoices.filter((inv) => inv.status !== 'void');
    const outstandingFromInvoices = activeInvoices.reduce(
      (sum, inv) => sum + Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0)),
      0
    );
    const ordersWithoutInvoices = validOrders.filter((o) => !o.invoiceId);
    const outstandingFromOrders = ordersWithoutInvoices.reduce(
      (sum, o) => sum + Math.max(0, (o.totalAmount || 0) - (o.paidAmount || 0)),
      0
    );
    const outstandingPayment = roundIDR(outstandingFromInvoices + outstandingFromOrders);

    const netMargin = revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;
    const lowStockIngredients = ingredients.filter((i) => i.stockQty <= i.minStockQty);
    const lowStockProducts = products.filter(
      (p) => typeof p.minStockQty === 'number' && p.stockQty <= p.minStockQty
    );

    const recentOrders = [...orders]
      .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''))
      .slice(0, 6);

    const cogsShare = revenue > 0 ? Math.min(100, Math.round((cogs / revenue) * 100)) : 0;
    const expShare = revenue > 0 ? Math.min(100 - cogsShare, Math.round((totalExpenses / revenue) * 100)) : 0;
    const profitShare = revenue > 0 ? Math.max(0, 100 - cogsShare - expShare) : 0;

    return {
      revenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      netMargin,
      outstandingPayment,
      lowStockIngredients,
      lowStockProducts,
      recentOrders,
      activeOrdersCount: validOrders.filter((o) => o.status !== 'delivered').length,
      unpaidInvoicesCount: activeInvoices.filter((i) => i.status !== 'paid').length,
      cogsShare,
      expShare,
      profitShare,
    };
  }, [orders, expenses, invoices, ingredients, products]);

  const isWorkspaceEmpty =
    !loadingData &&
    ingredients.length === 0 &&
    products.length === 0 &&
    orders.length === 0 &&
    expenses.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#30282B] dark:text-[#F5EFF1]">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-[#82767A] dark:text-[#B5A8AD] mt-0.5">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isWorkspaceEmpty && (
            <button
              type="button"
              onClick={() => loadSampleData()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EEE7E8] dark:border-[#393236] text-[#30282B] dark:text-[#F5EFF1] bg-white dark:bg-[#292427] text-xs font-semibold hover:bg-[#FAF8F7] dark:hover:bg-[#332D30] transition-colors whitespace-nowrap shadow-2xs"
            >
              <Sparkles className="w-4 h-4 text-[#B76E79] dark:text-[#D99AA7]" />
              {t.common.loadSampleData}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B76E79] text-white text-xs font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            {t.dashboard.newOrder}
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#82767A] dark:text-[#B5A8AD]">{t.dashboard.grossProfit}</span>
            <span className="w-2 h-2 rounded-full bg-[#B76E79] dark:bg-[#D99AA7]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#30282B] dark:text-[#F5EFF1]">
            {formatIDR(metrics.grossProfit)}
          </div>
          <div className="text-xs text-[#82767A] dark:text-[#B5A8AD] font-mono tabular-nums">
            {t.dashboard.totalRevenue}: {formatIDR(metrics.revenue)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#82767A] dark:text-[#B5A8AD]">{t.dashboard.netProfit}</span>
            <span
              className={`w-2 h-2 rounded-full ${
                metrics.netProfit >= 0 ? 'bg-[#648B70] dark:bg-[#7EA88B]' : 'bg-[#C76D76] dark:bg-[#DF8790]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              metrics.netProfit >= 0
                ? 'text-[#648B70] dark:text-[#7EA88B]'
                : 'text-[#C76D76] dark:text-[#DF8790]'
            }`}
          >
            {formatIDR(metrics.netProfit)}
          </div>
          <div className="text-xs text-[#82767A] dark:text-[#B5A8AD] font-mono tabular-nums">
            {t.dashboard.marginLabel}: {formatNumber(metrics.netMargin, 1)}% · {t.dashboard.totalExpenses}:{' '}
            {formatIDR(metrics.totalExpenses)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#82767A] dark:text-[#B5A8AD]">
              {t.dashboard.outstandingPayment}
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                metrics.outstandingPayment > 0 ? 'bg-[#C49355] dark:bg-[#D8AC72]' : 'bg-[#648B70] dark:bg-[#7EA88B]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              metrics.outstandingPayment > 0
                ? 'text-[#C49355] dark:text-[#D8AC72]'
                : 'text-[#30282B] dark:text-[#F5EFF1]'
            }`}
          >
            {formatIDR(metrics.outstandingPayment)}
          </div>
          <div className="text-xs text-[#82767A] dark:text-[#B5A8AD] font-mono tabular-nums">
            {t.dashboard.unpaidInvoicesCount}: {metrics.unpaidInvoicesCount}
          </div>
        </div>

        <div className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#82767A] dark:text-[#B5A8AD]">
              {t.dashboard.activeOrdersCount}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#D9A5AD] dark:bg-[#B5A8AD]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#30282B] dark:text-[#F5EFF1]">
            {formatNumber(metrics.activeOrdersCount)}
          </div>
          <div className="text-xs text-[#82767A] dark:text-[#B5A8AD] font-mono tabular-nums">
            {t.nav.products}: {formatNumber(products.length)} · {t.nav.ingredients}:{' '}
            {formatNumber(ingredients.length)}
          </div>
        </div>
      </div>

      {/* Balanced Financial Mix Bar (Multi-tone: Sage, Dusty Rose, Warm Gray) */}
      {metrics.revenue > 0 && (
        <div className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.dashboard.totalRevenue} · {formatIDR(metrics.revenue)}
            </span>
            <div className="flex flex-wrap items-center gap-4 text-[#82767A] dark:text-[#B5A8AD]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#82767A] dark:bg-[#B5A8AD]" />
                {t.reports.cogs} ({metrics.cogsShare}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#D9A5AD] dark:bg-[#D99AA7]" />
                {t.dashboard.totalExpenses} ({metrics.expShare}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#648B70] dark:bg-[#7EA88B]" />
                {t.dashboard.netProfit} ({metrics.profitShare}%)
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#FAF8F7] dark:bg-[#191719] flex">
            {metrics.cogsShare > 0 && (
              <div
                style={{ width: `${metrics.cogsShare}%` }}
                className="bg-[#82767A] dark:bg-[#B5A8AD] h-full"
              />
            )}
            {metrics.expShare > 0 && (
              <div
                style={{ width: `${metrics.expShare}%` }}
                className="bg-[#D9A5AD] dark:bg-[#D99AA7] h-full"
              />
            )}
            {metrics.profitShare > 0 && (
              <div
                style={{ width: `${metrics.profitShare}%` }}
                className="bg-[#648B70] dark:bg-[#7EA88B] h-full"
              />
            )}
          </div>
        </div>
      )}

      {/* Quick Actions Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="min-h-[52px] flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] hover:border-[#D9A5AD] dark:hover:border-[#D99AA7] hover:bg-[#F8EEF0]/50 dark:hover:bg-[#332D30] text-left transition-colors shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <CalendarDays className="w-5 h-5 text-[#B76E79] dark:text-[#D99AA7] shrink-0" />
            <span className="text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.nav.calendar}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-[#82767A] dark:text-[#B5A8AD]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cost_calculator')}
          className="min-h-[52px] flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] hover:border-[#D9A5AD] dark:hover:border-[#D99AA7] hover:bg-[#F8EEF0]/50 dark:hover:bg-[#332D30] text-left transition-colors shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <Calculator className="w-5 h-5 text-[#B76E79] dark:text-[#D99AA7] shrink-0" />
            <span className="text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.dashboard.openCalculator}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-[#82767A] dark:text-[#B5A8AD]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="min-h-[52px] flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] hover:border-[#D9A5AD] dark:hover:border-[#D99AA7] hover:bg-[#F8EEF0]/50 dark:hover:bg-[#332D30] text-left transition-colors shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <FilePlus2 className="w-5 h-5 text-[#B76E79] dark:text-[#D99AA7] shrink-0" />
            <span className="text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.nav.invoices}</span>
          </div>
          <ArrowRight className="w-4 h-4 text-[#82767A] dark:text-[#B5A8AD]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('expenses')}
          className="min-h-[52px] flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] hover:border-[#D9A5AD] dark:hover:border-[#D99AA7] hover:bg-[#F8EEF0]/50 dark:hover:bg-[#332D30] text-left transition-colors shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-[#B76E79] dark:text-[#D99AA7] shrink-0" />
            <span className="text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.dashboard.newExpense}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-[#82767A] dark:text-[#B5A8AD]" />
        </button>
      </div>

      {/* Two-Column Operations Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Orders */}
        <section className="lg:col-span-7 bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#EEE7E8] dark:border-[#393236] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.dashboard.recentOrders}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7] hover:underline min-h-[36px] px-2"
            >
              {t.nav.orders}
            </button>
          </div>

          {metrics.recentOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#82767A] dark:text-[#B5A8AD]">
              {t.dashboard.noOrdersYet}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F7] dark:bg-[#211E20] text-xs text-[#82767A] dark:text-[#B5A8AD] border-b border-[#EEE7E8] dark:border-[#393236]">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">{t.orders.orderNumber}</th>
                    <th className="text-left font-medium px-3 py-3">{t.orders.customer}</th>
                    <th className="text-left font-medium px-3 py-3">{t.common.date}</th>
                    <th className="text-left font-medium px-3 py-3">{t.common.status}</th>
                    <th className="text-right font-medium px-5 py-3">{t.common.total}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEE7E8] dark:divide-[#393236]">
                  {metrics.recentOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#F8EEF0]/70 dark:hover:bg-[#D99AA7]/10 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#30282B] dark:text-[#F5EFF1] whitespace-nowrap">
                        {ord.orderNumber}
                      </td>
                      <td className="px-3 py-3 text-[#30282B] dark:text-[#F5EFF1] max-w-[160px] truncate">
                        {ord.customerName}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#82767A] dark:text-[#B5A8AD] whitespace-nowrap">
                        {formatDateDDMMYYYY(ord.dueDate || ord.orderDate)}
                        {ord.dueTime ? ` · ${ord.dueTime}` : ''}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#82767A] dark:text-[#B5A8AD] whitespace-nowrap">
                        {t.orders.statuses[ord.status] || ord.status}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-[#30282B] dark:text-[#F5EFF1] whitespace-nowrap">
                        {formatIDR(ord.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low Stock / Inventory Alerts */}
        <section className="lg:col-span-5 bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#EEE7E8] dark:border-[#393236] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              {t.dashboard.lowStockAlerts} · {t.dashboard.inventoryLabel}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('ingredients')}
              className="text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7] hover:underline min-h-[36px] px-2"
            >
              {t.nav.ingredients}
            </button>
          </div>

          {metrics.lowStockIngredients.length === 0 && metrics.lowStockProducts.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Package className="w-6 h-6 text-[#648B70] dark:text-[#7EA88B] mx-auto" />
              <p className="text-sm text-[#82767A] dark:text-[#B5A8AD]">{t.dashboard.allStockHealthy}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEE7E8] dark:divide-[#393236]">
              {metrics.lowStockIngredients.map((item) => (
                <li key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-[#C49355] dark:text-[#D8AC72] shrink-0" />
                      <span className="text-sm font-medium text-[#30282B] dark:text-[#F5EFF1] truncate">
                        {item.name}
                      </span>
                    </div>
                    <p className="text-xs text-[#82767A] dark:text-[#B5A8AD] mt-0.5">
                      {t.nav.ingredients} · Min {formatNumber(item.minStockQty, 2)} {item.unit}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#C49355] dark:text-[#D8AC72] whitespace-nowrap">
                    {formatNumber(item.stockQty, 2)} {item.unit}
                  </span>
                </li>
              ))}
              {metrics.lowStockProducts.map((item) => (
                <li key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-[#C49355] dark:text-[#D8AC72] shrink-0" />
                      <span className="text-sm font-medium text-[#30282B] dark:text-[#F5EFF1] truncate">
                        {item.name}
                      </span>
                    </div>
                    <p className="text-xs text-[#82767A] dark:text-[#B5A8AD] mt-0.5">
                      {t.nav.products} · Min {formatNumber(item.minStockQty ?? 0)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#C49355] dark:text-[#D8AC72] whitespace-nowrap">
                    {formatNumber(item.stockQty)} {item.unit || 'pcs'}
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
