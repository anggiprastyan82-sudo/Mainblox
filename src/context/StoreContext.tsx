import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isProductPubliclyValid } from '../lib/format';
import type { Category, Product, SiteBanner, SiteSettings } from '../types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  websiteName: 'MAINBLOX',
  tagline: 'Tempat topup robux terpercaya emang agak mahal tapi gak scam pastinya!!',
  heroHeadline: 'Yuk, isi Robux!',
  heroDescription: 'Tempat Topup Robux Terpercaya',
  heroPill: 'Petualangan Roblox dimulai di sini!',
  logoUrl: '',
  faviconUrl: '',
  heroIllustrationUrl: '',
  primaryColor: '#15B853',
  accentColor: '#F9DC3B',
  footerText: 'Powered by mainku.vcpanel.id',
  whatsappNumber: '',
  socialLinks: {},
  termsText:
    'Semua transaksi di MAINBLOX menggunakan verifikasi manual QRIS. Pastikan username Roblox atau URL Gamepass yang dimasukkan sudah benar sebelum membayar. Pesanan yang sudah diproses tidak dapat dibatalkan.',
  privacyText:
    'MAINBLOX hanya menyimpan data yang diperlukan untuk memproses pesanan Anda (seperti username Roblox, ID akun Roblox, dan nomor WhatsApp untuk konfirmasi). Kami tidak pernah meminta atau menyimpan password akun Roblox Anda pada formulir website.',
};

export interface PaymentSettings {
  qrisEnabled: boolean;
  qrisImageUrl: string;
  paymentInstructions: string;
  paymentValidityMinutes: number;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  qrisEnabled: false,
  qrisImageUrl: '',
  paymentInstructions:
    'Scan kode QRIS di atas menggunakan aplikasi e-wallet atau mobile banking Anda. Pastikan nominal transfer sama persis dengan total tagihan, lalu unggah bukti pembayaran agar admin dapat memverifikasi pesanan.',
  paymentValidityMinutes: 60,
};

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  banners: SiteBanner[];
  siteSettings: SiteSettings;
  paymentSettings: PaymentSettings;
  loadingProducts: boolean;
  loadingSettings: boolean;
  productsError: string | null;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<SiteBanner[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  // Real-time public active products listener (EMPTY on fresh install!)
  useEffect(() => {
    const q = query(collection(db, 'products'), where('isActive', '==', true), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Product[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Omit<Product, 'id'>;
          if (isProductPubliclyValid(data)) {
            list.push({ id: docSnap.id, ...data });
          }
        });
        list.sort((a, b) => {
          if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setProducts(list);
        setProductsError(null);
        setLoadingProducts(false);
      },
      (err) => {
        console.error('Gagal memuat produk:', err.message);
        setProducts([]);
        setProductsError('Gagal memuat katalog produk saat ini.');
        setLoadingProducts(false);
      },
    );
    return unsub;
  }, []);

  // Real-time active categories
  useEffect(() => {
    const q = query(collection(db, 'categories'), where('isActive', '==', true), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Category[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
        list.sort((a, b) => a.displayOrder - b.displayOrder);
        setCategories(list);
      },
      () => setCategories([]),
    );
    return unsub;
  }, []);

  // Real-time active homepage banners
  useEffect(() => {
    const q = query(collection(db, 'site_content'), where('isActive', '==', true), limit(10));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SiteBanner[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<SiteBanner, 'id'>) }));
        list.sort((a, b) => a.displayOrder - b.displayOrder);
        setBanners(list);
      },
      () => setBanners([]),
    );
    return unsub;
  }, []);

  // Real-time site branding settings
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<SiteSettings>;
          setSiteSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...data,
            socialLinks: {
              ...DEFAULT_SITE_SETTINGS.socialLinks,
              ...(data.socialLinks || {}),
            },
          });
        } else {
          setSiteSettings(DEFAULT_SITE_SETTINGS);
        }
        setLoadingSettings(false);
      },
      () => {
        setSiteSettings(DEFAULT_SITE_SETTINGS);
        setLoadingSettings(false);
      },
    );
    return unsub;
  }, []);

  // Real-time payment settings (QRIS config)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'payment'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PaymentSettings>;
          setPaymentSettings({
            ...DEFAULT_PAYMENT_SETTINGS,
            ...data,
          });
        } else {
          setPaymentSettings(DEFAULT_PAYMENT_SETTINGS);
        }
      },
      () => setPaymentSettings(DEFAULT_PAYMENT_SETTINGS),
    );
    return unsub;
  }, []);

  // Sync dynamic page title and favicon when admin customizes settings
  useEffect(() => {
    document.title = `${siteSettings.websiteName || 'MAINBLOX'} — Tempat Topup Robux Terpercaya`;
    if (siteSettings.faviconUrl && siteSettings.faviconUrl.startsWith('http')) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteSettings.faviconUrl;
    }
  }, [siteSettings.websiteName, siteSettings.faviconUrl]);

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        banners,
        siteSettings,
        paymentSettings,
        loadingProducts,
        loadingSettings,
        productsError,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore harus dipakai di dalam StoreProvider');
  return ctx;
}
