import type { Timestamp } from 'firebase/firestore';
import type { OrderStatus, PaymentStatus, ProductType } from '../types';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return 'Rp' + safe.toLocaleString('id-ID');
}

export function formatNumber(n: number): string {
  const safe = Number.isFinite(n) ? Math.round(n) : 0;
  return safe.toLocaleString('id-ID');
}

export function formatDateTimeID(value: Timestamp | Date | string | null | undefined): string {
  if (!value) return '-';
  let d: Date;
  if (typeof value === 'string') {
    d = new Date(value);
  } else if (value instanceof Date) {
    d = value;
  } else if (typeof value.toDate === 'function') {
    d = value.toDate();
  } else {
    return '-';
  }
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatDateShortID(value: Timestamp | Date | string | null | undefined): string {
  if (!value) return '-';
  let d: Date;
  if (typeof value === 'string') d = new Date(value);
  else if (value instanceof Date) d = value;
  else if (typeof value.toDate === 'function') d = value.toDate();
  else return '-';
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function sanitizeWhatsAppNumber(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export function buildWhatsAppLink(phone: string, text?: string): string {
  const clean = sanitizeWhatsAppNumber(phone);
  if (!clean) return '';
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${clean}${query}`;
}

export function isValidSafeUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (url.startsWith('data:image/')) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  username: 'Via Username',
  gamepass: 'Via Gamepass',
  login: 'Via Login',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { label: string; color: string }> = {
  waiting_payment: { label: 'Menunggu Pembayaran', color: 'text-amber-800 bg-amber-100 border-amber-400' },
  proof_submitted: { label: 'Bukti Terkirim', color: 'text-sky-800 bg-sky-100 border-sky-400' },
  under_review: { label: 'Sedang Ditinjau', color: 'text-indigo-800 bg-indigo-100 border-indigo-400' },
  approved: { label: 'Disetujui', color: 'text-emerald-900 bg-emerald-100 border-emerald-500' },
  rejected: { label: 'Ditolak', color: 'text-rose-800 bg-rose-100 border-rose-400' },
  expired: { label: 'Kedaluwarsa', color: 'text-slate-700 bg-slate-200 border-slate-400' },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { label: string; color: string }> = {
  pending_payment: { label: 'Pending Payment', color: 'text-amber-800 bg-amber-100 border-amber-400' },
  waiting_verification: { label: 'Waiting Verification', color: 'text-sky-800 bg-sky-100 border-sky-400' },
  paid: { label: 'Paid', color: 'text-emerald-900 bg-emerald-100 border-emerald-500' },
  processing: { label: 'Processing', color: 'text-teal-900 bg-teal-100 border-teal-500' },
  completed: { label: 'Completed', color: 'text-[#0C331D] bg-[#B8F5CE] border-[#0C331D]' },
  cancelled: { label: 'Cancelled', color: 'text-slate-700 bg-slate-200 border-slate-400' },
  rejected: { label: 'Rejected', color: 'text-rose-800 bg-rose-100 border-rose-400' },
};

export const ORDER_STATUS_LABELS_ID: Record<OrderStatus, string> = {
  pending_payment: 'Menunggu Pembayaran',
  waiting_verification: 'Menunggu Verifikasi',
  paid: 'Dibayar',
  processing: 'Diproses',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  rejected: 'Ditolak',
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export function isProductPubliclyValid(p: {
  isActive?: boolean;
  name?: string;
  price?: number;
  productType?: string;
}): boolean {
  return (
    p.isActive === true &&
    typeof p.name === 'string' &&
    p.name.trim().length >= 2 &&
    typeof p.price === 'number' &&
    Number.isFinite(p.price) &&
    p.price > 0 &&
    (p.productType === 'username' || p.productType === 'gamepass' || p.productType === 'login')
  );
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 900,
  quality = 0.78,
): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Format gambar harus JPG, PNG, atau WebP.'));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('Ukuran gambar maksimal 6MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height, 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung kompresi gambar.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl: out, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getFirebaseErrorMessageID(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Email atau password tidak sesuai.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'Akun dengan email tersebut belum terdaftar.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Email sudah digunakan oleh akun lain.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password minimal 6 karakter.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Format email tidak valid.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication → Sign-in method.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum selesai.';
  }
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak. Pastikan akun sudah terverifikasi dan memiliki izin yang sesuai.';
  }
  return 'Terjadi kesalahan. Silakan coba lagi.';
}
