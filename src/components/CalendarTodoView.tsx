import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock,
  Edit2,
  Eye,
  MapPin,
  PackageCheck,
  Plus,
  Trash2,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatDateDDMMYYYY, formatIDR, roundIDR, todayJakartaISO } from '../lib/format.ts';
import type { Invoice, Order, OrderStatus, TodoItem } from '../types/index.ts';

interface Props {
  onOpenOrders: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildMonthGrid(year: number, monthIndex: number): Array<{ iso: string; day: number; inMonth: boolean }> {
  const firstDayOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const jsDay = firstDayOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (jsDay + 6) % 7; // Mon=0..Sun=6
  const start = new Date(Date.UTC(year, monthIndex, 1 - mondayOffset));
  const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(start.getTime() + i * 86400000);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const d = dt.getUTCDate();
    cells.push({
      iso: `${y}-${pad2(m + 1)}-${pad2(d)}`,
      day: d,
      inMonth: y === year && m === monthIndex,
    });
  }
  return cells;
}

function formatMonthTitle(year: number, monthIndex: number, lang: 'en' | 'id'): string {
  const dt = new Date(Date.UTC(year, monthIndex, 15, 5, 0, 0));
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
    timeZone: 'Asia/Jakarta',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

function formatSelectedDayHeading(iso: string, lang: 'en' | 'id'): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return formatDateDDMMYYYY(iso);
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

function sortTimeValue(timeStr?: string): string {
  return timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '99:99';
}

export const CalendarTodoView: React.FC<Props> = ({ onOpenOrders }) => {
  const { t, lang, orders, invoices, todos, customers, upsertRecord, deleteRecord, showToast } = useWorkspace();
  const todayISO = todayJakartaISO();

  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [viewYearMonth, setViewYearMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayISO.split('-').map(Number);
    return { year: y || 2026, month: (m || 1) - 1 };
  });

  const [showAllOrders, setShowAllOrders] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Partial<TodoItem> | null>(null);
  const [isNewTodo, setIsNewTodo] = useState(false);

  const customerMap = useMemo(() => {
    const map = new Map<string, { phone?: string; address?: string }>();
    for (const c of customers) {
      map.set(c.id, { phone: c.phone, address: c.address });
      map.set(c.name.toLowerCase(), { phone: c.phone, address: c.address });
    }
    return map;
  }, [customers]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );

  const invoiceById = useMemo(() => {
    const map = new Map<string, Invoice>();
    for (const inv of invoices) {
      if (inv.status !== 'void') map.set(inv.id, inv);
    }
    return map;
  }, [invoices]);

  const getOrderPaymentStatus = (ord: Order): 'unpaid' | 'partial' | 'paid' => {
    if (ord.invoiceId) {
      const linkedInv = invoiceById.get(ord.invoiceId);
      if (linkedInv && (linkedInv.status === 'unpaid' || linkedInv.status === 'partial' || linkedInv.status === 'paid')) {
        return linkedInv.status;
      }
    }
    const total = roundIDR(ord.totalAmount || 0);
    const paid = roundIDR(ord.paidAmount || 0);
    if (total > 0 && paid >= total) return 'paid';
    if (paid > 0) return 'partial';
    return 'unpaid';
  };

  const isOrderFullyCompleted = (ord: Order): boolean =>
    ord.status === 'received' && getOrderPaymentStatus(ord) === 'paid';

  // Orders are only cleared from the active Calendar & To-Do when BOTH
  // delivery is completed (received) AND payment is fully paid.
  const todoOrders = useMemo(
    () => activeOrders.filter((o) => !(o.status === 'received' && getOrderPaymentStatus(o) === 'paid')),
    [activeOrders, invoiceById]
  );

  const visibleCalendarOrders = showAllOrders ? activeOrders : todoOrders;

  const monthPrefix = `${viewYearMonth.year}-${pad2(viewYearMonth.month + 1)}`;

  const ordersByDate = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const ord of visibleCalendarOrders) {
      const dateKey = ord.dueDate || ord.orderDate;
      if (!dateKey) continue;
      const list = map.get(dateKey) || [];
      list.push(ord);
      map.set(dateKey, list);
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => sortTimeValue(a.dueTime).localeCompare(sortTimeValue(b.dueTime)));
      map.set(k, list);
    }
    return map;
  }, [visibleCalendarOrders]);

  const todosByDate = useMemo(() => {
    const map = new Map<string, TodoItem[]>();
    for (const td of todos) {
      if (!td.dueDate) continue;
      const list = map.get(td.dueDate) || [];
      list.push(td);
      map.set(td.dueDate, list);
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return sortTimeValue(a.dueTime).localeCompare(sortTimeValue(b.dueTime));
      });
      map.set(k, list);
    }
    return map;
  }, [todos]);

  const calendarCells = useMemo(
    () => buildMonthGrid(viewYearMonth.year, viewYearMonth.month),
    [viewYearMonth.year, viewYearMonth.month]
  );

  const selectedOrders = ordersByDate.get(selectedDate) || [];
  const selectedTodos = todosByDate.get(selectedDate) || [];

  const stats = useMemo(() => {
    const deliveriesThisMonth = activeOrders.filter((o) =>
      (o.dueDate || o.orderDate || '').startsWith(monthPrefix)
    ).length;
    const pendingDeliveries = todoOrders.length;
    const openTasks = todos.filter((td) => !td.completed).length;
    return { deliveriesThisMonth, pendingDeliveries, openTasks };
  }, [activeOrders, todoOrders, todos, monthPrefix]);

  const upcomingFeed = useMemo(() => {
    type FeedEntry =
      | { kind: 'order'; date: string; time: string; order: Order }
      | { kind: 'todo'; date: string; time: string; todo: TodoItem };

    const entries: FeedEntry[] = [];
    for (const ord of visibleCalendarOrders) {
      const date = ord.dueDate || ord.orderDate;
      if (!date) continue;
      entries.push({
        kind: 'order',
        date,
        time: sortTimeValue(ord.dueTime),
        order: ord,
      });
    }
    for (const td of todos) {
      if (!td.dueDate) continue;
      if (showAllOrders || td.dueDate >= todayISO || !td.completed) {
        entries.push({
          kind: 'todo',
          date: td.dueDate,
          time: sortTimeValue(td.dueTime),
          todo: td,
        });
      }
    }
    entries.sort((a, b) => {
      const dCmp = a.date.localeCompare(b.date);
      if (dCmp !== 0) return dCmp;
      return a.time.localeCompare(b.time);
    });
    return showAllOrders ? entries : entries.slice(0, 12);
  }, [visibleCalendarOrders, todos, todayISO, showAllOrders]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYearMonth.year, viewYearMonth.month + delta, 1));
    setViewYearMonth({ year: dt.getUTCFullYear(), month: dt.getUTCMonth() });
  };

  const jumpToToday = () => {
    const [y, m] = todayISO.split('-').map(Number);
    setViewYearMonth({ year: y || 2026, month: (m || 1) - 1 });
    setSelectedDate(todayISO);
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
          cls: 'bg-[#648B70] text-white dark:bg-[#7EA88B] dark:text-[#191719] border-[#648B70] dark:hover:bg-[#6E997B]',
        };
      default:
        return {
          label: t.orders.statuses.pending,
          icon: Clock,
          cls: 'bg-[#FFF7FA] dark:bg-[#191719] text-[#7E5C6B] dark:text-[#B5A8AD] border-[#F5D6E3] dark:border-[#393236] hover:bg-[#FFEFF5] dark:hover:bg-[#292427] hover:text-[#D6407E] dark:hover:text-[#D99AA7]',
        };
    }
  };

  const handleOrderStatusToggle = async (ord: Order) => {
    if (ord.status === 'cancelled') return;
    const nextStatus = getNextStatus(ord.status);
    const payStatus = getOrderPaymentStatus(ord);
    await upsertRecord<Order>(
      'orders',
      {
        ...ord,
        status: nextStatus,
      },
      false
    );
    if (nextStatus === 'received') {
      if (payStatus === 'paid') {
        showToast(t.calendar.orderMarkedCompletedPaid, 'success');
      } else {
        showToast(t.calendar.orderMarkedReceivedUnpaid, 'warning');
      }
    }
  };

  const getNextPaymentStatus = (st: 'unpaid' | 'partial' | 'paid'): 'unpaid' | 'partial' | 'paid' => {
    if (st === 'unpaid') return 'partial';
    if (st === 'partial') return 'paid';
    return 'unpaid';
  };

  const getPaymentStepMeta = (
    st: 'unpaid' | 'partial' | 'paid'
  ): {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    cls: string;
  } => {
    switch (st) {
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

  const handleOrderPaymentToggle = async (ord: Order) => {
    if (ord.status === 'cancelled') return;
    const current = getOrderPaymentStatus(ord);
    const next = getNextPaymentStatus(current);
    const total = roundIDR(ord.totalAmount || 0);
    const nextPaid = next === 'paid' ? total : next === 'partial' ? roundIDR(total / 2) : 0;

    await upsertRecord<Order>(
      'orders',
      {
        ...ord,
        paidAmount: nextPaid,
      },
      false
    );

    if (ord.invoiceId) {
      const linkedInv = invoices.find((i) => i.id === ord.invoiceId && i.status !== 'void');
      if (linkedInv) {
        await upsertRecord<Invoice>(
          'invoices',
          {
            ...linkedInv,
            status: next,
            paidAmount: nextPaid,
          },
          false,
          true
        );
      }
    }

    if (next === 'paid' && ord.status === 'received') {
      showToast(t.calendar.orderMarkedCompletedPaid, 'success');
    }
  };

  const handleToggleTodoCompleted = async (td: TodoItem) => {
    await upsertRecord<TodoItem>(
      'todos',
      {
        ...td,
        completed: !td.completed,
      },
      false
    );
  };

  const openNewTodo = (dateStr = selectedDate) => {
    setIsNewTodo(true);
    setEditingTodo({
      title: '',
      dueDate: dateStr,
      dueTime: '09:00',
      completed: false,
      orderId: '',
      notes: '',
    });
  };

  const openEditTodo = (td: TodoItem) => {
    setIsNewTodo(false);
    setEditingTodo({ ...td });
  };

  const handleSaveTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTodo || !editingTodo.title?.trim() || !editingTodo.dueDate) return;
    const savedDate = editingTodo.dueDate;
    await upsertRecord<TodoItem>(
      'todos',
      {
        id: editingTodo.id || '',
        title: editingTodo.title.trim(),
        dueDate: savedDate,
        dueTime: (editingTodo.dueTime || '').trim(),
        completed: Boolean(editingTodo.completed),
        orderId: editingTodo.orderId || '',
        notes: (editingTodo.notes || '').trim(),
      },
      isNewTodo
    );
    setSelectedDate(savedDate);
    const [y, m] = savedDate.split('-').map(Number);
    if (y && m) setViewYearMonth({ year: y, month: m - 1 });
    setEditingTodo(null);
  };

  const renderOrderStatusToggle = (ord: Order) => {
    const current = getStepMeta(ord.status);
    const next = getStepMeta(getNextStatus(ord.status));
    const Icon = current.icon;
    const tooltip = t.calendar.nextStepTooltip.replace('{next}', next.label);

    return (
      <button
        type="button"
        onClick={() => handleOrderStatusToggle(ord)}
        title={tooltip}
        aria-label={`${ord.orderNumber}: ${current.label}. ${tooltip}`}
        className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs whitespace-nowrap active:scale-[0.98] ${current.cls}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{current.label}</span>
        <ChevronRight className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>
    );
  };

  const renderPaymentStatusToggle = (ord: Order) => {
    const currentPay = getOrderPaymentStatus(ord);
    const nextPay = getNextPaymentStatus(currentPay);
    const current = getPaymentStepMeta(currentPay);
    const next = getPaymentStepMeta(nextPay);
    const Icon = current.icon;
    const tooltip = t.calendar.nextStepTooltip.replace('{next}', next.label);

    return (
      <button
        type="button"
        onClick={() => handleOrderPaymentToggle(ord)}
        title={tooltip}
        aria-label={`${ord.orderNumber} (${t.common.status}): ${current.label}. ${tooltip}`}
        className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs whitespace-nowrap active:scale-[0.98] ${current.cls}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{current.label}</span>
        <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
      </button>
    );
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] placeholder:text-[#7E5C6B] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1]">
            {t.calendar.title}
          </h1>
          <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">{t.calendar.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllOrders((prev) => !prev)}
            aria-pressed={showAllOrders}
            className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shadow-2xs ${
              showAllOrders
                ? 'border-[#F168A0] dark:border-[#D99AA7] bg-[#FFEFF5] dark:bg-[#D99AA7]/20 text-[#D6407E] dark:text-[#D99AA7]'
                : 'border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>{showAllOrders ? t.calendar.showAllOrders : t.calendar.activeOnlyOrders}</span>
            <span className="font-mono text-[11px] opacity-80">
              ({showAllOrders ? activeOrders.length : todoOrders.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => openNewTodo(selectedDate)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#F168A0] text-white text-xs font-semibold hover:bg-[#D94B86] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            {t.calendar.addTodo}
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-4 space-y-1 shadow-xs">
          <span className="text-xs font-medium text-[#7E5C6B] dark:text-[#B5A8AD]">
            {t.calendar.totalScheduled}
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#361E28] dark:text-[#F5EFF1]">
            {stats.deliveriesThisMonth}
          </div>
        </div>
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-4 space-y-1 shadow-xs">
          <span className="text-xs font-medium text-[#7E5C6B] dark:text-[#B5A8AD]">
            {t.calendar.pendingDeliveries}
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#D6407E] dark:text-[#D99AA7]">
            {stats.pendingDeliveries}
          </div>
        </div>
        <div className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl p-4 space-y-1 shadow-xs">
          <span className="text-xs font-medium text-[#7E5C6B] dark:text-[#B5A8AD]">
            {t.calendar.openTasks}
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#648B70] dark:text-[#7EA88B]">
            {stats.openTasks}
          </div>
        </div>
      </div>

      {/* Calendar Grid + Selected Day Agenda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar */}
        <section className="lg:col-span-7 bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#F5D6E3] dark:border-[#393236] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarIcon className="w-4 h-4 text-[#D6407E] dark:text-[#D99AA7] shrink-0" />
              <h2 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1] capitalize truncate">
                {formatMonthTitle(viewYearMonth.year, viewYearMonth.month, lang)}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={jumpToToday}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-[#FFF7FA] dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30] transition-colors whitespace-nowrap"
              >
                {t.calendar.today}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20] text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-4">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {t.calendar.weekdays.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-semibold text-[#7E5C6B] dark:text-[#B5A8AD] py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 6x7 Day Cells */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const dayOrders = ordersByDate.get(cell.iso) || [];
                const dayTodos = todosByDate.get(cell.iso) || [];
                const totalCount = dayOrders.length + dayTodos.length;
                const isSelected = selectedDate === cell.iso;
                const isToday = todayISO === cell.iso;

                const previewChips: Array<{ key: string; text: string; tone: 'sage' | 'rose' | 'amber' | 'neutral' }> = [];
                for (const ord of dayOrders) {
                  const timePrefix = ord.dueTime ? `${ord.dueTime} ` : '';
                  const tone = isOrderFullyCompleted(ord)
                    ? 'sage'
                    : ord.status === 'delivered' || ord.status === 'ready' || ord.status === 'received'
                    ? 'rose'
                    : 'amber';
                  previewChips.push({
                    key: ord.id,
                    text: `${timePrefix}${ord.customerName}`,
                    tone,
                  });
                }
                for (const td of dayTodos) {
                  const timePrefix = td.dueTime ? `${td.dueTime} ` : '';
                  previewChips.push({
                    key: td.id,
                    text: `${timePrefix}${td.title}`,
                    tone: td.completed ? 'sage' : 'neutral',
                  });
                }

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`min-h-[68px] sm:min-h-[86px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-[#F168A0] dark:border-[#D99AA7] bg-[#FFEFF5]/80 dark:bg-[#D99AA7]/15'
                        : isToday
                        ? 'border-[#F5A4C7] dark:border-[#D99AA7]/50 bg-[#FFF7FA] dark:bg-[#211E20]'
                        : 'border-[#F5D6E3]/80 dark:border-[#393236]/80 bg-white dark:bg-[#292427] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]'
                    } ${!cell.inMonth ? 'opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold leading-none ${
                          isToday
                            ? 'text-[#D6407E] dark:text-[#D99AA7]'
                            : 'text-[#361E28] dark:text-[#F5EFF1]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {totalCount > 0 && (
                        <span className="text-[10px] font-mono tabular-nums font-semibold text-[#7E5C6B] dark:text-[#B5A8AD]">
                          {totalCount}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 mt-1 w-full overflow-hidden">
                      {previewChips.slice(0, 2).map((chip) => (
                        <div
                          key={chip.key}
                          className={`truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${
                            chip.tone === 'sage'
                              ? 'bg-[#648B70]/15 text-[#648B70] dark:bg-[#7EA88B]/20 dark:text-[#7EA88B]'
                              : chip.tone === 'rose'
                              ? 'bg-[#F168A0]/15 text-[#D6407E] dark:bg-[#D99AA7]/20 dark:text-[#D99AA7]'
                              : chip.tone === 'amber'
                              ? 'bg-[#C49355]/15 text-[#C49355] dark:bg-[#D8AC72]/20 dark:text-[#D8AC72]'
                              : 'bg-[#F5D6E3]/80 text-[#361E28] dark:bg-[#332D30] dark:text-[#F5EFF1]'
                          }`}
                        >
                          {chip.text}
                        </div>
                      ))}
                      {previewChips.length > 2 && (
                        <div className="text-[10px] font-mono text-[#7E5C6B] dark:text-[#B5A8AD] px-0.5">
                          +{previewChips.length - 2}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Selected Day Schedule & To-Do List */}
        <section className="lg:col-span-5 bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#F5D6E3] dark:border-[#393236] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-mono text-[#D6407E] dark:text-[#D99AA7] font-semibold">
                {formatDateDDMMYYYY(selectedDate)}
              </div>
              <h2 className="text-sm font-semibold text-[#361E28] dark:text-[#F5EFF1] capitalize truncate">
                {formatSelectedDayHeading(selectedDate, lang)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openNewTodo(selectedDate)}
              className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-[#FFF7FA] dark:bg-[#211E20] text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7]" />
              {t.calendar.addTodo}
            </button>
          </div>

          <div className="p-5 space-y-5">
            {selectedOrders.length === 0 && selectedTodos.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm text-[#7E5C6B] dark:text-[#B5A8AD]">{t.calendar.noScheduleForDay}</p>
              </div>
            ) : (
              <>
                {/* Scheduled Order Deliveries */}
                {selectedOrders.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[#7E5C6B] dark:text-[#B5A8AD]">
                        {t.calendar.deliveriesLabel} ({selectedOrders.length})
                      </h3>
                      <button
                        type="button"
                        onClick={onOpenOrders}
                        className="text-xs font-semibold text-[#D6407E] dark:text-[#D99AA7] hover:underline"
                      >
                        {t.calendar.viewOrder}
                      </button>
                    </div>

                    <div className="space-y-3">
                      {selectedOrders.map((ord) => {
                        const cust = customerMap.get(ord.customerId || '') || customerMap.get(ord.customerName.toLowerCase());
                        return (
                          <div
                            key={ord.id}
                            className="p-3.5 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-[#FFF7FA]/70 dark:bg-[#211E20] space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#D6407E] dark:text-[#D99AA7]">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  <span>{ord.dueTime ? `${ord.dueTime} WIB` : t.calendar.timeNotSet}</span>
                                  <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">·</span>
                                  <span className="text-[#361E28] dark:text-[#F5EFF1]">{ord.orderNumber}</span>
                                </div>
                                <div className="text-sm font-semibold text-[#361E28] dark:text-[#F5EFF1] mt-1">
                                  {ord.customerName}
                                </div>
                                {cust?.address && (
                                  <div className="flex items-start gap-1 text-xs text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5">
                                    <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                                    <span className="line-clamp-2">{cust.address}</span>
                                  </div>
                                )}
                              </div>
                              <div className="text-right font-mono tabular-nums text-xs font-semibold text-[#361E28] dark:text-[#F5EFF1] shrink-0">
                                {formatIDR(ord.totalAmount)}
                              </div>
                            </div>

                            {ord.items.length > 0 && (
                              <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD]">
                                {ord.items.map((it) => `${it.quantity}x ${it.name}`).join(' · ')}
                              </div>
                            )}

                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              {renderOrderStatusToggle(ord)}
                              {renderPaymentStatusToggle(ord)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Studio To-Do Checklist */}
                {selectedTodos.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#F5D6E3] dark:border-[#393236]">
                    <h3 className="text-xs font-semibold text-[#7E5C6B] dark:text-[#B5A8AD]">
                      {t.calendar.tasksLabel} ({selectedTodos.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedTodos.map((td) => {
                        const linkedOrder = td.orderId ? orders.find((o) => o.id === td.orderId) : undefined;
                        return (
                          <div
                            key={td.id}
                            className="flex items-start gap-3 p-3 rounded-xl border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#211E20]"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleTodoCompleted(td)}
                              aria-label={t.calendar.markDone}
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                td.completed
                                  ? 'bg-[#648B70] border-[#648B70] text-white dark:bg-[#7EA88B] dark:border-[#7EA88B] dark:text-[#191719]'
                                  : 'border-[#F5A4C7] dark:border-[#B5A8AD] hover:border-[#F168A0]'
                              }`}
                            >
                              {td.completed && <Check className="w-3.5 h-3.5" />}
                            </button>

                            <div className="flex-1 min-w-0">
                              <div
                                className={`text-sm font-medium ${
                                  td.completed
                                    ? 'line-through text-[#7E5C6B] dark:text-[#B5A8AD]'
                                    : 'text-[#361E28] dark:text-[#F5EFF1]'
                                }`}
                              >
                                {td.title}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5 font-mono">
                                {td.dueTime && <span>{td.dueTime} WIB</span>}
                                {linkedOrder && (
                                  <>
                                    {td.dueTime && <span>·</span>}
                                    <span className="text-[#D6407E] dark:text-[#D99AA7]">
                                      {linkedOrder.orderNumber} ({linkedOrder.customerName})
                                    </span>
                                  </>
                                )}
                              </div>
                              {td.notes && (
                                <p className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] mt-1">{td.notes}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditTodo(td)}
                                aria-label={t.common.edit}
                                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteRecord('todos', td.id)}
                                aria-label={t.common.delete}
                                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#D9486E] dark:text-[#DF8790] hover:bg-[#FFEFF5] dark:hover:bg-[#332D30]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Upcoming Chronological Schedule Table */}
      <section className="bg-white dark:bg-[#292427] border border-[#F5D6E3] dark:border-[#393236] rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-[#F5D6E3] dark:border-[#393236] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">
            {t.calendar.upcomingLabel}
          </h2>
        </div>

        {upcomingFeed.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#7E5C6B] dark:text-[#B5A8AD]">
            {t.calendar.noUpcoming}
          </div>
        ) : (
          <div className="divide-y divide-[#F5D6E3] dark:divide-[#393236]">
            {upcomingFeed.map((entry) => {
              if (entry.kind === 'order') {
                const ord = entry.order;
                return (
                  <div
                    key={`ord_${ord.id}`}
                    className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FFEFF5]/50 dark:hover:bg-[#D99AA7]/5 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(entry.date);
                          const [y, m] = entry.date.split('-').map(Number);
                          if (y && m) setViewYearMonth({ year: y, month: m - 1 });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FFF7FA] dark:bg-[#211E20] border border-[#F5D6E3] dark:border-[#393236] text-left shrink-0"
                      >
                        <div className="text-xs font-mono tabular-nums font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                          {formatDateDDMMYYYY(entry.date)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#D6407E] dark:text-[#D99AA7]">
                          {ord.dueTime ? `${ord.dueTime} WIB` : t.calendar.timeNotSet}
                        </div>
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-[#7E5C6B] dark:text-[#B5A8AD]">·</span>
                          <span className="font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                            {ord.customerName}
                          </span>
                        </div>
                        <div className="text-xs text-[#7E5C6B] dark:text-[#B5A8AD] mt-0.5 truncate">
                          {ord.items.map((it) => `${it.quantity}x ${it.name}`).join(' · ') || formatIDR(ord.totalAmount)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {renderOrderStatusToggle(ord)}
                      {renderPaymentStatusToggle(ord)}
                    </div>
                  </div>
                );
              }

              const td = entry.todo;
              return (
                <div
                  key={`td_${td.id}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FFEFF5]/50 dark:hover:bg-[#D99AA7]/5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTodoCompleted(td)}
                      aria-label={t.calendar.markDone}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        td.completed
                          ? 'bg-[#648B70] border-[#648B70] text-white dark:bg-[#7EA88B] dark:border-[#7EA88B] dark:text-[#191719]'
                          : 'border-[#F5A4C7] dark:border-[#B5A8AD] hover:border-[#F168A0]'
                      }`}
                    >
                      {td.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          td.completed
                            ? 'line-through text-[#7E5C6B] dark:text-[#B5A8AD]'
                            : 'text-[#361E28] dark:text-[#F5EFF1]'
                        }`}
                      >
                        {td.title}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#7E5C6B] dark:text-[#B5A8AD]">
                        {formatDateDDMMYYYY(td.dueDate)} {td.dueTime ? `· ${td.dueTime} WIB` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditTodo(td)}
                      aria-label={t.common.edit}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit To-Do Modal */}
      {editingTodo && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleSaveTodo}
            className="w-full sm:max-w-lg bg-white dark:bg-[#292427] rounded-t-2xl sm:rounded-2xl border border-[#F5D6E3] dark:border-[#393236] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#361E28] dark:text-[#F5EFF1]">
                {isNewTodo ? t.calendar.addTodo : t.calendar.editTodo}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTodo(null)}
                aria-label={t.common.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#211E20]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                {t.calendar.todoTitle} *
              </label>
              <input
                type="text"
                required
                placeholder={t.calendar.todoPlaceholder}
                value={editingTodo.title || ''}
                onChange={(e) => setEditingTodo({ ...editingTodo, title: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.calendar.todoDate} *
                </label>
                <input
                  type="date"
                  required
                  value={editingTodo.dueDate || ''}
                  onChange={(e) => setEditingTodo({ ...editingTodo, dueDate: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                  {t.calendar.todoTime}
                </label>
                <input
                  type="time"
                  value={editingTodo.dueTime || ''}
                  onChange={(e) => setEditingTodo({ ...editingTodo, dueTime: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                {t.calendar.linkedOrder}
              </label>
              <select
                value={editingTodo.orderId || ''}
                onChange={(e) => setEditingTodo({ ...editingTodo, orderId: e.target.value })}
                className={inputCls}
              >
                <option value="">{t.calendar.noLinkedOrder}</option>
                {activeOrders.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    {ord.orderNumber} — {ord.customerName} ({formatDateDDMMYYYY(ord.dueDate || ord.orderDate)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#361E28] dark:text-[#F5EFF1] mb-1">
                {t.common.notes}
              </label>
              <textarea
                rows={2}
                value={editingTodo.notes || ''}
                onChange={(e) => setEditingTodo({ ...editingTodo, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] text-[#361E28] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#F168A0] dark:focus:border-[#D99AA7]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F5D6E3] dark:border-[#393236]">
              <button
                type="button"
                onClick={() => setEditingTodo(null)}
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
