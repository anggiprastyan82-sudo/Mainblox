import React from 'react';
import { Gamepad2, KeyRound, MessageCircle, QrCode, Search, ShieldCheck, UserRound } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../lib/format';
import type { AppRoute } from '../types';

export function HowToOrderPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { siteSettings } = useStore();
  const waHref = buildWhatsAppLink(
    siteSettings.whatsappNumber || '',
    `Halo ${siteSettings.websiteName || 'MAINBLOX'}, saya ingin tanya cara order Robux.`,
  );

  const steps = [
    {
      num: '01',
      title: 'Pilih Paket Robux',
      desc: 'Buka Beranda atau Katalog lalu pilih produk Robux yang aktif sesuai metode pengiriman pilihan Anda.',
      icon: Search,
    },
    {
      num: '02',
      title: 'Verifikasi Username Roblox',
      desc: 'Masukkan username Roblox tanpa @. Sistem akan memeriksa akun Anda langsung melalui layanan publik Roblox.',
      icon: UserRound,
    },
    {
      num: '03',
      title: 'Isi Nomor WhatsApp & Tinjau Pesanan',
      desc: 'Tidak wajib membuat akun. Anda bisa lanjut sebagai tamu dan menyimpan Order ID serta Kode Akses untuk pelacakan.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: 'Bayar via QRIS & Unggah Bukti',
      desc: 'Transfer sesuai nominal tepat pada halaman pembayaran, lalu unggah bukti bayar agar admin memverifikasi.',
      icon: QrCode,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-10">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0C331D]">Cara Order Robux</h1>
      <p className="mt-2 text-sm sm:text-base text-[#2D503B]">
        Ikuti langkah mudah berikut untuk bertransaksi aman di {siteSettings.websiteName || 'MAINBLOX'}.
      </p>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.num} className="bg-white comic-card-sm rounded-3xl p-5 flex gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] flex items-center justify-center shrink-0 text-[#15B853]">
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-[#15B853]">{s.num}</p>
                <h2 className="font-display text-lg font-bold text-[#0C331D]">{s.title}</h2>
                <p className="mt-1 text-sm text-[#2D503B] leading-relaxed">{s.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="mt-8 bg-white comic-card rounded-3xl p-6">
        <h2 className="font-display text-2xl font-bold text-[#0C331D]">Metode Pengiriman</h2>
        <div className="mt-4 divide-y divide-[#E9FAEF]">
          <div className="py-4 flex gap-3.5">
            <UserRound className="w-6 h-6 text-[#15B853] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-[#0C331D]">Robux via Username</h3>
              <p className="text-sm text-[#2D503B] mt-0.5">
                Cukup masukkan username Roblox tanpa @, konfirmasi avatar serta Display Name akun Anda, lalu selesaikan pembayaran.
              </p>
            </div>
          </div>
          <div className="py-4 flex gap-3.5">
            <Gamepad2 className="w-6 h-6 text-[#15B853] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-[#0C331D]">Robux via Gamepass</h3>
              <p className="text-sm text-[#2D503B] mt-0.5">
                Buat Gamepass di akun Roblox Anda dengan harga sesuai instruksi, lalu tempelkan URL resmi Gamepass (`https://www.roblox.com/game-pass/...`) saat checkout.
              </p>
            </div>
          </div>
          <div className="py-4 flex gap-3.5">
            <KeyRound className="w-6 h-6 text-[#15B853] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-[#0C331D]">Robux via Login (Proses Manual Aman)</h3>
              <p className="text-sm text-[#2D503B] mt-0.5">
                Demi keamanan akun Anda, MAINBLOX <strong>tidak pernah meminta atau menyimpan password Roblox di formulir website</strong>. Setelah pembayaran diverifikasi, admin akan memandu proses secara manual melalui kontak WhatsApp resmi.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate({ page: 'catalog' })}
          className="comic-btn rounded-full bg-[#15B853] px-6 py-3 text-sm font-bold text-white"
        >
          Lihat Katalog
        </button>
        <button
          type="button"
          onClick={() => navigate({ page: 'track' })}
          className="comic-btn rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0C331D]"
        >
          Lacak Pesanan
        </button>
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="comic-btn inline-flex items-center gap-2 rounded-full bg-[#F9DC3B] px-6 py-3 text-sm font-extrabold text-[#0C331D]"
          >
            <MessageCircle className="w-4 h-4" />
            Chat WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
