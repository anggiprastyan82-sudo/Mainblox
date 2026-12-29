import React, { useState } from 'react';
import {
  HelpCircle,
  Home,
  LayoutGrid,
  Menu,
  Package,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, isValidSafeUrl } from '../lib/format';
import type { AppRoute } from '../types';
import { MainbloxLogo } from './MainbloxArtwork';
import { LiveChatWidget } from './LiveChatWidget';

interface LayoutProps {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  onQuickSearch?: () => void;
  children: React.ReactNode;
}

export function Layout({ route, navigate, onQuickSearch, children }: LayoutProps) {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { siteSettings } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const go = (next: AppRoute) => {
    setDrawerOpen(false);
    navigate(next);
  };

  const brandName = siteSettings.websiteName || 'MAINBLOX';
  const waHref = buildWhatsAppLink(
    siteSettings.whatsappNumber || '',
    `Halo ${brandName}, saya butuh bantuan terkait top-up Robux.`,
  );

  const isNavActive = (page: AppRoute['page']) => route.page === page;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FBF7] text-[#0C331D]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b-[3px] border-[#0C331D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => go({ page: 'home' })}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15B853] rounded-xl"
          >
            <MainbloxLogo className="w-10 h-10 sm:w-11 sm:h-11 shrink-0" customUrl={siteSettings.logoUrl} />
            <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#15B853] leading-none whitespace-nowrap">
              {brandName}
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-bold text-[#0C331D]">
            <button
              type="button"
              onClick={() => go({ page: 'home' })}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isNavActive('home') ? 'text-[#15B853]' : 'hover:text-[#15B853]'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => go({ page: 'catalog' })}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isNavActive('catalog') ? 'text-[#15B853]' : 'hover:text-[#15B853]'
              }`}
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => go({ page: 'how-to-order' })}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isNavActive('how-to-order') ? 'text-[#15B853]' : 'hover:text-[#15B853]'
              }`}
            >
              Cara Order
            </button>
            <button
              type="button"
              onClick={() => go({ page: 'track' })}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isNavActive('track') ? 'text-[#15B853]' : 'hover:text-[#15B853]'
              }`}
            >
              Lacak Pesanan
            </button>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onQuickSearch) onQuickSearch();
                else go({ page: 'catalog' });
              }}
              aria-label="Cari produk"
              className="comic-btn w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#0C331D] hover:bg-[#E9FAEF] cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={2.5} />
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => go({ page: 'admin', tab: 'overview' })}
                className="hidden sm:inline-flex comic-btn items-center gap-1.5 rounded-full bg-[#F9DC3B] px-3.5 h-10 text-xs font-extrabold text-[#0C331D] hover:bg-[#F5CE20] whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {isSuperAdmin ? 'Super Admin' : 'Admin'}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => go({ page: 'account' })}
                className="hidden sm:inline-flex comic-btn items-center gap-1.5 rounded-full bg-[#0C331D] px-4 h-10 text-xs font-bold text-white hover:bg-[#144D2D] whitespace-nowrap cursor-pointer"
              >
                <User className="w-4 h-4" />
                Akun
              </button>
            ) : (
              <button
                type="button"
                onClick={() => go({ page: 'login' })}
                className="hidden sm:inline-flex comic-btn items-center gap-1.5 rounded-full bg-[#15B853] px-4 h-10 text-xs font-bold text-white hover:bg-[#109E46] whitespace-nowrap cursor-pointer"
              >
                Masuk
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="lg:hidden comic-btn w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#0C331D] hover:bg-[#E9FAEF] cursor-pointer"
            >
              <Menu className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="absolute inset-0 bg-[#0C331D]/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-l-[3px] border-[#0C331D] flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b-2 border-[#E9FAEF]">
              <div className="flex items-center gap-2">
                <MainbloxLogo className="w-9 h-9" customUrl={siteSettings.logoUrl} />
                <span className="font-display text-xl font-bold text-[#15B853]">{brandName}</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="w-9 h-9 rounded-full border-2 border-[#0C331D] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {[
                { label: 'Beranda', target: { page: 'home' } as AppRoute, icon: Home },
                { label: 'Katalog Produk', target: { page: 'catalog' } as AppRoute, icon: LayoutGrid },
                { label: 'Cara Order', target: { page: 'how-to-order' } as AppRoute, icon: HelpCircle },
                { label: 'Lacak Pesanan', target: { page: 'track' } as AppRoute, icon: Package },
              ].map((item) => {
                const Icon = item.icon;
                const active = route.page === item.target.page;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => go(item.target)}
                    className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition-colors text-left ${
                      active
                        ? 'bg-[#0C331D] text-white'
                        : 'text-[#0C331D] hover:bg-[#E9FAEF]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </button>
                );
              })}

              <div className="my-2 border-t-2 border-[#E9FAEF]" />

              {user ? (
                <button
                  type="button"
                  onClick={() => go({ page: 'account' })}
                  className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-[#0C331D] hover:bg-[#E9FAEF] text-left"
                >
                  <User className="w-5 h-5" />
                  Akun Saya
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => go({ page: 'login' })}
                    className="comic-btn rounded-2xl bg-[#15B853] px-4 py-3 text-sm font-bold text-white text-center"
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => go({ page: 'register' })}
                    className="comic-btn rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#0C331D] text-center"
                  >
                    Daftar Akun
                  </button>
                </>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => go({ page: 'admin', tab: 'overview' })}
                  className="mt-2 comic-btn flex items-center justify-center gap-2 rounded-2xl bg-[#F9DC3B] px-4 py-3 text-sm font-extrabold text-[#0C331D]"
                >
                  <ShieldCheck className="w-5 h-5" />
                  Panel {isSuperAdmin ? 'Super Admin' : 'Admin'}
                </button>
              )}

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 text-center rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] px-4 py-2.5 text-sm font-bold text-[#0C331D]"
                >
                  Hubungi via WhatsApp
                </a>
              )}
            </div>

            <div className="mt-auto pt-4 border-t-2 border-[#E9FAEF] text-xs text-[#4A6B57] flex flex-col gap-2">
              <div className="flex gap-4">
                <button type="button" onClick={() => go({ page: 'terms' })} className="hover:underline">
                  Syarat &amp; Ketentuan
                </button>
                <button type="button" onClick={() => go({ page: 'privacy' })} className="hover:underline">
                  Privasi
                </button>
              </div>
              <p className="font-semibold text-[#0C331D]">
                {siteSettings.footerText || 'Powered by mainku.vcpanel.id'}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-24 lg:pb-12">{children}</main>

      {/* Footer */}
      <footer className="hidden lg:block bg-white border-t-[3px] border-[#0C331D]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <MainbloxLogo className="w-9 h-9" customUrl={siteSettings.logoUrl} />
            <div>
              <p className="font-display font-bold text-lg text-[#15B853] leading-none">{brandName}</p>
              <p className="text-xs text-[#4A6B57] mt-1 font-medium">
                {siteSettings.footerText || 'Powered by mainku.vcpanel.id'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-bold text-[#2D503B]">
            <button type="button" onClick={() => go({ page: 'catalog' })} className="hover:text-[#15B853]">
              Katalog
            </button>
            <button type="button" onClick={() => go({ page: 'how-to-order' })} className="hover:text-[#15B853]">
              Cara Order
            </button>
            <button type="button" onClick={() => go({ page: 'track' })} className="hover:text-[#15B853]">
              Lacak Pesanan
            </button>
            <button type="button" onClick={() => go({ page: 'terms' })} className="hover:text-[#15B853]">
              Syarat &amp; Ketentuan
            </button>
            <button type="button" onClick={() => go({ page: 'privacy' })} className="hover:text-[#15B853]">
              Kebijakan Privasi
            </button>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#15B853] hover:underline"
              >
                WhatsApp
              </a>
            )}
            {Object.entries(siteSettings.socialLinks || {}).map(([key, url]) =>
              url && isValidSafeUrl(url) ? (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="capitalize hover:text-[#15B853]"
                >
                  {key}
                </a>
              ) : null,
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Footer Line above bottom nav */}
      <div className="lg:hidden pb-20 pt-2 text-center text-xs font-semibold text-[#4A6B57]">
        {siteSettings.footerText || 'Powered by mainku.vcpanel.id'}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t-[2.5px] border-[#0C331D] h-[66px] px-2 flex items-center justify-around"
      >
        {[
          { label: 'Beranda', page: 'home' as const, icon: Home },
          { label: 'Produk', page: 'catalog' as const, icon: LayoutGrid },
          { label: 'Pesanan', page: 'track' as const, icon: Package },
          {
            label: 'Akun',
            page: (user ? 'account' : 'login') as 'account' | 'login',
            icon: User,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active =
            route.page === item.page ||
            (item.page === 'login' && route.page === 'register') ||
            (item.page === 'track' && route.page === 'payment');
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => go({ page: item.page })}
              className="flex flex-col items-center justify-center gap-0.5 min-w-[64px] h-12"
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#E9FAEF] border-2 border-[#0C331D] text-[#15B853]'
                    : 'text-[#6A8273]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.6 : 2} />
              </span>
              <span
                className={`text-[11px] leading-none font-bold ${
                  active ? 'text-[#15B853]' : 'text-[#6A8273]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Floating Customer Service Live Chat */}
      <LiveChatWidget />
    </div>
  );
}
