import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { Check, Eye, Loader2, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { logAdminAction } from '../../lib/audit';
import { db } from '../../lib/firebase';
import {
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  getFirebaseErrorMessageID,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_LABELS_ID,
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
} from '../../lib/format';
import type { OrderRecord, OrderStatus, PaymentRecord, PaymentStatus } from '../../types';

interface AdminOrdersProps {
  mode: 'orders' | 'payments';
  orders: OrderRecord[];
  payments: PaymentRecord[];
  onRefresh: () => void;
}

export function AdminOrders({ mode, orders, payments, onRefresh }: AdminOrdersProps) {
  const { user, role } = useAuth();
  const { showToast, confirm } = useToast();

  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState<'all' | PaymentStatus>('all');
  const [ordFilter, setOrdFilter] = useState<'all' | OrderStatus>('all');
  const [dateFilter, setDateFilter] = useState('');

  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [proofPreview, setProofPreview] = useState<{ payment: PaymentRecord; imageData: string } | null>(null);
  const [loadingProof, setLoadingProof] = useState(false);

  const [newOrderStatus, setNewOrderStatus] = useState<OrderStatus>('processing');
  const [internalNotes, setInternalNotes] = useState('');
  const [publicNote, setPublicNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [updating, setUpdating] = useState(false);

  const paymentsByOrder = useMemo(() => {
    const map = new Map<string, PaymentRecord[]>();
    payments.forEach((p) => {
      const list = map.get(p.orderId) || [];
      list.push(p);
      map.set(p.orderId, list);
    });
    return map;
  }, [payments]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (payFilter !== 'all' && o.paymentStatus !== payFilter) return false;
      if (ordFilter !== 'all' && o.orderStatus !== ordFilter) return false;
      if (dateFilter) {
        const d = o.createdAt?.toDate?.();
        if (!d) return false;
        const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
        if (key !== dateFilter) return false;
      }
      if (q) {
        const hay = `${o.orderId} ${o.robloxUsername} ${o.whatsapp} ${o.productNameSnapshot}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [orders, search, payFilter, ordFilter, dateFilter]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (payFilter !== 'all' && p.status !== payFilter) return false;
      if (q) {
        return p.orderId.toLowerCase().includes(q) || p.proofNote.toLowerCase().includes(q);
      }
      return true;
    });
  }, [payments, search, payFilter]);

  const openOrderModal = (o: OrderRecord) => {
    setSelectedOrder(o);
    setNewOrderStatus(o.orderStatus);
    setInternalNotes(o.internalNotes || '');
    setPublicNote(o.publicNote || '');
    setRejectReason('');
  };

  const viewProof = async (pay: PaymentRecord) => {
    if (pay.proofUrl) {
      setProofPreview({ payment: pay, imageData: pay.proofUrl });
      return;
    }
    setLoadingProof(true);
    try {
      const snap = await getDoc(doc(db, 'payment_proofs', pay.id));
      if (!snap.exists()) {
        showToast('Gambar bukti tidak ditemukan.', 'warning');
        return;
      }
      const data = snap.data() as { imageData: string };
      setProofPreview({ payment: pay, imageData: data.imageData });
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setLoadingProof(false);
    }
  };

  const handleSaveOrderStatus = async () => {
    if (!selectedOrder || !user) return;
    setUpdating(true);
    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', selectedOrder.id);
      batch.update(orderRef, {
        orderStatus: newOrderStatus,
        internalNotes: internalNotes.trim().slice(0, 2000),
        publicNote: publicNote.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });

      if (selectedOrder.guestTokenHash) {
        batch.update(doc(db, 'order_trackers', selectedOrder.guestTokenHash), {
          orderStatus: newOrderStatus,
          publicNote: publicNote.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (selectedOrder.userId) {
        await addDoc(collection(db, 'notifications'), {
          userId: selectedOrder.userId,
          orderId: selectedOrder.orderId,
          title: `Status Pesanan ${selectedOrder.orderId}`,
          message: `Status pesanan Anda diperbarui menjadi ${ORDER_STATUS_LABELS_ID[newOrderStatus]}.${publicNote ? ` Catatan: ${publicNote}` : ''}`.slice(0, 500),
          type: newOrderStatus === 'completed' ? 'success' : newOrderStatus === 'rejected' || newOrderStatus === 'cancelled' ? 'error' : 'info',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      if (role === 'admin' || role === 'superadmin') {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: 'UPDATE_ORDER_STATUS',
          entityType: 'order',
          entityId: selectedOrder.orderId,
          details: `Status -> ${newOrderStatus}. Catatan: ${publicNote || '-'}`,
        });
      }

      showToast('Status pesanan berhasil diperbarui!', 'success');
      setSelectedOrder(null);
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handlePaymentDecision = async (pay: PaymentRecord, approve: boolean) => {
    if (!user) return;
    const reason = rejectReason.trim() || (approve ? '' : 'Bukti pembayaran tidak valid atau nominal belum sesuai.');
    const ok = await confirm({
      title: approve ? 'Setujui Pembayaran?' : 'Tolak Pembayaran?',
      message: approve
        ? `Setujui pembayaran ${formatRupiah(pay.amount)} untuk pesanan ${pay.orderId}?`
        : `Tolak pembayaran untuk pesanan ${pay.orderId}? Alasan: ${reason}`,
      confirmLabel: approve ? 'Ya, Setujui' : 'Tolak',
      danger: !approve,
    });
    if (!ok) return;

    setUpdating(true);
    try {
      const targetOrder = orders.find((o) => o.orderId === pay.orderId);
      const batch = writeBatch(db);
      const nextPayStatus: PaymentStatus = approve ? 'approved' : 'rejected';
      const nextOrdStatus: OrderStatus = approve ? 'paid' : 'rejected';

      batch.update(doc(db, 'payments', pay.id), {
        status: nextPayStatus,
        rejectionReason: approve ? '' : reason.slice(0, 500),
        verifiedBy: (user.email || user.uid).slice(0, 160),
        verifiedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });

      if (targetOrder) {
        batch.update(doc(db, 'orders', targetOrder.id), {
          paymentStatus: nextPayStatus,
          orderStatus: nextOrdStatus,
          publicNote: approve ? 'Pembayaran telah diverifikasi admin.' : reason.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }

      const tokenHash = pay.tokenHash || targetOrder?.guestTokenHash || '';
      if (tokenHash) {
        batch.update(doc(db, 'order_trackers', tokenHash), {
          paymentStatus: nextPayStatus,
          orderStatus: nextOrdStatus,
          publicNote: approve ? 'Pembayaran telah diverifikasi admin.' : reason.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (targetOrder?.userId) {
        await addDoc(collection(db, 'notifications'), {
          userId: targetOrder.userId,
          orderId: pay.orderId,
          title: approve ? 'Pembayaran Disetujui!' : 'Pembayaran Ditolak',
          message: approve
            ? `Pembayaran untuk pesanan ${pay.orderId} sebesar ${formatRupiah(pay.amount)} telah disetujui.`
            : `Pembayaran untuk pesanan ${pay.orderId} ditolak. Alasan: ${reason}`.slice(0, 500),
          type: approve ? 'success' : 'error',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      if (role === 'admin' || role === 'superadmin') {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: approve ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
          entityType: 'payment',
          entityId: pay.id,
          details: `${approve ? 'Menyetujui' : 'Menolak'} pembayaran ${pay.orderId} (${formatRupiah(pay.amount)}) ${approve ? '' : `Alasan: ${reason}`}`,
        });
      }

      showToast(approve ? 'Pembayaran berhasil disetujui!' : 'Pembayaran ditolak.', approve ? 'success' : 'warning');
      setProofPreview(null);
      setRejectReason('');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">
          {mode === 'orders' ? 'Manajemen Pesanan' : 'Verifikasi Pembayaran QRIS'}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">
          {mode === 'orders'
            ? 'Cari, filter, tinjau bukti bayar, dan perbarui status pemenuhan pesanan.'
            : 'Semua bukti pembayaran QRIS harus diverifikasi manual oleh admin.'}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border-2 border-[#0C331D] p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] flex items-center rounded-xl border-2 border-[#0C331D] px-3">
          <Search className="w-4 h-4 text-[#15B853]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Order ID, username Roblox, WA..."
            className="w-full py-2 px-2 text-sm font-semibold focus:outline-none"
          />
        </div>
        <select
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value as typeof payFilter)}
          className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs font-bold bg-white"
        >
          <option value="all">Semua Status Bayar</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        {mode === 'orders' && (
          <>
            <select
              value={ordFilter}
              onChange={(e) => setOrdFilter(e.target.value as typeof ordFilter)}
              className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs font-bold bg-white"
            >
              <option value="all">Semua Status Order</option>
              {Object.entries(ORDER_STATUS_LABELS_ID).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs font-bold bg-white"
            />
          </>
        )}
      </div>

      {mode === 'orders' ? (
        filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-10 text-center text-sm text-[#4A6B57]">
            Belum ada pesanan yang cocok.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E9FAEF] border-b-2 border-[#0C331D] font-extrabold text-[#0C331D]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3">Roblox / WA</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Pembayaran</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9FAEF]">
                  {filteredOrders.map((o) => {
                    const ordPayments = paymentsByOrder.get(o.orderId) || [];
                    const latestPay = ordPayments[0];
                    return (
                      <tr key={o.id} className="hover:bg-[#F6FBF7]">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-mono font-extrabold text-[#0C331D]">{o.orderId}</p>
                          <p className="text-[10px] text-[#4A6B57]">
                            {o.customerType === 'guest' ? 'Tamu' : 'Terdaftar'} · {formatDateTimeID(o.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0C331D]">{o.productNameSnapshot}</p>
                          <p className="text-[10px] text-[#4A6B57]">
                            {o.robuxAmountSnapshot > 0 ? `${formatNumber(o.robuxAmountSnapshot)} R$ · ` : ''}
                            {PRODUCT_TYPE_LABELS[o.productTypeSnapshot]}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0C331D]">@{o.robloxUsername}</p>
                          <p className="font-mono text-[10px] text-[#4A6B57]">{o.whatsapp}</p>
                        </td>
                        <td className="px-4 py-3 font-mono font-extrabold text-[#15B853] tabular-nums whitespace-nowrap">
                          {formatRupiah(o.priceSnapshot)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${PAYMENT_STATUS_LABELS[latestPay?.status || o.paymentStatus].color}`}>
                            {PAYMENT_STATUS_LABELS[latestPay?.status || o.paymentStatus].label}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ORDER_STATUS_LABELS[o.orderStatus].color}`}>
                            {ORDER_STATUS_LABELS_ID[o.orderStatus]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            {latestPay && (
                              <button
                                type="button"
                                onClick={() => viewProof(latestPay)}
                                className="rounded-lg border-2 border-[#0C331D] bg-[#F9DC3B] px-2 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                Bukti
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openOrderModal(o)}
                              className="rounded-lg border-2 border-[#0C331D] bg-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                            >
                              Kelola
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredPayments.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-10 text-center text-sm text-[#4A6B57]">
          Belum ada bukti pembayaran masuk.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPayments.map((pay) => (
            <div key={pay.id} className="bg-white rounded-2xl border-2 border-[#0C331D] shadow-[0_3px_0_#0C331D] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-extrabold text-[#0C331D]">{pay.orderId}</p>
                  <p className="text-[11px] text-[#4A6B57]">{formatDateTimeID(pay.createdAt)}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${PAYMENT_STATUS_LABELS[pay.status].color}`}>
                  {PAYMENT_STATUS_LABELS[pay.status].label}
                </span>
              </div>

              <p className="font-mono text-xl font-extrabold text-[#15B853] tabular-nums">
                {formatRupiah(pay.amount)}
              </p>

              {pay.proofNote && (
                <p className="text-xs text-[#2D503B] bg-[#F6FBF7] rounded-lg px-2.5 py-1.5">
                  Catatan: {pay.proofNote}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => viewProof(pay)}
                  disabled={loadingProof}
                  className="comic-btn inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Lihat Bukti
                </button>
                {pay.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handlePaymentDecision(pay, true)}
                    disabled={updating}
                    className="comic-btn inline-flex items-center gap-1 rounded-xl bg-[#15B853] text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Setujui
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C331D]/60 p-4">
          <div className="w-full max-w-lg bg-white comic-card rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#E9FAEF]">
              <h2 className="font-display text-xl font-bold text-[#0C331D]">
                Kelola {selectedOrder.orderId}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 rounded-full border-2 border-[#0C331D] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-1.5 bg-[#F6FBF7] rounded-2xl p-3.5 border border-[#D7F0DF]">
              <p>
                <strong>Produk:</strong> {selectedOrder.productNameSnapshot}
                {selectedOrder.robuxAmountSnapshot > 0 ? ` (${formatNumber(selectedOrder.robuxAmountSnapshot)} R$)` : ''}
              </p>
              <p><strong>Total:</strong> <span className="font-mono font-bold text-[#15B853]">{formatRupiah(selectedOrder.priceSnapshot)}</span></p>
              <p><strong>Roblox:</strong> {selectedOrder.robloxDisplayName} (@{selectedOrder.robloxUsername} · ID: {selectedOrder.robloxUserId})</p>
              {selectedOrder.gamepassUrl && (
                <p className="break-all"><strong>Gamepass:</strong> {selectedOrder.gamepassUrl}</p>
              )}
              <p><strong>WhatsApp:</strong> {selectedOrder.whatsapp}</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Status Pesanan</label>
              <select
                value={newOrderStatus}
                onChange={(e) => setNewOrderStatus(e.target.value as OrderStatus)}
                className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-bold bg-white"
              >
                {Object.entries(ORDER_STATUS_LABELS_ID).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Catatan untuk Pelanggan (Publik)</label>
              <textarea
                value={publicNote}
                onChange={(e) => setPublicNote(e.target.value)}
                rows={2}
                maxLength={500}
                className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
                placeholder="Contoh: Robux sudah dikirim ke akun Anda!"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Catatan Internal Admin (Rahasia)</label>
              <textarea
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                rows={2}
                maxLength={2000}
                className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="comic-btn rounded-xl bg-white px-4 py-2 text-xs font-bold"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleSaveOrderStatus}
                disabled={updating}
                className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#15B853] text-white px-5 py-2 text-xs font-bold"
              >
                {updating && <Loader2 className="w-4 h-4 animate-spin" />}
                Simpan Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proof Preview Modal */}
      {proofPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C331D]/70 p-4">
          <div className="w-full max-w-lg bg-white comic-card rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0C331D]">
                Bukti Bayar {proofPreview.payment.orderId}
              </h2>
              <button
                type="button"
                onClick={() => setProofPreview(null)}
                className="w-8 h-8 rounded-full border-2 border-[#0C331D] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F6FBF7] border-2 border-[#D7F0DF] p-2">
              <img
                src={proofPreview.imageData}
                alt="Bukti pembayaran QRIS"
                className="max-h-[50vh] mx-auto rounded-xl object-contain"
              />
            </div>

            <p className="text-xs text-[#2D503B]">
              Nominal tagihan: <strong className="font-mono text-[#15B853]">{formatRupiah(proofPreview.payment.amount)}</strong>
            </p>

            {proofPreview.payment.status !== 'approved' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#0C331D]">
                    Alasan penolakan (jika ditolak)
                  </label>
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: Nominal tidak sesuai / bukti buram"
                    className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => handlePaymentDecision(proofPreview.payment, false)}
                    disabled={updating}
                    className="comic-btn rounded-xl bg-rose-600 text-white px-4 py-2 text-xs font-bold"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePaymentDecision(proofPreview.payment, true)}
                    disabled={updating}
                    className="comic-btn rounded-xl bg-[#15B853] text-white px-4 py-2 text-xs font-bold"
                  >
                    Setujui Pembayaran
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
