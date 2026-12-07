import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Moon, RefreshCw, Sparkles, Sun, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { formatDateTimeJakarta } from '../lib/format.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const SettingsView: React.FC = () => {
  const {
    t,
    lang,
    setLang,
    theme,
    setTheme,
    user,
    profile,
    saveProfile,
    syncQueue,
    syncPendingQueue,
    discardQueueItem,
    isSyncing,
    isOnline,
    loadSampleData,
    signOutUser,
  } = useWorkspace();

  const [form, setForm] = useState({
    businessName: profile?.businessName || 'anythingbymich',
    ownerName: profile?.ownerName || user?.displayName || '',
    phone: profile?.phone || '',
    address: profile?.address || '',
    bankName: profile?.bankName || '',
    bankAccountNumber: profile?.bankAccountNumber || '',
    bankAccountName: profile?.bankAccountName || '',
    taxRatePercent: profile?.taxRatePercent ?? 0,
    invoiceNotes: profile?.invoiceNotes || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        businessName: profile.businessName || 'anythingbymich',
        ownerName: profile.ownerName || '',
        phone: profile.phone || '',
        address: profile.address || '',
        bankName: profile.bankName || '',
        bankAccountNumber: profile.bankAccountNumber || '',
        bankAccountName: profile.bankAccountName || '',
        taxRatePercent: profile.taxRatePercent ?? 0,
        invoiceNotes: profile.invoiceNotes || '',
      });
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({
        ...form,
        taxRatePercent: Math.max(0, Math.min(100, Number(form.taxRatePercent) || 0)),
      });
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] text-[#30282B] dark:text-[#F5EFF1] placeholder:text-[#82767A] dark:placeholder:text-[#B5A8AD] rounded-xl focus:outline-none focus:border-[#B76E79] dark:focus:border-[#D99AA7]';

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#30282B] dark:text-[#F5EFF1]">{t.settings.title}</h1>
        <p className="text-sm text-[#82767A] dark:text-[#B5A8AD] mt-0.5">{t.settings.subtitle}</p>
      </div>

      {/* Language, Localization & Theme */}
      <section className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.settings.languageSection}</h2>
          <p className="text-xs text-[#82767A] dark:text-[#B5A8AD] mt-1 leading-relaxed">{t.settings.languageDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center gap-1 p-1 bg-[#FAF8F7] dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] rounded-xl">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                lang === 'en'
                  ? 'bg-white dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7] shadow-2xs'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              English (EN)
            </button>
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                lang === 'id'
                  ? 'bg-white dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7] shadow-2xs'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              Bahasa Indonesia (ID)
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-[#FAF8F7] dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] rounded-xl"
            role="group"
            aria-label={t.themeLabel}
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                theme === 'light'
                  ? 'bg-white dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7] shadow-2xs'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              {t.lightMode}
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                theme === 'dark'
                  ? 'bg-white dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7] shadow-2xs'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              {t.darkMode}
            </button>
          </div>
        </div>
      </section>

      {/* PWA Installation Section */}
      <section className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-4 shadow-xs">
        <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.settings.pwaSection}</h2>
        <PWAInstallButton variant="card" />
      </section>

      {/* Offline Sync Queue */}
      <section className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.settings.syncSection}</h2>
          {syncQueue.length > 0 && (
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={() => syncPendingQueue()}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#B76E79] text-white text-xs font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {t.pwa.syncNow}
            </button>
          )}
        </div>

        {syncQueue.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-[#648B70] dark:text-[#7EA88B]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.settings.syncClean}</span>
          </div>
        ) : (
          <ul className="divide-y divide-[#EEE7E8] dark:divide-[#393236] border border-[#EEE7E8] dark:border-[#393236] rounded-xl overflow-hidden">
            {syncQueue.map((item) => (
              <li key={item.queueId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-[#30282B] dark:text-[#F5EFF1]">
                    {item.collection} · {item.operation} · <span className="font-mono">{item.docId}</span>
                  </div>
                  <div className="text-[#82767A] dark:text-[#B5A8AD] font-mono">
                    {formatDateTimeJakarta(item.createdAtMs)} · {item.status}
                  </div>
                  {item.lastError && <div className="text-[#C76D76] dark:text-[#DF8790] break-words">{item.lastError}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => discardQueueItem(item.queueId)}
                  aria-label={t.pwa.discardFailed}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#C76D76] dark:text-[#DF8790] hover:bg-[#F8EEF0] dark:hover:bg-[#332D30]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Business & Invoice Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-4 shadow-xs"
      >
        <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.settings.businessProfile}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.businessName} *
            </label>
            <input
              type="text"
              required
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.ownerName}
            </label>
            <input
              type="text"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.phone}
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.taxRatePercent}
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.taxRatePercent}
              onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.address}
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.bankName}
            </label>
            <input
              type="text"
              placeholder="BCA / OCBC / Mandiri"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.bankAccountNumber}
            </label>
            <input
              type="text"
              value={form.bankAccountNumber}
              onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.bankAccountName}
            </label>
            <input
              type="text"
              value={form.bankAccountName}
              onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#30282B] dark:text-[#F5EFF1] mb-1">
              {t.settings.invoiceNotes}
            </label>
            <textarea
              rows={2}
              value={form.invoiceNotes}
              onChange={(e) => setForm({ ...form, invoiceNotes: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191719] border border-[#EEE7E8] dark:border-[#393236] text-[#30282B] dark:text-[#F5EFF1] rounded-xl focus:outline-none focus:border-[#B76E79] dark:focus:border-[#D99AA7]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B76E79] text-white text-xs font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] disabled:opacity-50 transition-colors shadow-2xs"
          >
            {saving ? t.common.saving : t.settings.saveProfile}
          </button>
        </div>
      </form>

      {/* Workspace Tools & Account */}
      <section className="bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-xl p-6 space-y-4 shadow-xs">
        <h2 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.settings.dataTools}</h2>
        <p className="text-xs text-[#82767A] dark:text-[#B5A8AD]">{t.settings.sampleDesc}</p>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <button
            type="button"
            onClick={() => loadSampleData()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#211E20] text-[#30282B] dark:text-[#F5EFF1] text-xs font-semibold hover:bg-[#FAF8F7] dark:hover:bg-[#332D30] transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#B76E79] dark:text-[#D99AA7]" />
            {t.common.loadSampleData}
          </button>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[#82767A] dark:text-[#B5A8AD]">{user?.email}</span>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#211E20] text-[#30282B] dark:text-[#F5EFF1] text-xs font-semibold hover:bg-[#F8EEF0] dark:hover:bg-[#332D30] transition-colors"
            >
              <LogOut className="w-4 h-4 text-[#82767A] dark:text-[#B5A8AD]" />
              {t.auth.signOut}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
