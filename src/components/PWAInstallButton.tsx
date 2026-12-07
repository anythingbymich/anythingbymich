import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';

interface Props {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<Props> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useWorkspace();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#648B70] dark:text-[#7EA88B]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t.pwa.installedBadge}</span>
        </div>
      );
    }
    return null;
  }

  if (variant === 'card') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-[#EEE7E8] dark:border-[#393236] bg-[#FAF8F7] dark:bg-[#211E20] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              <Smartphone className="w-4 h-4 text-[#B76E79] dark:text-[#D99AA7]" />
              <span>Android / Chrome</span>
            </div>
            <p className="text-xs text-[#82767A] dark:text-[#B5A8AD] leading-relaxed">{t.pwa.androidInstallDesc}</p>
            {isInstallable ? (
              <button
                type="button"
                onClick={() => install()}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B76E79] text-white text-xs font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {t.pwa.installApp}
              </button>
            ) : (
              <p className="text-xs text-[#82767A] dark:text-[#B5A8AD]">
                Chrome menu (⋮) → Install app / Add to Home screen
              </p>
            )}
          </div>

          <div className="p-4 rounded-xl border border-[#EEE7E8] dark:border-[#393236] bg-[#FAF8F7] dark:bg-[#211E20] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#30282B] dark:text-[#F5EFF1]">
              <Share className="w-4 h-4 text-[#B76E79] dark:text-[#D99AA7]" />
              <span>iOS (iPhone / iPad Safari)</span>
            </div>
            <p className="text-xs text-[#82767A] dark:text-[#B5A8AD] leading-relaxed">{t.pwa.iosInstallDesc}</p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#30282B] dark:text-[#F5EFF1] text-xs font-semibold hover:bg-[#F8EEF0] dark:hover:bg-[#332D30] transition-colors whitespace-nowrap"
            >
              <Share className="w-4 h-4 text-[#B76E79] dark:text-[#D99AA7]" />
              {t.pwa.installOnIOS}
            </button>
          </div>
        </div>

        {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => install()}
        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B76E79] text-white text-xs font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{t.pwa.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EEE7E8] dark:border-[#393236] bg-white dark:bg-[#292427] text-[#30282B] dark:text-[#F5EFF1] text-xs font-semibold hover:bg-[#FAF8F7] dark:hover:bg-[#332D30] transition-colors whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5 text-[#B76E79] dark:text-[#D99AA7]" />
          <span>{t.pwa.installOnIOS}</span>
        </button>
        {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return null;
};

const IOSInstallModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useWorkspace();
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#30282B]/40 dark:bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-[#30282B] dark:text-[#F5EFF1]">{t.pwa.iosInstallTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#82767A] dark:text-[#B5A8AD] hover:bg-[#FAF8F7] dark:hover:bg-[#211E20]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-[#30282B] dark:text-[#F5EFF1]">
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7] pt-0.5">01.</span>
            <span>{t.pwa.iosStep1}</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7] pt-0.5">02.</span>
            <span>{t.pwa.iosStep2}</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#B76E79] dark:text-[#D99AA7] pt-0.5">03.</span>
            <span>{t.pwa.iosStep3}</span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#B76E79] text-white text-sm font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors"
        >
          {t.common.close}
        </button>
      </div>
    </div>
  );
};
