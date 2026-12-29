import React, { useMemo, useState } from 'react';
import { MessageCircle, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../lib/format';
import type { AppRoute, ProductType } from '../types';
import { EmptyCatalogIllustration } from '../components/MainbloxArtwork';
import { ProductCard } from '../components/ProductCard';

export function CatalogPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { products, categories, siteSettings, loadingProducts } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc' | 'robux-desc'>('default');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (typeFilter !== 'all' && p.productType !== typeFilter) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.description || ''} ${p.categoryName || ''} ${p.robuxAmount}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'robux-desc') return [...list].sort((a, b) => b.robuxAmount - a.robuxAmount);
    return list;
  }, [products, searchQuery, typeFilter, catFilter, sortBy]);

  const waHref = buildWhatsAppLink(
    siteSettings.whatsappNumber || '',
    `Halo ${siteSettings.websiteName || 'MAINBLOX'}, saya ingin menanyakan paket Robux.`,
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0C331D]">Katalog Robux</h1>
          <p className="mt-1 text-sm text-[#4A6B57]">
            Pilih paket Robux aktif dari {siteSettings.websiteName || 'MAINBLOX'}.
          </p>
        </div>
        {products.length > 0 && (
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="comic-btn rounded-xl bg-white px-3 py-2 text-sm font-bold text-[#0C331D]"
            aria-label="Urutkan produk"
          >
            <option value="default">Urutan Rekomendasi</option>
            <option value="price-asc">Harga Terendah</option>
            <option value="price-desc">Harga Tertinggi</option>
            <option value="robux-desc">Robux Terbanyak</option>
          </select>
        )}
      </div>

      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 flex items-center rounded-2xl bg-white border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] px-3.5">
          <Search className="w-4 h-4 text-[#15B853] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama paket atau jumlah Robux..."
            className="w-full py-2.5 px-2.5 text-sm font-semibold bg-transparent focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="comic-btn rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-[#0C331D]"
          aria-label="Filter tipe produk"
        >
          <option value="all">Semua Metode</option>
          <option value="username">Via Username</option>
          <option value="gamepass">Via Gamepass</option>
          <option value="login">Via Login</option>
        </select>

        {categories.length > 0 && (
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="comic-btn rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-[#0C331D]"
            aria-label="Filter kategori"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-6">
        {loadingProducts ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-[26px] border-2 border-[#D7F0DF] bg-white p-4 animate-pulse">
                <div className="aspect-square rounded-[18px] bg-[#E9FAEF]" />
                <div className="mt-3 h-4 w-24 rounded bg-[#E9FAEF]" />
                <div className="mt-2 h-5 w-28 rounded bg-[#D7F0DF]" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-[30px] bg-white comic-card halftone-soft px-6 py-12 text-center flex flex-col items-center">
            <EmptyCatalogIllustration className="w-56 h-44" />
            <h2 className="mt-2 font-display text-3xl font-bold text-[#0C331D]">Produk Segera Hadir!</h2>
            <p className="mt-2 max-w-md text-sm sm:text-base text-[#2D503B]">
              Belum ada produk yang tersedia saat ini. Nantikan koleksi Robux terbaik dari Mainblox!
            </p>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 comic-btn inline-flex items-center gap-2 rounded-full bg-[#15B853] px-6 py-3 text-sm font-bold text-white"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Mainblox
              </a>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[28px] bg-white comic-card p-8 text-center">
            <h2 className="font-display text-xl font-bold text-[#0C331D]">Tidak Ada Hasil</h2>
            <p className="mt-1 text-sm text-[#4A6B57]">Ubah kata kunci atau filter untuk melihat produk lain.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={(prod) => navigate({ page: 'checkout', productId: prod.id })} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
