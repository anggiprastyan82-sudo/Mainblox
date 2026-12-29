import React from 'react';
import { RefreshCw } from 'lucide-react';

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
    return { hasError: true, errorMessage: error?.message || 'Terjadi kesalahan aplikasi.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6FBF7] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white comic-card rounded-3xl p-6 text-center">
            <h2 className="text-2xl font-bold text-[#0C331D]">Ups, Ada Kendala!</h2>
            <p className="mt-2 text-sm text-[#2D503B]">
              Halaman mengalami gangguan sementara. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 comic-btn inline-flex items-center gap-2 rounded-xl bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#109E46]"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
