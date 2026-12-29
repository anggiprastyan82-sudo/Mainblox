import React, { useMemo, useRef, useState } from 'react';
import {
  Flame,
  Gamepad2,
  KeyRound,
  LayoutGrid,
  MessageCircle,
  Search,
  UserRound,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, isValidSafeUrl } from '../lib/format';
import type { AppRoute, ProductType } from '../types';
import { EmptyCatalogIllustration, MascotHeroIllustration } from '../components/MainbloxArtwork';
import { ProductCard } from '../components/ProductCard';

interface HomePageProps {
  navigate: (next: AppRoute) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

type FilterKey = 'all' | 'featured' | ProductType | `cat:${string}`;

export function HomePage({ navigate, searchInputRef }: HomePageProps) {
  const { products, categories, banners, siteSettings, loadingProducts, productsError } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const localSearchRef = useRef<HTMLInputElement | null>(null);
  const inputRef = searchInputRef || localSearchRef;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeFilter === 'featured' && !p.isFeatured) return false;
      if (
        (activeFilter === 'username' || activeFilter === 'gamepass' || activeFilter === 'login') &&
        p.productType !== activeFilter
      ) {
        return false;
      }
      if (activeFilter.startsWith('cat:') && p.categoryId !== activeFilter.slice(4)) return false;
      if (q) {
        const hay = `${p.name} ${p.description || ''} ${p.categoryName || ''} ${p.robuxAmount}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [products, searchQuery, activeFilter]);

  const waHref = buildWhatsAppLink(
    siteSettings.whatsappNumber || '',
    `Halo ${siteSettings.websiteName || 'MAINBLOX'}, saya ingin menanyakan ketersediaan produk Robux.`,
  );

  const filterButtons: Array<{ key: FilterKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'featured', label: 'Terlaris', icon: Flame },
    { key: 'all', label: 'Semua', icon: LayoutGrid },
    { key: 'username', label: 'Username', icon: UserRound },
    { key: 'gamepass', label: 'Gamepass', icon: Gamepad2 },
    { key: 'login', label: 'Login', icon: KeyRound },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-8">
      {/* Tagline Yellow Comic Sticker */}
      <div className="mb-3 sm:mb-4 flex justify-start">
        <div className="inline-block -rotate-1 rounded-full bg-[#F9DC3B] border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] px-4 py-1.5 text-xs sm:text-sm font-extrabold text-[#0C331D] leading-snug">
          {siteSettings.tagline || 'Tempat topup robux terpercaya emang agak mahal tapi gak scam pastinya!!'}
        </div>
      </div>

      {/* Main Hero Banner */}
      <section className="relative overflow-hidden rounded-[28px] sm:rounded-[34px] comic-card halftone-green px-5 py-6 sm:px-10 sm:py-8">
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1.25fr_0.75fr] items-center gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold text-white leading-[1.06] tracking-tight comic-text-stroke-lg">
              {siteSettings.heroHeadline || 'Yuk, isi Robux!'}
            </h1>
            <div className="mt-3 sm:mt-4 inline-block rounded-full bg-[#F9DC3B] border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] px-4 py-1.5 text-xs sm:text-sm font-extrabold text-[#0C331D]">
              {siteSettings.heroPill || 'Petualangan Roblox dimulai di sini!'}
            </div>
            <p className="mt-3 text-sm sm:text-base font-bold text-white drop-shadow-[0_1px_0_#0C331D]">
              {siteSettings.heroDescription || 'Tempat Topup Robux Terpercaya'}
            </p>
          </div>

          <div className="flex justify-center md:justify-end">
            <MascotHeroIllustration
              className="w-40 h-40 sm:w-48 sm:h-48 lg:w-56 lg:h-56 animate-float-slow"
              customUrl={siteSettings.heroIllustrationUrl}
            />
          </div>
        </div>
      </section>

      {/* Optional Dynamic Banners configured by Admin */}
      {banners.length > 0 && (
        <section className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {banners.map((banner) => {
            const safeLink = banner.linkUrl && isValidSafeUrl(banner.linkUrl) ? banner.linkUrl : '';
            const content = (
              <div className="relative rounded-2xl comic-card-sm bg-white overflow-hidden">
                {banner.imageUrl && isValidSafeUrl(banner.imageUrl) && (
                  <img
                    src={banner.imageUrl}
                    alt={banner.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                )}
                <div className="p-4">
                  <h3 className="font-display text-base font-bold text-[#0C331D]">{banner.title}</h3>
                  {banner.subtitle && (
                    <p className="mt-1 text-xs text-[#2D503B]">{banner.subtitle}</p>
                  )}
                </div>
              </div>
            );
            return safeLink ? (
              <a key={banner.id} href={safeLink} target="_blank" rel="noopener noreferrer" className="block">
                {content}
              </a>
            ) : (
              <div key={banner.id}>{content}</div>
            );
          })}
        </section>
      )}

      {/* Search Bar */}
      <div className="mt-5 sm:mt-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
          className="relative flex items-center rounded-full bg-white border-[3px] border-[#0C331D] shadow-[0_4px_0_#0C331D] p-1.5 pl-4"
        >
          <Search className="w-5 h-5 text-[#15B853] shrink-0" strokeWidth={2.5} />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari paket Robux..."
            aria-label="Cari paket Robux"
            className="flex-1 bg-transparent px-3 py-2 text-sm sm:text-base font-semibold text-[#0C331D] placeholder:text-[#789685] focus:outline-none min-w-0"
          />
          <button
            type="submit"
            aria-label="Cari"
            className="comic-btn w-11 h-11 rounded-full bg-[#15B853] hover:bg-[#109E46] flex items-center justify-center text-white shrink-0 cursor-pointer"
          >
            <Search className="w-5 h-5" strokeWidth={2.6} />
          </button>
        </form>
      </div>

      {/* Filter Bar */}
      <div className="mt-4 flex items-center gap-2.5 overflow-x-auto scrollbar-hide pb-2">
        {filterButtons.map((btn) => {
          const Icon = btn.icon;
          const isActive = activeFilter === btn.key;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => setActiveFilter(btn.key)}
              className={`comic-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#0C331D] text-white'
                  : 'bg-white text-[#0C331D] hover:bg-[#E9FAEF]'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#F9DC3B]' : 'text-[#15B853]'}`} />
              {btn.label}
            </button>
          );
        })}

        {categories.map((cat) => {
          const key: FilterKey = `cat:${cat.id}`;
          const isActive = activeFilter === key;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveFilter(key)}
              className={`comic-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#0C331D] text-white'
                  : 'bg-white text-[#0C331D] hover:bg-[#E9FAEF]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Catalog Section (Strictly Empty State until Admin publishes products!) */}
      <section className="mt-4 sm:mt-6" aria-live="polite">
        {loadingProducts ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-[26px] border-[2.5px] border-[#D7F0DF] bg-white p-3.5 animate-pulse">
                <div className="aspect-square rounded-[18px] bg-[#E9FAEF]" />
                <div className="mt-3 h-3 w-20 rounded bg-[#E9FAEF]" />
                <div className="mt-2 h-5 w-28 rounded bg-[#D7F0DF]" />
                <div className="mt-4 flex items-center justify-between">
                  <div className="h-5 w-20 rounded bg-[#E9FAEF]" />
                  <div className="h-9 w-9 rounded-full bg-[#D7F0DF]" />
                </div>
              </div>
            ))}
          </div>
        ) : productsError ? (
          <div className="rounded-[28px] bg-white comic-card p-8 text-center">
            <h2 className="font-display text-2xl font-bold text-[#0C331D]">Gagal Memuat Produk</h2>
            <p className="mt-2 text-sm text-[#4A6B57]">{productsError}</p>
          </div>
        ) : products.length === 0 ? (
          /* CRITICAL REQUIREMENT: Empty state when zero active products exist in Firestore */
          <div className="rounded-[30px] bg-white comic-card halftone-soft px-6 py-10 sm:py-14 text-center flex flex-col items-center">
            <EmptyCatalogIllustration className="w-56 h-44 sm:w-64 sm:h-48" />
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#0C331D]">
              Produk Segera Hadir!
            </h2>
            <p className="mt-2.5 max-w-md text-sm sm:text-base font-medium text-[#2D503B] leading-relaxed">
              Belum ada produk yang tersedia saat ini. Nantikan koleksi Robux terbaik dari Mainblox!
            </p>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 comic-btn inline-flex items-center gap-2 rounded-full bg-[#15B853] hover:bg-[#109E46] px-6 py-3 text-sm font-bold text-white"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Mainblox
              </a>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-[28px] bg-white comic-card p-8 text-center">
            <h2 className="font-display text-2xl font-bold text-[#0C331D]">Produk Tidak Ditemukan</h2>
            <p className="mt-2 text-sm text-[#4A6B57]">
              Tidak ada produk yang cocok dengan pencarian atau filter Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="mt-4 comic-btn rounded-full bg-[#0C331D] px-5 py-2.5 text-sm font-bold text-white"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={(p) => navigate({ page: 'checkout', productId: p.id })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
