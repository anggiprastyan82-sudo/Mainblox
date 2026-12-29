import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types';

export function LegalPage({
  type,
  navigate,
}: {
  type: 'terms' | 'privacy';
  navigate: (next: AppRoute) => void;
}) {
  const { siteSettings } = useStore();
  const isTerms = type === 'terms';
  const title = isTerms ? 'Syarat & Ketentuan' : 'Kebijakan Privasi';
  const body = isTerms ? siteSettings.termsText : siteSettings.privacyText;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      <button
        type="button"
        onClick={() => navigate({ page: 'home' })}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#15B853] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Beranda
      </button>
      <div className="mt-4 bg-white comic-card rounded-3xl p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold text-[#0C331D]">{title}</h1>
        <p className="mt-1 text-xs font-semibold text-[#4A6B57]">{siteSettings.websiteName || 'MAINBLOX'}</p>
        <div className="mt-5 text-sm sm:text-base text-[#2D503B] leading-relaxed whitespace-pre-line">
          {body}
        </div>
      </div>
    </div>
  );
}
