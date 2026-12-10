import React, { useState } from 'react';
import { ArrowRight, Check, Lock, Moon, ShieldAlert, Sun, WifiOff } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const AuthScreen: React.FC = () => {
  const { lang, setLang, theme, toggleTheme, t, signIn, isOnline, authDeniedEmail } = useWorkspace();
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    setSubmitting(true);
    try {
      await signIn();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F7] dark:bg-[#191719] text-[#30282B] dark:text-[#F5EFF1] flex flex-col pt-safe pb-safe transition-colors">
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8 border-b border-[#EEE7E8]/70 dark:border-[#393236]/70">
        <span className="text-xl font-bold tracking-tight text-[#30282B] dark:text-[#F5EFF1] whitespace-nowrap shrink-0">
          anythingbymich
        </span>
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.themeLabel}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1] hover:bg-[#FAF8F7] dark:hover:bg-[#332D30] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <div
            className="inline-flex items-center p-0.5 bg-white dark:bg-[#211E20] rounded-lg border border-[#EEE7E8] dark:border-[#393236]"
            role="group"
            aria-label={t.switchLangLabel}
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[30px] px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en'
                  ? 'bg-[#F8EEF0] dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7]'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`min-h-[30px] px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'id'
                  ? 'bg-[#F8EEF0] dark:bg-[#292427] text-[#B76E79] dark:text-[#D99AA7]'
                  : 'text-[#82767A] dark:text-[#B5A8AD] hover:text-[#30282B] dark:hover:text-[#F5EFF1]'
              }`}
            >
              ID
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7]">
                {t.appTagline}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#30282B] dark:text-[#F5EFF1] text-balance leading-tight">
                {t.auth.signInTitle}
              </h1>
              <p className="text-base text-[#82767A] dark:text-[#B5A8AD] leading-relaxed max-w-xl">
                {t.auth.signInSubtitle}
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-[#30282B] dark:text-[#F5EFF1]">
              {t.auth.featureList.map((line, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#648B70] dark:text-[#7EA88B] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {authDeniedEmail && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-xl border border-[#C76D76]/40 dark:border-[#DF8790]/40 bg-[#F8EEF0] dark:bg-[#292427] text-[#30282B] dark:text-[#F5EFF1] shadow-2xs"
              >
                <ShieldAlert className="w-5 h-5 text-[#C76D76] dark:text-[#DF8790] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="font-semibold text-[#C76D76] dark:text-[#DF8790]">
                    {t.auth.accessDeniedTitle}
                  </p>
                  <p className="text-[#30282B] dark:text-[#F5EFF1]">
                    {t.auth.accessDeniedMessage.replace('{email}', authDeniedEmail)}
                  </p>
                </div>
              </div>
            )}

            {!isOnline && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#C49355] dark:text-[#D8AC72] text-xs leading-relaxed shadow-2xs">
                <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.auth.offlineAuthNotice}</span>
              </div>
            )}

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                disabled={submitting || !isOnline}
                onClick={handleSignIn}
                className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-[#B76E79] text-white text-sm font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] disabled:opacity-50 transition-colors shadow-xs"
              >
                <span>{submitting ? t.auth.signingIn : t.auth.continueWithGoogle}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 text-xs text-[#82767A] dark:text-[#B5A8AD]">
                <Lock className="w-3.5 h-3.5 text-[#B76E79] dark:text-[#D99AA7] shrink-0" />
                <span>{t.auth.restrictedBadge}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-64 sm:h-80 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#292427] shadow-xs">
              <img
                src="/src/assets/images/studio_bakery_hero_1796649165860.jpg"
                alt="anythingbymich artisan culinary studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
