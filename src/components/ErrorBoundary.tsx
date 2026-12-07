import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) friendlyMsg = parsed.error;
      } catch {
        // raw message
      }

      return (
        <div className="min-h-screen bg-[#FAF8F7] dark:bg-[#191719] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#292427] border border-[#EEE7E8] dark:border-[#393236] rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-[#C76D76] dark:text-[#DF8790]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold text-[#30282B] dark:text-[#F5EFF1]">anythingbymich</h2>
            </div>
            <p className="text-sm text-[#82767A] dark:text-[#B5A8AD] leading-relaxed break-words">{friendlyMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#B76E79] text-white text-sm font-semibold hover:bg-[#A35E69] dark:bg-[#D99AA7] dark:text-[#191719] dark:hover:bg-[#C88896] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
