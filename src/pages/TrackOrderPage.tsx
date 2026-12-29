import React, { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { Loader2, Package, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import {
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_LABELS_ID,
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
} from '../lib/format';
import type { AppRoute, OrderRecord, OrderTracker } from '../types';

export function TrackOrderPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { user, authReady } = useAuth();
  const { showToast } = useToast();

  const [orderIdInput, setOrderIdInput] = useState('');
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<OrderTracker | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);

  useEffect(() => {
    if (!authReady || !user) {
      setMyOrders([]);
      return;
    }
    setLoadingMyOrders(true);
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50));
    getDocs(q)
      .then((snap) => {
        const list: OrderRecord[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setMyOrders(list);
      })
      .catch(() => setMyOrders([]))
      .finally(() => setLoadingMyOrders(false));
  }, [authReady, user]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    setSearchError(null);
    const oid = orderIdInput.trim().toUpperCase();
    const code = accessCodeInput.trim();
    if (!oid || !code) {
      setSearchError('Masukkan Order ID dan Kode Akses Tamu.');
      return;
    }

    setSearching(true);
    try {
      const resp = await fetch('/api/guest-token/hash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: oid, accessCode: code }),
      });
      const json = (await resp.json()) as { tokenHash?: string; error?: string };
      if (!resp.ok || !json.tokenHash) {
        setSearchError(json.error || 'Format Order ID atau Kode Akses tidak valid.');
        return;
      }

      const snap = await getDoc(doc(db, 'order_trackers', json.tokenHash));
      if (!snap.exists()) {
        setSearchError('Pesanan tidak ditemukan atau Kode Akses salah.');
        return;
      }
      const data = snap.data() as OrderTracker;
      if (data.orderId.toUpperCase() !== oid) {
        setSearchError('Order ID dan Kode Akses tidak cocok.');
        return;
      }
      setResult(data);
      showToast(`Pesanan ${data.orderId} ditemukan!`, 'success');
    } catch {
      setSearchError('Gagal melacak pesanan. Periksa koneksi Anda.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0C331D]">Lacak Pesanan</h1>
        <p className="mt-1 text-sm text-[#2D503B]">
          Gunakan Order ID dan Kode Akses Tamu yang diberikan saat checkout.
        </p>
      </div>

      <form onSubmit={handleTrack} className="bg-white comic-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Order ID</label>
            <input
              type="text"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="MBX-XXXXXXXX"
              maxLength={40}
              className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 font-mono text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Kode Akses Tamu</label>
            <input
              type="text"
              value={accessCodeInput}
              onChange={(e) => setAccessCodeInput(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              maxLength={40}
              className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 font-mono text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
        </div>

        {searchError && (
          <p className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {searchError}
          </p>
        )}

        <button
          type="submit"
          disabled={searching}
          className="w-full sm:w-auto comic-btn inline-flex items-center justify-center gap-2 rounded-full bg-[#15B853] hover:bg-[#109E46] px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
        >
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Cari Pesanan
        </button>
      </form>

      {result && (
        <div className="bg-white comic-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#E9FAEF]">
            <div>
              <p className="text-xs font-bold text-[#4A6B57]">ORDER ID</p>
              <p className="font-mono text-xl font-extrabold text-[#0C331D]">{result.orderId}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className={`rounded-full border-2 px-3 py-1 text-xs font-bold ${PAYMENT_STATUS_LABELS[result.paymentStatus].color}`}>
                {PAYMENT_STATUS_LABELS[result.paymentStatus].label}
              </span>
              <span className={`rounded-full border-2 px-3 py-1 text-xs font-bold ${ORDER_STATUS_LABELS[result.orderStatus].color}`}>
                {ORDER_STATUS_LABELS_ID[result.orderStatus]}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-[#4A6B57]">Produk</p>
              <p className="font-bold text-[#0C331D] mt-0.5">{result.productNameSnapshot}</p>
            </div>
            <div>
              <p className="text-[#4A6B57]">Metode</p>
              <p className="font-bold text-[#0C331D] mt-0.5">
                {result.robuxAmountSnapshot > 0 ? `${formatNumber(result.robuxAmountSnapshot)} R$ · ` : ''}
                {PRODUCT_TYPE_LABELS[result.productTypeSnapshot]}
              </p>
            </div>
            <div>
              <p className="text-[#4A6B57]">Akun Roblox</p>
              <p className="font-bold text-[#0C331D] mt-0.5">@{result.robloxUsername}</p>
            </div>
            <div>
              <p className="text-[#4A6B57]">Total</p>
              <p className="font-mono font-bold text-[#15B853] mt-0.5 tabular-nums">
                {formatRupiah(result.priceSnapshot)}
              </p>
            </div>
          </div>

          {result.publicNote && (
            <div className="rounded-xl bg-[#F6FBF7] border border-[#D7F0DF] p-3 text-xs text-[#2D503B]">
              <strong className="text-[#0C331D]">Catatan Admin:</strong> {result.publicNote}
            </div>
          )}

          {(result.paymentStatus === 'waiting_payment' || result.paymentStatus === 'rejected') && (
            <button
              type="button"
              onClick={() =>
                navigate({
                  page: 'payment',
                  orderId: result.orderId,
                  tokenHash: result.tokenHash,
                })
              }
              className="comic-btn rounded-full bg-[#F9DC3B] px-5 py-2.5 text-xs font-extrabold text-[#0C331D]"
            >
              Lanjut Pembayaran / Unggah Bukti
            </button>
          )}
        </div>
      )}

      {/* Registered customer orders shortcut */}
      {user && (
        <section className="space-y-3 pt-2">
          <h2 className="font-display text-2xl font-bold text-[#0C331D]">Pesanan Saya</h2>
          {loadingMyOrders ? (
            <div className="text-sm text-[#4A6B57] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat pesanan akun...
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-2xl bg-white border-2 border-[#D7F0DF] p-6 text-center text-sm text-[#4A6B57]">
              <Package className="w-7 h-7 mx-auto text-[#9AB5A5] mb-2" />
              Belum ada pesanan pada akun Anda.
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white comic-card-sm rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#0C331D]">{ord.orderId}</span>
                      <span className="text-xs text-[#4A6B57]">· {formatDateTimeID(ord.createdAt)}</span>
                    </div>
                    <p className="text-sm font-bold text-[#2D503B] mt-0.5">
                      {ord.productNameSnapshot} (@{ord.robloxUsername})
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-extrabold text-[#15B853] tabular-nums">
                      {formatRupiah(ord.priceSnapshot)}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ORDER_STATUS_LABELS[ord.orderStatus].color}`}>
                      {ORDER_STATUS_LABELS_ID[ord.orderStatus]}
                    </span>
                    {ord.guestTokenHash && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'payment',
                            orderId: ord.orderId,
                            tokenHash: ord.guestTokenHash,
                          })
                        }
                        className="text-xs font-bold text-[#15B853] hover:underline"
                      >
                        Detail
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
