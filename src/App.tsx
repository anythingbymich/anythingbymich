import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Eye,
  EyeOff,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sun,
  Users,
  Wheat,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen.tsx';
import { CalendarTodoView } from './components/CalendarTodoView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ExpensesView } from './components/ExpensesView.tsx';
import { IngredientsView } from './components/IngredientsView.tsx';
import { InvoicesView } from './components/InvoicesView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { ProductsView } from './components/ProductsView.tsx';
import { RecipesView } from './components/RecipesView.tsx';
import { SalesReportsView } from './components/SalesReportsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext.tsx';
import { formatDateDDMMYYYY, formatIDR, roundIDR, todayJakartaISO } from './lib/format.ts';
import { isAuthorizedUser } from './lib/firebase.ts';
import type { AppSection } from './types/index.ts';

const AppShell: React.FC = () => {
  const {
    authReady,
    user,
    lang,
    setLang,
    theme,
    toggleTheme,
    hideSensitivePrices,
    toggleHideSensitivePrices,
    t,
    isOnline,
    isSyncing,
    syncQueue,
    syncPendingQueue,
    orders,
    toast,
  } = useWorkspace();

  const [section, setSection] = useState<AppSection>('dashboard');
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const todayIso = todayJakartaISO();
  const todayRevenue = useMemo(
    () =>
      roundIDR(
        orders
          .filter((o) => o.status !== 'cancelled' && o.orderDate === todayIso)
          .reduce((sum, o) => sum + (o.totalAmount || 0), 0)
      ),
    [orders, todayIso]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FFEFF5] dark:bg-[#191719] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#7E5C6B] dark:text-[#B5A8AD]">{t.common.loading}</div>
      </div>
    );
  }

  if (!user || !isAuthorizedUser(user)) {
    return (
      <>
        <AuthScreen />
        {toast && (
          <div
            role="status"
            className={`fixed bottom-6 right-4 z-50 max-w-sm px-4 py-3 rounded-xl text-xs font-medium shadow-md border ${
              toast.tone === 'error'
                ? 'bg-[#D9486E] text-white border-[#D9486E]'
                : toast.tone === 'warning'
                ? 'bg-white dark:bg-[#292427] text-[#C49355] dark:text-[#D8AC72] border-[#C49355]/40'
                : 'bg-[#361E28] dark:bg-[#292427] text-[#F5EFF1] border-[#393236]'
            }`}
          >
            {toast.text}
          </div>
        )}
      </>
    );
  }

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'calendar', label: t.nav.calendar, icon: CalendarDays },
    { id: 'orders', label: t.nav.orders, icon: ShoppingBag },
    { id: 'invoices', label: t.nav.invoices, icon: FileText },
    { id: 'recipes', label: t.nav.recipes, icon: BookOpen },
    { id: 'ingredients', label: t.nav.ingredients, icon: Wheat },
    { id: 'products', label: t.nav.products, icon: Package },
    { id: 'sales_reports', label: t.nav.sales_reports, icon: BarChart3 },
    { id: 'expenses', label: t.nav.expenses, icon: Receipt },
    { id: 'customers', label: t.nav.customers, icon: Users },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const primaryMobileTabs: Array<{
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'calendar', label: t.nav.calendar, icon: CalendarDays },
    { id: 'orders', label: t.nav.orders, icon: ShoppingBag },
    { id: 'invoices', label: t.nav.invoices, icon: FileText },
  ];

  const secondaryMobileItems = navItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.id === item.id)
  );

  const navigateTo = (target: AppSection) => {
    setSection(target);
    setMoreSheetOpen(false);
  };

  const activeNavLabel = navItems.find((n) => n.id === section)?.label || t.nav.dashboard;

  return (
    <div className="min-h-screen bg-[#FFEFF5] dark:bg-[#191719] text-[#361E28] dark:text-[#F5EFF1] flex transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-[#211E20] border-r border-[#F5D6E3] dark:border-[#393236] z-30">
        <div className="h-16 px-5 flex items-center border-b border-[#F5D6E3] dark:border-[#393236]">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1] hover:text-[#D6407E] dark:hover:text-[#D99AA7] transition-colors whitespace-nowrap"
          >
            <img
              src="/assets/aistudio/logo_anything_f16d0e91.png"
              alt="anythingbymich"
              className="w-8 h-8 rounded-lg object-cover shadow-2xs shrink-0"
            />
            <span>anythingbymich</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FFEFF5] dark:bg-[#D99AA7]/15 text-[#D6407E] dark:text-[#D99AA7] font-semibold'
                    : 'text-[#361E28] dark:text-[#F5EFF1] font-medium hover:bg-[#FFF7FA] dark:hover:bg-[#292427]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#D6407E] dark:text-[#D99AA7]' : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F5D6E3] dark:border-[#393236] text-xs space-y-1">
          <div className="font-mono font-semibold text-[#361E28] dark:text-[#F5EFF1]">
            {formatDateDDMMYYYY(todayIso)}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#7E5C6B] dark:text-[#B5A8AD] truncate">{t.dashboard.todayRevenue}</span>
            <span className="font-mono font-semibold tabular-nums text-[#D6407E] dark:text-[#D99AA7] whitespace-nowrap">
              {hideSensitivePrices ? 'Rp ••••••' : formatIDR(todayRevenue)}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#211E20]/95 backdrop-blur-md border-b border-[#F5D6E3] dark:border-[#393236] pt-safe">
          <div className="h-14 lg:h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="lg:hidden flex items-center gap-2 text-base font-bold tracking-tight text-[#361E28] dark:text-[#F5EFF1] whitespace-nowrap"
              >
                <img
                  src="/assets/aistudio/logo_anything_f16d0e91.png"
                  alt="anythingbymich"
                  className="w-7 h-7 rounded-lg object-cover shadow-2xs shrink-0"
                />
                <span>anythingbymich</span>
              </button>
              <span className="hidden lg:inline text-sm font-semibold text-[#361E28] dark:text-[#F5EFF1] truncate">
                {activeNavLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {syncQueue.length > 0 && isOnline && (
                <button
                  type="button"
                  onClick={() => syncPendingQueue()}
                  disabled={isSyncing}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30] text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#D6407E] dark:text-[#D99AA7] ${isSyncing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{t.pwa.syncNow}</span>
                </button>
              )}

              {/* Eye Privacy Toggle (mask HPP & sensitive prices) */}
              <button
                type="button"
                onClick={toggleHideSensitivePrices}
                aria-label={hideSensitivePrices ? t.showPrices : t.hidePrices}
                aria-pressed={hideSensitivePrices}
                title={hideSensitivePrices ? t.showPrices : t.hidePrices}
                className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                  hideSensitivePrices
                    ? 'border-[#F168A0] dark:border-[#D99AA7] bg-[#FFEFF5] dark:bg-[#D99AA7]/20 text-[#D6407E] dark:text-[#D99AA7]'
                    : 'border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30]'
                }`}
              >
                {hideSensitivePrices ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>

              {/* Minimal Light / Dark Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`${t.themeLabel}: ${theme === 'dark' ? t.darkMode : t.lightMode}`}
                title={`${t.themeLabel}: ${theme === 'dark' ? t.lightMode : t.darkMode}`}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1] hover:bg-[#FFF7FA] dark:hover:bg-[#332D30] transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Minimal Bilingual Switcher EN | ID */}
              <div
                className="inline-flex items-center p-0.5 bg-[#FFF7FA] dark:bg-[#191719] border border-[#F5D6E3] dark:border-[#393236] rounded-lg"
                role="group"
                aria-label={t.switchLangLabel}
              >
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[30px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1] shadow-2xs'
                      : 'text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('id')}
                  className={`min-h-[30px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    lang === 'id'
                      ? 'bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1] shadow-2xs'
                      : 'text-[#7E5C6B] dark:text-[#B5A8AD] hover:text-[#361E28] dark:hover:text-[#F5EFF1]'
                  }`}
                >
                  ID
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Real Offline Connectivity Banner */}
        {!isOnline && (
          <div className="bg-[#FFEFF5] dark:bg-[#292427] border-b border-[#F5D6E3] dark:border-[#393236] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs text-[#C49355] dark:text-[#D8AC72]">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span className="font-medium">{t.pwa.offlineBanner}</span>
            </div>
            {syncQueue.length > 0 && (
              <span className="font-mono font-semibold whitespace-nowrap">
                {syncQueue.length}
              </span>
            )}
          </div>
        )}

        {/* Active Workspace Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          {section === 'dashboard' && <DashboardView onNavigate={navigateTo} />}
          {section === 'calendar' && <CalendarTodoView onOpenOrders={() => navigateTo('orders')} />}
          {section === 'ingredients' && <IngredientsView />}
          {section === 'recipes' && <RecipesView />}
          {section === 'products' && <ProductsView />}
          {section === 'customers' && <CustomersView />}
          {section === 'orders' && <OrdersView onOpenInvoices={() => navigateTo('invoices')} />}
          {section === 'invoices' && <InvoicesView />}
          {section === 'expenses' && <ExpensesView />}
          {section === 'sales_reports' && <SalesReportsView />}
          {section === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#211E20]/95 backdrop-blur-md border-t border-[#F5D6E3] dark:border-[#393236] pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-15 items-center">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 ${
                  active ? 'text-[#D6407E] dark:text-[#D99AA7]' : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 ${
              secondaryMobileItems.some((i) => i.id === section)
                ? 'text-[#D6407E] dark:text-[#D99AA7]'
                : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium">{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet Drawer */}
      {moreSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-[#361E28]/40 dark:bg-black/60 backdrop-blur-xs">
          <div className="w-full bg-white dark:bg-[#211E20] rounded-t-3xl border-t border-[#F5D6E3] dark:border-[#393236] p-5 pb-safe max-h-[80vh] overflow-y-auto space-y-4">
            <div className="w-10 h-1.5 bg-[#F5D6E3] dark:bg-[#393236] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-[#361E28] dark:text-[#F5EFF1]">{t.nav.more}</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label={t.common.close}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#7E5C6B] dark:text-[#B5A8AD] hover:bg-[#FFF7FA] dark:hover:bg-[#292427]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pb-4">
              {secondaryMobileItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`min-h-[52px] flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors ${
                      active
                        ? 'border-[#F5A4C7] dark:border-[#D99AA7] bg-[#FFEFF5] dark:bg-[#D99AA7]/15 text-[#D6407E] dark:text-[#D99AA7]'
                        : 'border-[#F5D6E3] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#361E28] dark:text-[#F5EFF1]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#D6407E] dark:text-[#D99AA7]' : 'text-[#7E5C6B] dark:text-[#B5A8AD]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm px-4 py-3 rounded-xl text-xs font-medium shadow-md border ${
            toast.tone === 'error'
              ? 'bg-[#D9486E] text-white border-[#D9486E]'
              : toast.tone === 'warning'
              ? 'bg-white dark:bg-[#292427] text-[#C49355] dark:text-[#D8AC72] border-[#C49355]/40'
              : 'bg-[#361E28] dark:bg-[#292427] text-[#F5EFF1] border-[#393236]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <AppShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
