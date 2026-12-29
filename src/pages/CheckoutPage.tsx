import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Gamepad2,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import {
  formatNumber,
  formatRupiah,
  getFirebaseErrorMessageID,
  isProductPubliclyValid,
  isValidSafeUrl,
  PRODUCT_TYPE_LABELS,
  sanitizeWhatsAppNumber,
} from '../lib/format';
import type { AppRoute, Product, RobloxAccount } from '../types';
import { RobuxHexIcon } from '../components/MainbloxArtwork';

interface CheckoutPageProps {
  productId: string;
  navigate: (next: AppRoute) => void;
}

export function CheckoutPage({ productId, navigate }: CheckoutPageProps) {
  const { user, profile } = useAuth();
  const { products, paymentSettings } = useStore();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(
    () => products.find((p) => p.id === productId) || null,
  );
  const [loadingProduct, setLoadingProduct] = useState(!product);

  // Guest / Auth mode notice
  const [guestModeChosen, setGuestModeChosen] = useState(Boolean(user));

  // Form states
  const [robloxInput, setRobloxInput] = useState(profile?.robloxUsername || '');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [verifiedAccount, setVerifiedAccount] = useState<RobloxAccount | null>(null);
  const [accountConfirmed, setAccountConfirmed] = useState(false);

  const [gamepassUrl, setGamepassUrl] = useState('');
  const [gamepassValidMsg, setGamepassValidMsg] = useState<string | null>(null);
  const [gamepassError, setGamepassError] = useState<string | null>(null);
  const [validatingGamepass, setValidatingGamepass] = useState(false);

  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp || '');
  const [loginAgreed, setLoginAgreed] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);

  const [step, setStep] = useState<'details' | 'review'>('details');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (user) {
      setGuestModeChosen(true);
      if (profile?.whatsapp && !whatsapp) setWhatsapp(profile.whatsapp);
      if (profile?.robloxUsername && !robloxInput) setRobloxInput(profile.robloxUsername);
    }
  }, [user, profile]);

  useEffect(() => {
    const found = products.find((p) => p.id === productId);
    if (found) {
      setProduct(found);
      setLoadingProduct(false);
      return;
    }
    let cancelled = false;
    setLoadingProduct(true);
    getDoc(doc(db, 'products', productId))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as Omit<Product, 'id'>;
          if (isProductPubliclyValid(data)) {
            setProduct({ id: snap.id, ...data });
          } else {
            setProduct(null);
          }
        } else {
          setProduct(null);
        }
        setLoadingProduct(false);
      })
      .catch(() => {
        if (!cancelled) {
          setProduct(null);
          setLoadingProduct(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [productId, products]);

  const handleLookupRoblox = async () => {
    const clean = robloxInput.replace(/^@+/, '').trim();
    setVerifiedAccount(null);
    setAccountConfirmed(false);
    setLookupError(null);
    if (!clean) {
      setLookupError('Masukkan username Roblox terlebih dahulu.');
      return;
    }
    setLookupLoading(true);
    try {
      const resp = await fetch('/api/roblox/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean }),
      });
      const json = (await resp.json()) as Partial<RobloxAccount> & { error?: string };
      if (!resp.ok || !json.verified || !json.userId || !json.username) {
        setLookupError(json.error || 'Gagal memverifikasi username Roblox.');
        return;
      }
      setVerifiedAccount({
        verified: true,
        userId: json.userId,
        username: json.username,
        displayName: json.displayName || json.username,
        hasVerifiedBadge: Boolean(json.hasVerifiedBadge),
        avatarUrl: json.avatarUrl || '',
      });
      showToast(`Akun Roblox ${json.username} ditemukan!`, 'success');
    } catch {
      setLookupError('Koneksi gagal saat menghubungi server verifikasi Roblox.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleValidateGamepass = async () => {
    setGamepassError(null);
    setGamepassValidMsg(null);
    const trimmed = gamepassUrl.trim();
    if (!trimmed) {
      setGamepassError('Masukkan link Gamepass Roblox.');
      return;
    }
    setValidatingGamepass(true);
    try {
      const resp = await fetch('/api/validate-gamepass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const json = (await resp.json()) as { valid?: boolean; gamepassId?: string; normalizedUrl?: string; error?: string };
      if (!resp.ok || !json.valid) {
        setGamepassError(json.error || 'URL Gamepass tidak valid.');
        return;
      }
      setGamepassUrl(json.normalizedUrl || trimmed);
      setGamepassValidMsg(`URL Gamepass valid (ID: ${json.gamepassId}).`);
    } catch {
      setGamepassError('Gagal memvalidasi URL Gamepass.');
    } finally {
      setValidatingGamepass(false);
    }
  };

  const handleGoToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;

    if (!verifiedAccount || !accountConfirmed) {
      showToast('Verifikasi dan konfirmasi akun Roblox Anda terlebih dahulu.', 'warning');
      return;
    }
    if (product.productType === 'gamepass') {
      if (!gamepassUrl.trim() || !/^https:\/\/(www\.|web\.)?roblox\.com\/game-pass\/\d+/i.test(gamepassUrl.trim())) {
        showToast('Masukkan link Gamepass Roblox yang valid.', 'warning');
        return;
      }
    }
    if (product.productType === 'login' && !loginAgreed) {
      showToast('Konfirmasi bahwa Anda memahami proses manual aman untuk produk Via Login.', 'warning');
      return;
    }
    const cleanWa = sanitizeWhatsAppNumber(whatsapp);
    if (cleanWa.length < 9 || cleanWa.length > 16) {
      showToast('Masukkan nomor WhatsApp aktif yang valid (contoh: 081234567890).', 'warning');
      return;
    }
    if (!termsAgreed) {
      showToast('Setujui ketentuan pesanan untuk melanjutkan.', 'warning');
      return;
    }
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateOrder = async () => {
    if (!product || !verifiedAccount || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);

    try {
      // 1. Always re-fetch latest product from Firestore before submitting
      const freshProdSnap = await getDoc(doc(db, 'products', product.id));
      if (!freshProdSnap.exists()) {
        throw new Error('Produk sudah tidak tersedia.');
      }
      const freshProd = freshProdSnap.data() as Omit<Product, 'id'>;
      if (!isProductPubliclyValid(freshProd)) {
        throw new Error('Produk sedang tidak aktif atau belum siap dipesan.');
      }

      // 2. Generate unique Order ID + random guest access code + SHA-256 hash on server
      const tokenResp = await fetch('/api/guest-token', { method: 'POST' });
      if (!tokenResp.ok) {
        throw new Error('Gagal membuat kode pesanan aman. Silakan coba lagi.');
      }
      const { orderId, accessCode, tokenHash } = (await tokenResp.json()) as {
        orderId: string;
        accessCode: string;
        tokenHash: string;
      };

      const validityMin = Math.max(15, paymentSettings.paymentValidityMinutes || 60);
      const deadlineIso = new Date(Date.now() + validityMin * 60_000).toISOString();
      const cleanWa = sanitizeWhatsAppNumber(whatsapp);
      const isRegistered = Boolean(user);

      // 3. Atomic writeBatch: orders/{orderId} + order_trackers/{tokenHash}
      // Firestore rules enforce exact product price/name/robux snapshot via get()
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);
      const trackerRef = doc(db, 'order_trackers', tokenHash);

      batch.set(orderRef, {
        orderId,
        guestTokenHash: tokenHash,
        customerType: isRegistered ? 'registered' : 'guest',
        userId: isRegistered && user ? user.uid : '',
        customerEmail: isRegistered && user?.email ? user.email.slice(0, 160) : '',
        whatsapp: cleanWa.slice(0, 24),
        robloxUsername: verifiedAccount.username.slice(0, 40),
        robloxDisplayName: (verifiedAccount.displayName || verifiedAccount.username).slice(0, 60),
        robloxUserId: verifiedAccount.userId.slice(0, 40),
        robloxAvatarUrl: (verifiedAccount.avatarUrl || '').slice(0, 600),
        gamepassUrl: product.productType === 'gamepass' ? gamepassUrl.trim().slice(0, 500) : '',
        productId: product.id,
        productNameSnapshot: freshProd.name.slice(0, 120),
        productTypeSnapshot: freshProd.productType,
        robuxAmountSnapshot: freshProd.robuxAmount || 0,
        priceSnapshot: freshProd.price,
        paymentStatus: 'waiting_payment',
        orderStatus: 'pending_payment',
        paymentDeadline: deadlineIso,
        proofSubmitted: false,
        internalNotes: '',
        publicNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackerRef, {
        orderId,
        tokenHash,
        productNameSnapshot: freshProd.name.slice(0, 120),
        productTypeSnapshot: freshProd.productType,
        robuxAmountSnapshot: freshProd.robuxAmount || 0,
        priceSnapshot: freshProd.price,
        robloxUsername: verifiedAccount.username.slice(0, 40),
        robloxDisplayName: (verifiedAccount.displayName || verifiedAccount.username).slice(0, 60),
        robloxAvatarUrl: (verifiedAccount.avatarUrl || '').slice(0, 600),
        paymentStatus: 'waiting_payment',
        orderStatus: 'pending_payment',
        paymentDeadline: deadlineIso,
        proofSubmitted: false,
        publicNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`Pesanan ${orderId} berhasil dibuat!`, 'success');

      navigate({
        page: 'payment',
        orderId,
        tokenHash,
        accessCode,
      });
    } catch (err) {
      const msg = err instanceof Error && !err.message.includes('Firebase') ? err.message : getFirebaseErrorMessageID(err);
      showToast(msg, 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#15B853]" />
        <p className="mt-3 text-sm font-semibold text-[#4A6B57]">Memuat detail produk...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white comic-card rounded-3xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#0C331D]">Produk Tidak Tersedia</h1>
          <p className="mt-2 text-sm text-[#4A6B57]">
            Produk ini tidak ditemukan atau sudah dinonaktifkan oleh admin.
          </p>
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="mt-5 comic-btn rounded-full bg-[#15B853] px-6 py-2.5 text-sm font-bold text-white"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-12">
      <button
        type="button"
        onClick={() => navigate({ page: 'home' })}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#15B853] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Produk
      </button>

      {/* Step Indicator */}
      <div className="mt-4 flex items-center gap-2 text-xs font-bold">
        <span className={step === 'details' ? 'text-[#0C331D]' : 'text-[#15B853]'}>
          1. Detail Akun &amp; Kontak
        </span>
        <span className="text-[#9AB5A5]">→</span>
        <span className={step === 'review' ? 'text-[#0C331D]' : 'text-[#789685]'}>
          2. Tinjau Pesanan
        </span>
        <span className="text-[#9AB5A5]">→</span>
        <span className="text-[#789685]">3. Pembayaran QRIS</span>
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-5 items-start">
        {/* Left Main Form / Review */}
        <div className="space-y-4">
          {/* Guest Checkout Banner (Never force login!) */}
          {!user && !guestModeChosen && (
            <div className="bg-[#FFFDF0] comic-card rounded-3xl p-5">
              <h2 className="font-display text-xl font-bold text-[#0C331D]">
                Belum punya akun? Tidak masalah!
              </h2>
              <p className="mt-1 text-sm text-[#4A5533]">
                Anda dapat langsung membeli sebagai tamu tanpa registrasi, atau masuk untuk menyimpan riwayat pesanan di akun Anda.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setGuestModeChosen(true)}
                  className="comic-btn rounded-full bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white"
                >
                  Lanjut sebagai Tamu
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'login' })}
                  className="comic-btn rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0C331D]"
                >
                  Login / Daftar
                </button>
              </div>
            </div>
          )}

          {step === 'details' ? (
            <form onSubmit={handleGoToReview} className="bg-white comic-card rounded-3xl p-5 sm:p-6 space-y-6">
              {!user && guestModeChosen && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b-2 border-[#E9FAEF]">
                  <p className="text-xs font-bold text-[#2D503B]">
                    Mode Checkout: <span className="text-[#15B853]">Tamu (Tanpa Akun)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'login' })}
                    className="text-xs font-bold text-[#15B853] hover:underline"
                  >
                    Login / Daftar
                  </button>
                </div>
              )}

              {/* Step 1: Roblox Username Lookup */}
              <div>
                <label className="block text-sm font-bold text-[#0C331D]">
                  1. Username Roblox (tanpa @)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={robloxInput}
                    onChange={(e) => {
                      setRobloxInput(e.target.value);
                      if (verifiedAccount) {
                        setVerifiedAccount(null);
                        setAccountConfirmed(false);
                      }
                      setLookupError(null);
                    }}
                    placeholder="Contoh: Builderman"
                    maxLength={40}
                    className="flex-1 rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                  />
                  <button
                    type="button"
                    onClick={handleLookupRoblox}
                    disabled={lookupLoading}
                    className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#0C331D] px-4 py-2.5 text-xs sm:text-sm font-bold text-white disabled:opacity-60 shrink-0 cursor-pointer"
                  >
                    {lookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Cek Akun
                  </button>
                </div>

                {lookupError && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{lookupError}</span>
                  </div>
                )}

                {verifiedAccount && (
                  <div className="mt-3 rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] p-3.5">
                    <div className="flex items-center gap-3">
                      {verifiedAccount.avatarUrl && isValidSafeUrl(verifiedAccount.avatarUrl) ? (
                        <img
                          src={verifiedAccount.avatarUrl}
                          alt={`Avatar ${verifiedAccount.username}`}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-2xl border-2 border-[#0C331D] bg-white object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl border-2 border-[#0C331D] bg-white flex items-center justify-center shrink-0">
                          <UserCheck className="w-6 h-6 text-[#15B853]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#0C331D] truncate">
                          {verifiedAccount.displayName}
                        </p>
                        <p className="text-xs font-semibold text-[#2D503B]">
                          @{verifiedAccount.username} · ID: <span className="font-mono">{verifiedAccount.userId}</span>
                        </p>
                      </div>
                    </div>

                    <label className="mt-3 flex items-start gap-2.5 cursor-pointer text-xs font-bold text-[#0C331D]">
                      <input
                        type="checkbox"
                        checked={accountConfirmed}
                        onChange={(e) => setAccountConfirmed(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#15B853]"
                      />
                      <span>Ya, ini adalah akun Roblox saya yang benar dan saya sudah memeriksa ejaannya.</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Gamepass URL field */}
              {product.productType === 'gamepass' && (
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-bold text-[#0C331D]">
                    <Gamepad2 className="w-4 h-4 text-[#15B853]" />
                    2. URL Gamepass Roblox
                  </label>
                  <p className="mt-1 text-xs text-[#4A6B57]">
                    Pastikan Gamepass sudah dibuat dengan harga sesuai ketentuan produk.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="url"
                      value={gamepassUrl}
                      onChange={(e) => {
                        setGamepassUrl(e.target.value);
                        setGamepassValidMsg(null);
                        setGamepassError(null);
                      }}
                      placeholder="https://www.roblox.com/game-pass/123456789/Nama"
                      maxLength={500}
                      className="flex-1 rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                    />
                    <button
                      type="button"
                      onClick={handleValidateGamepass}
                      disabled={validatingGamepass}
                      className="comic-btn rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#0C331D] shrink-0"
                    >
                      {validatingGamepass ? 'Cek...' : 'Validasi'}
                    </button>
                  </div>
                  {gamepassError && (
                    <p className="mt-1.5 text-xs font-semibold text-rose-700">{gamepassError}</p>
                  )}
                  {gamepassValidMsg && (
                    <p className="mt-1.5 text-xs font-semibold text-[#15B853] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {gamepassValidMsg}
                    </p>
                  )}
                </div>
              )}

              {/* Login method safety warning (NO Roblox password input ever!) */}
              {product.productType === 'login' && (
                <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#0C331D] p-4">
                  <div className="flex items-start gap-2.5">
                    <KeyRound className="w-5 h-5 text-[#9A6700] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-[#0C331D]">Proses Manual Aman (Via Login)</h3>
                      <p className="mt-1 text-xs text-[#4A3B00] leading-relaxed">
                        MAINBLOX <strong>tidak pernah meminta atau menyimpan password Roblox di website ini</strong>. Setelah pembayaran diverifikasi, admin resmi akan menghubungi WhatsApp Anda untuk panduan pemenuhan secara aman.
                      </p>
                      <label className="mt-3 flex items-start gap-2 cursor-pointer text-xs font-bold text-[#0C331D]">
                        <input
                          type="checkbox"
                          checked={loginAgreed}
                          onChange={(e) => setLoginAgreed(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#15B853]"
                        />
                        <span>Saya paham dan siap melanjutkan proses manual melalui kontak resmi admin.</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* WhatsApp Number */}
              <div>
                <label className="block text-sm font-bold text-[#0C331D]">
                  Nomor WhatsApp Aktif
                </label>
                <p className="mt-0.5 text-xs text-[#4A6B57]">
                  Digunakan untuk konfirmasi pesanan jika diperlukan.
                </p>
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  maxLength={24}
                  required
                  className="mt-2 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                />
              </div>

              {/* Terms Checkbox */}
              <div className="pt-2 border-t-2 border-[#E9FAEF]">
                {product.terms && (
                  <p className="mb-3 rounded-xl bg-[#F6FBF7] border border-[#D7F0DF] p-3 text-xs text-[#2D503B] whitespace-pre-line">
                    <strong className="text-[#0C331D] block mb-1">Syarat Produk:</strong>
                    {product.terms}
                  </p>
                )}
                <label className="flex items-start gap-2.5 cursor-pointer text-xs font-bold text-[#0C331D]">
                  <input
                    type="checkbox"
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#15B853]"
                  />
                  <span>Saya telah memeriksa data pesanan dengan benar dan menyetujui ketentuan MAINBLOX.</span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] py-3.5 text-sm sm:text-base font-extrabold text-white cursor-pointer"
              >
                Tinjau Pesanan
              </button>
            </form>
          ) : (
            <div className="bg-white comic-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#0C331D]">Tinjau Pesanan</h2>
                <button
                  type="button"
                  onClick={() => setStep('details')}
                  className="text-xs font-bold text-[#15B853] hover:underline"
                >
                  Ubah Data
                </button>
              </div>

              <div className="divide-y divide-[#E9FAEF] text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#4A6B57]">Produk</span>
                  <span className="font-bold text-[#0C331D] text-right">{product.name}</span>
                </div>
                {product.robuxAmount > 0 && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-[#4A6B57]">Jumlah Robux</span>
                    <span className="font-mono font-bold text-[#0C331D] tabular-nums">
                      {formatNumber(product.robuxAmount)} R$
                    </span>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#4A6B57]">Metode</span>
                  <span className="font-bold text-[#0C331D]">{PRODUCT_TYPE_LABELS[product.productType]}</span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#4A6B57]">Akun Roblox</span>
                  <span className="font-bold text-[#0C331D] text-right">
                    {verifiedAccount?.displayName} (@{verifiedAccount?.username})
                  </span>
                </div>
                {product.productType === 'gamepass' && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-[#4A6B57] shrink-0">Gamepass URL</span>
                    <span className="font-mono text-xs text-[#0C331D] break-all text-right">{gamepassUrl}</span>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#4A6B57]">WhatsApp</span>
                  <span className="font-mono font-bold text-[#0C331D]">{sanitizeWhatsAppNumber(whatsapp)}</span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#4A6B57]">Tipe Pelanggan</span>
                  <span className="font-bold text-[#0C331D]">{user ? 'Akun Terdaftar' : 'Tamu'}</span>
                </div>
                <div className="pt-4 flex justify-between items-center gap-4">
                  <span className="font-bold text-base text-[#0C331D]">Total Pembayaran</span>
                  <span className="font-mono text-2xl font-extrabold text-[#15B853] tabular-nums">
                    {formatRupiah(product.price)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] p-3.5 flex items-start gap-2.5 text-xs font-semibold text-[#0C331D]">
                <ShieldCheck className="w-5 h-5 text-[#15B853] shrink-0" />
                <span>
                  Harga dan detail produk akan divalidasi otomatis terhadap database server saat pesanan dibuat.
                </span>
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={submitting}
                className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] py-3.5 text-base font-extrabold text-white flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                {submitting ? 'Membuat Pesanan...' : 'Buat Pesanan & Lanjut Bayar QRIS'}
              </button>
            </div>
          )}
        </div>

        {/* Right Product Summary Card */}
        <aside className="bg-white comic-card rounded-3xl p-5 lg:sticky lg:top-24">
          <div className="aspect-video rounded-2xl bg-[#EFFBF2] border-2 border-[#D7F0DF] flex items-center justify-center overflow-hidden p-4">
            {product.imageUrl && isValidSafeUrl(product.imageUrl) ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="h-full object-contain"
              />
            ) : (
              <RobuxHexIcon className="w-24 h-24" />
            )}
          </div>
          <p className="mt-4 text-xs font-bold text-[#15B853]">
            {PRODUCT_TYPE_LABELS[product.productType]}
            {product.robuxAmount > 0 ? ` · ${formatNumber(product.robuxAmount)} R$` : ''}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#0C331D]">{product.name}</h2>
          {product.description && (
            <p className="mt-2 text-xs text-[#2D503B] leading-relaxed whitespace-pre-line">{product.description}</p>
          )}
          <div className="mt-4 pt-4 border-t-2 border-[#E9FAEF] flex items-center justify-between">
            <span className="text-xs font-bold text-[#4A6B57]">Harga</span>
            <span className="font-mono text-2xl font-extrabold text-[#15B853] tabular-nums">
              {formatRupiah(product.price)}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
