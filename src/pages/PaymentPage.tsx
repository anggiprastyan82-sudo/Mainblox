import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  QrCode,
  Upload,
} from 'lucide-react';
import { doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import {
  compressImageToDataUrl,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getFirebaseErrorMessageID,
  isValidSafeUrl,
  ORDER_STATUS_LABELS_ID,
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
} from '../lib/format';
import type { AppRoute, OrderTracker } from '../types';

interface PaymentPageProps {
  orderId: string;
  tokenHash?: string;
  accessCode?: string;
  navigate: (next: AppRoute) => void;
}

export function PaymentPage({ orderId, tokenHash, accessCode, navigate }: PaymentPageProps) {
  const { user } = useAuth();
  const { paymentSettings } = useStore();
  const { showToast } = useToast();

  const [tracker, setTracker] = useState<OrderTracker | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [proofNote, setProofNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    if (!tokenHash) {
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'order_trackers', tokenHash),
      (snap) => {
        if (snap.exists()) {
          setTracker(snap.data() as OrderTracker);
        } else {
          setTracker(null);
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return unsub;
  }, [tokenHash]);

  // Live countdown
  useEffect(() => {
    if (!tracker?.paymentDeadline) return;
    const tick = () => {
      const diff = new Date(tracker.paymentDeadline).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('Waktu habis');
        return;
      }
      const mins = Math.floor(diff / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      setTimeLeft(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [tracker?.paymentDeadline]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} berhasil disalin!`, 'success');
    } catch {
      showToast('Gagal menyalin. Silakan salin manual.', 'warning');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Format file harus JPG, PNG, atau WebP.', 'warning');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      showToast('Ukuran bukti pembayaran maksimal 6MB.', 'warning');
      return;
    }
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tracker || !tokenHash || !selectedFile) {
      showToast('Pilih gambar bukti pembayaran terlebih dahulu.', 'warning');
      return;
    }
    setUploading(true);
    try {
      const { dataUrl, mimeType } = await compressImageToDataUrl(selectedFile, 900, 0.72);
      if (dataUrl.length > 580_000) {
        throw new Error('Gambar terlalu besar setelah kompresi. Coba pilih screenshot yang lebih kecil.');
      }

      const paymentId = `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      const isRegistered = Boolean(user);

      const batch = writeBatch(db);
      const paymentRef = doc(db, 'payments', paymentId);
      const proofRef = doc(db, 'payment_proofs', paymentId);
      const trackerRef = doc(db, 'order_trackers', tokenHash);

      batch.set(paymentRef, {
        orderId: tracker.orderId,
        tokenHash,
        userId: isRegistered && user ? user.uid : '',
        customerType: isRegistered ? 'registered' : 'guest',
        amount: tracker.priceSnapshot,
        proofUrl: '',
        hasProofBlob: true,
        proofNote: proofNote.trim().slice(0, 500),
        status: 'proof_submitted',
        rejectionReason: '',
        verifiedBy: '',
        verifiedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(proofRef, {
        orderId: tracker.orderId,
        tokenHash,
        userId: isRegistered && user ? user.uid : '',
        imageData: dataUrl,
        mimeType,
        createdAt: serverTimestamp(),
      });

      batch.update(trackerRef, {
        paymentStatus: 'proof_submitted',
        orderStatus: 'waiting_verification',
        proofSubmitted: true,
        updatedAt: serverTimestamp(),
      });

      if (isRegistered && user) {
        batch.update(doc(db, 'orders', tracker.orderId), {
          paymentStatus: 'proof_submitted',
          orderStatus: 'waiting_verification',
          proofSubmitted: true,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setSelectedFile(null);
      setPreviewUrl('');
      setProofNote('');
      showToast('Bukti pembayaran terkirim! Menunggu verifikasi manual admin.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error && err.message.includes('terlalu besar')
          ? err.message
          : getFirebaseErrorMessageID(err),
        'error',
      );
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#15B853]" />
        <p className="mt-2 text-sm font-semibold text-[#4A6B57]">Memuat tagihan pembayaran...</p>
      </div>
    );
  }

  if (!tokenHash || !tracker) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white comic-card rounded-3xl p-7 text-center">
          <h1 className="font-display text-2xl font-bold text-[#0C331D]">Data Pembayaran Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-[#4A6B57]">
            Masukkan Order ID dan Kode Akses Tamu pada halaman Lacak Pesanan untuk membuka pembayaran Anda.
          </p>
          <button
            type="button"
            onClick={() => navigate({ page: 'track' })}
            className="mt-5 comic-btn rounded-full bg-[#15B853] px-6 py-2.5 text-sm font-bold text-white"
          >
            Lacak Pesanan
          </button>
        </div>
      </div>
    );
  }

  const payMeta = PAYMENT_STATUS_LABELS[tracker.paymentStatus];
  const canUploadProof =
    tracker.paymentStatus === 'waiting_payment' || tracker.paymentStatus === 'rejected';

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-5">
      {/* Secret Guest Access Code Alert (shown right after checkout) */}
      {accessCode && (
        <div className="bg-[#FFF8D6] comic-card rounded-3xl p-5">
          <div className="flex items-start gap-3">
            <KeyRound className="w-6 h-6 text-[#0C331D] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-lg font-bold text-[#0C331D]">
                Simpan Kode Akses Pesanan Anda!
              </h2>
              <p className="mt-1 text-xs text-[#4A3B00]">
                Kode ini hanya ditampilkan sekali dan tidak disimpan dalam bentuk teks biasa di database. Gunakan bersama Order ID untuk melacak pesanan Anda.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 font-mono text-sm font-bold">
                  {orderId}
                </div>
                <div className="rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 font-mono text-sm font-extrabold text-[#15B853]">
                  {accessCode}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(`Order ID: ${orderId}\nKode Akses: ${accessCode}`, 'Order ID & Kode Akses')}
                  className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#0C331D] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Salin Keduanya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Payment Card */}
      <div className="bg-white comic-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b-2 border-[#E9FAEF]">
          <div>
            <p className="text-xs font-bold text-[#4A6B57]">ORDER ID</p>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-xl font-extrabold text-[#0C331D]">{tracker.orderId}</h1>
              <button
                type="button"
                onClick={() => copyText(tracker.orderId, 'Order ID')}
                className="text-[#15B853] hover:opacity-80"
                aria-label="Salin Order ID"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className={`rounded-full border-2 px-3 py-1 text-xs font-bold ${payMeta.color}`}>
            {payMeta.label}
          </div>
        </div>

        {/* Amount & Deadline */}
        <div className="mt-4 rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#2D503B]">Total Tagihan Tepat</p>
            <p className="font-mono text-3xl font-extrabold text-[#15B853] tabular-nums">
              {formatRupiah(tracker.priceSnapshot)}
            </p>
            <p className="mt-1 text-xs text-[#2D503B]">
              {tracker.productNameSnapshot}
              {tracker.robuxAmountSnapshot > 0 ? ` · ${formatNumber(tracker.robuxAmountSnapshot)} R$` : ''} · {PRODUCT_TYPE_LABELS[tracker.productTypeSnapshot]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText(String(Math.round(tracker.priceSnapshot)), 'Nominal')}
            className="comic-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0C331D] shrink-0 cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            Salin Nominal
          </button>
        </div>

        {tracker.paymentStatus === 'waiting_payment' && tracker.paymentDeadline && (
          <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#4A6B57]">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#15B853]" />
              Batas waktu: {formatDateTimeID(tracker.paymentDeadline)}
            </span>
            <span className="font-mono font-bold text-[#0C331D]">{timeLeft}</span>
          </div>
        )}

        {/* QRIS Section */}
        <div className="mt-5 text-center">
          {paymentSettings.qrisEnabled && paymentSettings.qrisImageUrl && isValidSafeUrl(paymentSettings.qrisImageUrl) ? (
            <div className="inline-block rounded-3xl border-[3px] border-[#0C331D] bg-white p-3 shadow-[0_4px_0_#0C331D]">
              <img
                src={paymentSettings.qrisImageUrl}
                alt="Kode QRIS MAINBLOX"
                referrerPolicy="no-referrer"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain mx-auto"
              />
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#0C331D] p-5 text-center">
              <QrCode className="w-10 h-10 mx-auto text-[#0C331D]" />
              <p className="mt-2 font-bold text-sm text-[#0C331D]">QRIS Belum Diaktifkan oleh Admin</p>
              <p className="mt-1 text-xs text-[#4A3B00]">
                Admin perlu mengunggah dan mengaktifkan gambar QRIS di panel Admin → Pengaturan agar QRIS muncul di sini.
              </p>
            </div>
          )}

          {paymentSettings.paymentInstructions && (
            <div className="mt-4 text-left rounded-2xl bg-[#F6FBF7] border border-[#D7F0DF] p-4 text-xs sm:text-sm text-[#2D503B] leading-relaxed whitespace-pre-line">
              <strong className="block text-[#0C331D] mb-1">Instruksi Pembayaran:</strong>
              {paymentSettings.paymentInstructions}
            </div>
          )}
        </div>

        {/* Status Info / Upload Proof */}
        <div className="mt-6 pt-5 border-t-2 border-[#E9FAEF]">
          {tracker.paymentStatus === 'proof_submitted' || tracker.paymentStatus === 'under_review' ? (
            <div className="rounded-2xl bg-sky-50 border-2 border-sky-400 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-sky-900">Bukti Pembayaran Diterima</h3>
                <p className="mt-1 text-xs text-sky-800">
                  Admin akan memeriksa transfer Anda secara manual. Status pesanan saat ini:{' '}
                  <strong>{ORDER_STATUS_LABELS_ID[tracker.orderStatus]}</strong>.
                </p>
              </div>
            </div>
          ) : tracker.paymentStatus === 'approved' ? (
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-500 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-emerald-900">Pembayaran Disetujui!</h3>
                <p className="mt-1 text-xs text-emerald-800">
                  Status pesanan: <strong>{ORDER_STATUS_LABELS_ID[tracker.orderStatus]}</strong>.
                </p>
              </div>
            </div>
          ) : canUploadProof ? (
            <form onSubmit={handleUploadProof} className="space-y-4">
              {tracker.paymentStatus === 'rejected' && (
                <div className="rounded-2xl bg-rose-50 border-2 border-rose-400 p-3 flex items-start gap-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Bukti pembayaran sebelumnya ditolak. {tracker.publicNote ? `Catatan: ${tracker.publicNote}` : 'Silakan unggah ulang bukti yang jelas.'}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#0C331D]">
                  Unggah Bukti Pembayaran (JPG / PNG / WebP)
                </label>
                <label className="mt-2 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0C331D] bg-[#F6FBF7] hover:bg-[#E9FAEF] p-5 cursor-pointer transition-colors">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Pratinjau bukti bayar"
                      className="max-h-56 rounded-xl object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-[#15B853]" />
                      <span className="mt-2 text-xs font-bold text-[#0C331D]">Ketuk untuk memilih gambar bukti transfer</span>
                      <span className="mt-0.5 text-[11px] text-[#4A6B57]">Maksimal 6MB (otomatis dikompres)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">
                  Catatan Pembayaran (opsional)
                </label>
                <input
                  type="text"
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  maxLength={250}
                  placeholder="Contoh: Transfer dari GoPay a/n Budi"
                  className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                />
              </div>

              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] py-3.5 text-sm font-extrabold text-white flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Mengunggah Bukti...' : 'Kirim Bukti Pembayaran'}
              </button>
            </form>
          ) : null}

          {tracker.publicNote && tracker.paymentStatus !== 'rejected' && (
            <div className="mt-4 rounded-xl bg-[#F6FBF7] border border-[#D7F0DF] p-3 text-xs text-[#2D503B]">
              <strong className="text-[#0C331D]">Catatan Admin:</strong> {tracker.publicNote}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={() => navigate({ page: 'track' })}
          className="comic-btn rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#0C331D]"
        >
          Ke Lacak Pesanan
        </button>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="comic-btn rounded-full bg-[#0C331D] px-5 py-2.5 text-xs font-bold text-white"
        >
          Kembali ke Beranda
        </button>
      </div>
    </div>
  );
}
