import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  CheckCircle2,
  CreditCard,
  Loader2,
  LogOut,
  MailWarning,
  Package,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import {
  formatDateTimeID,
  formatRupiah,
  getFirebaseErrorMessageID,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_LABELS_ID,
  PAYMENT_STATUS_LABELS,
} from '../lib/format';
import type { AppRoute, NotificationRecord, OrderRecord, PaymentRecord } from '../types';

export function AccountPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const {
    user,
    profile,
    isAdmin,
    isSuperAdmin,
    authReady,
    resendVerification,
    refreshUser,
    updateUserProfile,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'orders' | 'payments' | 'notifications' | 'profile'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [robloxUsername, setRobloxUsername] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setWhatsapp(profile.whatsapp || '');
      setRobloxUsername(profile.robloxUsername || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingData(true);
    Promise.all([
      getDocs(query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, 'payments'), where('userId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, 'notifications'), where('userId', '==', user.uid), limit(30))),
    ])
      .then(([ordSnap, paySnap, notifSnap]) => {
        const oList: OrderRecord[] = [];
        ordSnap.forEach((d) => oList.push({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
        oList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setOrders(oList);

        const pList: PaymentRecord[] = [];
        paySnap.forEach((d) => pList.push({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
        pList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setPayments(pList);

        const nList: NotificationRecord[] = [];
        notifSnap.forEach((d) => nList.push({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }));
        nList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(nList);
      })
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#15B853]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white comic-card rounded-3xl p-7 text-center">
          <h1 className="font-display text-2xl font-bold text-[#0C331D]">Belum Masuk</h1>
          <p className="mt-2 text-sm text-[#4A6B57]">
            Masuk untuk melihat riwayat pesanan, pembayaran, dan notifikasi akun Anda.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate({ page: 'login' })}
              className="comic-btn rounded-full bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'register' })}
              className="comic-btn rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0C331D]"
            >
              Daftar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile({ fullName, whatsapp, robloxUsername });
      showToast('Profil berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
    } catch {
      showToast('Gagal memperbarui status notifikasi.', 'error');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-5">
      {/* Header Card */}
      <div className="bg-white comic-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E9FAEF] border-[2.5px] border-[#0C331D] flex items-center justify-center text-[#15B853] shrink-0">
            <User className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-[#0C331D] truncate">
              {profile?.fullName || user.displayName || 'Pelanggan'}
            </h1>
            <p className="text-xs font-semibold text-[#4A6B57] truncate">
              {user.email} · {user.emailVerified ? 'Terverifikasi' : 'Belum terverifikasi'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ page: 'admin', tab: 'overview' })}
              className="comic-btn inline-flex items-center gap-1.5 rounded-full bg-[#F9DC3B] px-4 py-2 text-xs font-extrabold text-[#0C331D] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Panel {isSuperAdmin ? 'Super Admin' : 'Admin'}
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              showToast('Anda telah keluar.', 'info');
              navigate({ page: 'home' });
            }}
            className="comic-btn inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0C331D] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>

      {/* Email Verification Alert */}
      {!user.emailVerified && (
        <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#0C331D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#4A3B00]">
            <MailWarning className="w-5 h-5 shrink-0 text-[#9A6700]" />
            <span>
              Email Anda belum terverifikasi. Verifikasi email untuk keamanan penuh dan akses fitur yang memerlukan verifikasi.
            </span>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerification();
                  showToast('Email verifikasi terkirim!', 'success');
                } catch (err) {
                  showToast(getFirebaseErrorMessageID(err), 'error');
                }
              }}
              className="comic-btn rounded-xl bg-[#0C331D] px-3 py-1.5 text-xs font-bold text-white"
            >
              Kirim Ulang
            </button>
            <button
              type="button"
              onClick={async () => {
                await refreshUser();
                showToast('Status verifikasi diperbarui.', 'info');
              }}
              className="comic-btn rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0C331D]"
            >
              Cek Ulang
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
        {[
          { id: 'orders' as const, label: 'Pesanan Saya', icon: Package },
          { id: 'payments' as const, label: 'Riwayat Bayar', icon: CreditCard },
          {
            id: 'notifications' as const,
            label: unreadCount > 0 ? `Notifikasi (${unreadCount})` : 'Notifikasi',
            icon: Bell,
          },
          { id: 'profile' as const, label: 'Edit Profil', icon: User },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`comic-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-[#0C331D] text-white' : 'bg-white text-[#0C331D]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white comic-card rounded-3xl p-5 sm:p-6">
        {loadingData ? (
          <div className="py-10 text-center text-sm text-[#4A6B57] flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#15B853]" /> Memuat data akun...
          </div>
        ) : tab === 'orders' ? (
          orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#4A6B57]">Belum ada pesanan di akun Anda.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl border-2 border-[#D7F0DF] bg-[#F6FBF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono text-sm font-extrabold text-[#0C331D]">{ord.orderId}</p>
                    <p className="text-sm font-bold text-[#2D503B]">
                      {ord.productNameSnapshot} · @{ord.robloxUsername}
                    </p>
                    <p className="text-xs text-[#4A6B57]">{formatDateTimeID(ord.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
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
                        Lihat Pembayaran
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'payments' ? (
          payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#4A6B57]">Belum ada riwayat pembayaran.</p>
          ) : (
            <div className="space-y-3">
              {payments.map((pay) => (
                <div
                  key={pay.id}
                  className="rounded-2xl border-2 border-[#D7F0DF] bg-[#F6FBF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-[#0C331D]">{pay.orderId}</p>
                    <p className="text-xs text-[#4A6B57]">{formatDateTimeID(pay.createdAt)}</p>
                    {pay.rejectionReason && (
                      <p className="text-xs text-rose-700 font-semibold mt-1">Alasan: {pay.rejectionReason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#15B853] tabular-nums">
                      {formatRupiah(pay.amount)}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${PAYMENT_STATUS_LABELS[pay.status].color}`}>
                      {PAYMENT_STATUS_LABELS[pay.status].label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'notifications' ? (
          notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#4A6B57]">Belum ada notifikasi.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border-2 p-4 flex items-start justify-between gap-3 ${
                    n.isRead ? 'border-[#E9FAEF] bg-white' : 'border-[#0C331D] bg-[#E9FAEF]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[#0C331D]">{n.title}</p>
                    <p className="text-xs text-[#2D503B] mt-0.5">{n.message}</p>
                    <p className="text-[11px] text-[#4A6B57] mt-1">{formatDateTimeID(n.createdAt)}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#15B853] hover:underline shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Tandai Dibaca
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Nama Lengkap</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                maxLength={100}
                className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Nomor WhatsApp</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                maxLength={24}
                placeholder="081234567890"
                className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Username Roblox Default</label>
              <input
                type="text"
                value={robloxUsername}
                onChange={(e) => setRobloxUsername(e.target.value)}
                maxLength={40}
                placeholder="Tanpa @"
                className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="comic-btn rounded-full bg-[#15B853] px-6 py-2.5 text-sm font-bold text-white flex items-center gap-2"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Profil
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
