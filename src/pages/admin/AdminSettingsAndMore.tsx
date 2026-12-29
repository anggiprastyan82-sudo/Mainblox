import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Loader2, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { logAdminAction } from '../../lib/audit';
import { db } from '../../lib/firebase';
import {
  compressImageToDataUrl,
  formatDateTimeID,
  getFirebaseErrorMessageID,
  isValidSafeUrl,
} from '../../lib/format';
import type {
  ActivityLog,
  AdminMember,
  AdminRole,
  SiteBanner,
  UserProfile,
} from '../../types';

/* --- Customers --- */
export function AdminCustomers({ customers }: { customers: UserProfile[] }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Data Pelanggan</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">Daftar pelanggan terdaftar di Firestore.</p>
      </div>
      {customers.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-10 text-center text-sm text-[#4A6B57]">
          Belum ada pelanggan terdaftar.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E9FAEF] border-b-2 border-[#0C331D] font-extrabold text-[#0C331D]">
                <tr>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Roblox</th>
                  <th className="px-4 py-3">Bergabung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9FAEF]">
                {customers.map((c) => (
                  <tr key={c.uid}>
                    <td className="px-4 py-3 font-bold text-[#0C331D]">{c.fullName}</td>
                    <td className="px-4 py-3">{c.email}</td>
                    <td className="px-4 py-3 font-mono">{c.whatsapp || '-'}</td>
                    <td className="px-4 py-3">{c.robloxUsername ? `@${c.robloxUsername}` : '-'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTimeID(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* --- Homepage Banners --- */
export function AdminBanners({
  banners,
  onRefresh,
}: {
  banners: SiteBanner[];
  onRefresh: () => void;
}) {
  const { showToast, confirm } = useToast();
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImageToDataUrl(file, 900, 0.76);
      setImageUrl(dataUrl);
      showToast('Gambar banner siap.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat gambar.', 'error');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'site_content'), {
        title: title.trim().slice(0, 120),
        subtitle: subtitle.trim().slice(0, 300),
        imageUrl: imageUrl.slice(0, 500000),
        linkUrl: linkUrl.trim().slice(0, 300),
        isActive: true,
        displayOrder: banners.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setSubtitle('');
      setImageUrl('');
      setLinkUrl('');
      showToast('Banner ditambahkan!', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleBanner = async (b: SiteBanner) => {
    try {
      await updateDoc(doc(db, 'site_content', b.id), {
        isActive: !b.isActive,
        updatedAt: serverTimestamp(),
      });
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  const deleteBanner = async (b: SiteBanner) => {
    const ok = await confirm({ title: 'Hapus Banner?', message: `Hapus banner "${b.title}"?`, danger: true });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'site_content', b.id));
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Banner Homepage</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">Banner promosi tambahan di bawah hero beranda.</p>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Judul Banner"
            className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subjudul (opsional)"
            className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
          />
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Link tujuan https://... (opsional)"
            className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
          />
          <label className="comic-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6FBF7] px-3 py-2 text-xs font-bold cursor-pointer">
            <Upload className="w-4 h-4" />
            {imageUrl ? 'Ganti Gambar' : 'Upload Gambar Banner'}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="hidden" />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#15B853] px-5 py-2 text-sm font-bold text-white"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Tambah Banner
        </button>
      </form>

      {banners.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-8 text-center text-sm text-[#4A6B57]">
          Belum ada banner tambahan.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banners.map((b) => (
            <div key={b.id} className="bg-white rounded-2xl border-2 border-[#0C331D] overflow-hidden">
              {b.imageUrl && isValidSafeUrl(b.imageUrl) && (
                <img src={b.imageUrl} alt={b.title} className="w-full h-32 object-cover" />
              )}
              <div className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#0C331D] truncate">{b.title}</p>
                  <p className="text-xs text-[#4A6B57] truncate">{b.subtitle}</p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleBanner(b)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                      b.isActive ? 'bg-emerald-100 border-emerald-500 text-emerald-900' : 'bg-slate-100 border-slate-400'
                    }`}
                  >
                    {b.isActive ? 'Aktif' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBanner(b)}
                    className="p-1.5 rounded-lg border border-rose-500 text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* --- Website Branding & QRIS Settings --- */
export function AdminSettings() {
  const { user, role } = useAuth();
  const { siteSettings, paymentSettings } = useStore();
  const { showToast } = useToast();

  const [site, setSite] = useState(siteSettings);
  const [pay, setPay] = useState(paymentSettings);
  const [savingSite, setSavingSite] = useState(false);
  const [savingPay, setSavingPay] = useState(false);

  useEffect(() => {
    setSite(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    setPay(paymentSettings);
  }, [paymentSettings]);

  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImageToDataUrl(file, 800, 0.85);
      if (dataUrl.length > 550_000) throw new Error('Ukuran QRIS terlalu besar.');
      setPay((prev) => ({ ...prev, qrisImageUrl: dataUrl }));
      showToast('Gambar QRIS dimuat. Klik Simpan Pengaturan QRIS!', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat QRIS.', 'error');
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImageToDataUrl(file, 300, 0.85);
      setSite((prev) => ({ ...prev, logoUrl: dataUrl }));
      showToast('Logo dimuat. Klik Simpan Website!', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat logo.', 'error');
    }
  };

  const saveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSite(true);
    try {
      await setDoc(doc(db, 'settings', 'site'), {
        websiteName: site.websiteName.trim().slice(0, 80),
        tagline: site.tagline.trim().slice(0, 200),
        heroHeadline: site.heroHeadline.trim().slice(0, 120),
        heroDescription: site.heroDescription.trim().slice(0, 400),
        heroPill: site.heroPill.trim().slice(0, 120),
        logoUrl: site.logoUrl.slice(0, 500000),
        faviconUrl: (site.faviconUrl || '').slice(0, 200000),
        heroIllustrationUrl: (site.heroIllustrationUrl || '').slice(0, 500000),
        primaryColor: site.primaryColor || '#15B853',
        accentColor: site.accentColor || '#F9DC3B',
        footerText: site.footerText.trim().slice(0, 200),
        whatsappNumber: site.whatsappNumber.trim().slice(0, 24),
        socialLinks: site.socialLinks || {},
        termsText: site.termsText.slice(0, 4000),
        privacyText: site.privacyText.slice(0, 4000),
        updatedAt: serverTimestamp(),
      });
      if (user && (role === 'admin' || role === 'superadmin')) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: 'UPDATE_SITE_SETTINGS',
          entityType: 'settings',
          entityId: 'site',
          details: `Memperbarui pengaturan website (${site.websiteName})`,
        });
      }
      showToast('Pengaturan website tersimpan!', 'success');
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSavingSite(false);
    }
  };

  const savePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPay(true);
    try {
      await setDoc(doc(db, 'settings', 'payment'), {
        qrisEnabled: Boolean(pay.qrisEnabled),
        qrisImageUrl: (pay.qrisImageUrl || '').slice(0, 600000),
        paymentInstructions: (pay.paymentInstructions || '').slice(0, 2000),
        paymentValidityMinutes: Math.min(10080, Math.max(5, Number(pay.paymentValidityMinutes) || 60)),
        updatedAt: serverTimestamp(),
      });
      if (user && (role === 'admin' || role === 'superadmin')) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: 'UPDATE_QRIS_SETTINGS',
          entityType: 'settings',
          entityId: 'payment',
          details: `QRIS aktif: ${pay.qrisEnabled}, durasi: ${pay.paymentValidityMinutes} menit`,
        });
      }
      showToast('Pengaturan QRIS berhasil disimpan!', 'success');
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSavingPay(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Pengaturan Website &amp; QRIS</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">Semua perubahan otomatis muncul di website publik.</p>
      </div>

      {/* QRIS Configuration */}
      <form onSubmit={savePayment} className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#0C331D]">Konfigurasi Pembayaran QRIS</h2>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={pay.qrisEnabled}
              onChange={(e) => setPay({ ...pay, qrisEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#15B853]"
            />
            Aktifkan QRIS
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <div className="w-40 h-40 rounded-2xl border-2 border-[#0C331D] bg-[#F6FBF7] flex items-center justify-center overflow-hidden shrink-0">
            {pay.qrisImageUrl && isValidSafeUrl(pay.qrisImageUrl) ? (
              <img src={pay.qrisImageUrl} alt="Pratinjau QRIS" className="w-full h-full object-contain" />
            ) : (
              <span className="text-[11px] font-bold text-[#4A6B57] text-center px-2">Belum ada gambar QRIS</span>
            )}
          </div>
          <div className="flex-1 space-y-3 w-full">
            <label className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" /> Upload / Ganti Gambar QRIS
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUploadQris} className="hidden" />
            </label>
            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Masa Berlaku Tagihan (menit)</label>
              <input
                type="number"
                min={5}
                max={10080}
                value={pay.paymentValidityMinutes}
                onChange={(e) => setPay({ ...pay, paymentValidityMinutes: Number(e.target.value) })}
                className="mt-1 w-40 rounded-xl border-2 border-[#0C331D] px-3 py-1.5 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0C331D]">Instruksi Pembayaran</label>
              <textarea
                value={pay.paymentInstructions}
                onChange={(e) => setPay({ ...pay, paymentInstructions: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPay}
          className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white"
        >
          {savingPay && <Loader2 className="w-4 h-4 animate-spin" />}
          Simpan Pengaturan QRIS
        </button>
      </form>

      {/* Branding & Contact Settings */}
      <form onSubmit={saveSite} className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0C331D]">Identitas Website &amp; Kontak</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Nama Website</label>
            <input
              type="text"
              value={site.websiteName}
              onChange={(e) => setSite({ ...site, websiteName: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Nomor WhatsApp Admin (opsional)</label>
            <input
              type="tel"
              value={site.whatsappNumber}
              onChange={(e) => setSite({ ...site, whatsappNumber: e.target.value })}
              placeholder="Contoh: 081234567890"
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 font-mono text-sm"
            />
            <p className="text-[10px] text-[#4A6B57] mt-0.5">
              Tombol &ldquo;Hubungi Mainblox&rdquo; di empty state muncul hanya jika ini diisi.
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0C331D]">Tagline Kuning</label>
            <input
              type="text"
              value={site.tagline}
              onChange={(e) => setSite({ ...site, tagline: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Headline Hero</label>
            <input
              type="text"
              value={site.heroHeadline}
              onChange={(e) => setSite({ ...site, heroHeadline: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Sub-Ribbon Hero</label>
            <input
              type="text"
              value={site.heroPill}
              onChange={(e) => setSite({ ...site, heroPill: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Deskripsi Hero</label>
            <input
              type="text"
              value={site.heroDescription}
              onChange={(e) => setSite({ ...site, heroDescription: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Teks Footer</label>
            <input
              type="text"
              value={site.footerText}
              onChange={(e) => setSite({ ...site, footerText: e.target.value })}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <label className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" /> Upload Logo Kustom
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUploadLogo} className="hidden" />
            </label>
            {site.logoUrl && (
              <button
                type="button"
                onClick={() => setSite({ ...site, logoUrl: '' })}
                className="text-xs font-bold text-rose-700 hover:underline"
              >
                Gunakan Logo Default
              </button>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0C331D]">Syarat &amp; Ketentuan</label>
            <textarea
              value={site.termsText}
              onChange={(e) => setSite({ ...site, termsText: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0C331D]">Kebijakan Privasi</label>
            <textarea
              value={site.privacyText}
              onChange={(e) => setSite({ ...site, privacyText: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingSite}
          className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#0C331D] px-5 py-2.5 text-sm font-bold text-white"
        >
          {savingSite && <Loader2 className="w-4 h-4 animate-spin" />}
          Simpan Pengaturan Website
        </button>
      </form>
    </div>
  );
}

/* --- Activity Logs --- */
export function AdminLogs({ logs }: { logs: ActivityLog[] }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Log Aktivitas Admin</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">Catatan audit permanen (tidak dapat diubah atau dihapus).</p>
      </div>
      {logs.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-10 text-center text-sm text-[#4A6B57]">
          Belum ada aktivitas admin yang tercatat.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] divide-y divide-[#E9FAEF]">
          {logs.map((log) => (
            <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#0C331D]">
                  {log.action} · <span className="text-[#15B853]">{log.entityType}</span>{' '}
                  <span className="font-mono text-[#4A6B57]">{log.entityId}</span>
                </p>
                <p className="text-[#2D503B] mt-0.5">{log.details}</p>
              </div>
              <div className="sm:text-right shrink-0 text-[#4A6B57]">
                <p className="font-semibold text-[#0C331D]">{log.actorEmail} ({log.actorRole})</p>
                <p>{formatDateTimeID(log.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* --- Super Admin Management --- */
export function AdminManagement({
  admins,
  onRefresh,
}: {
  admins: AdminMember[];
  onRefresh: () => void;
}) {
  const { user, isSuperAdmin } = useAuth();
  const { showToast, confirm } = useToast();
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');
  const [saving, setSaving] = useState(false);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-10 text-center">
        <ShieldCheck className="w-10 h-10 mx-auto text-[#4A6B57]" />
        <h2 className="mt-2 font-display text-xl font-bold text-[#0C331D]">Khusus Super Admin</h2>
        <p className="mt-1 text-sm text-[#4A6B57]">
          Hanya Super Admin yang dapat menambah atau mencabut hak akses admin lain.
        </p>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = uid.trim();
    if (!/^[a-zA-Z0-9_-]{6,128}$/.test(cleanUid)) {
      showToast('Masukkan Firebase UID pengguna yang valid.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, 'admins', cleanUid), {
        uid: cleanUid,
        email: email.trim().slice(0, 160),
        displayName: displayName.trim().slice(0, 100) || email.trim(),
        role,
        permissions: role === 'superadmin' ? ['all'] : ['products', 'orders', 'payments'],
        isActive: true,
        createdBy: user?.uid || 'system',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (user) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: 'superadmin',
          action: 'ASSIGN_ADMIN',
          entityType: 'admin',
          entityId: cleanUid,
          details: `Memberikan role ${role} kepada ${email}`,
        });
      }
      setUid('');
      setEmail('');
      setDisplayName('');
      showToast('Admin berhasil ditambahkan!', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (m: AdminMember) => {
    if (m.uid === user?.uid) {
      showToast('Anda tidak dapat menghapus akses Super Admin milik sendiri.', 'warning');
      return;
    }
    const ok = await confirm({
      title: 'Cabut Hak Akses Admin?',
      message: `Cabut izin admin untuk ${m.email}?`,
      confirmLabel: 'Cabut Akses',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'admins', m.uid));
      showToast('Akses admin dicabut.', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Manajemen Admin</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">
          Kelola akses Admin &amp; Super Admin. Pengguna tidak dapat menaikkan role dirinya sendiri.
        </p>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
          required
          placeholder="Firebase User UID"
          className="rounded-xl border-2 border-[#0C331D] px-3 py-2 font-mono text-xs"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="Email Admin"
          className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          placeholder="Nama Tampilan"
          className="rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            className="flex-1 rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-bold bg-white"
          >
            <option value="admin">Admin</option>
            <option value="superadmin">Super Admin</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="comic-btn rounded-xl bg-[#15B853] px-4 py-2 text-xs font-bold text-white shrink-0"
          >
            {saving ? 'Menyimpan...' : 'Tambah'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] divide-y divide-[#E9FAEF]">
        {admins.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4A6B57]">
            Owner utama: <strong className="text-[#0C331D]">officialmainku@gmail.com</strong> (Super Admin terverifikasi).
          </p>
        ) : (
          admins.map((m) => (
            <div key={m.uid} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-[#0C331D]">{m.displayName} ({m.role})</p>
                <p className="text-[#4A6B57]">{m.email} · UID: <span className="font-mono">{m.uid}</span></p>
              </div>
              {m.uid !== user?.uid && (
                <button
                  type="button"
                  onClick={() => handleRemove(m)}
                  className="rounded-lg border border-rose-500 text-rose-700 px-3 py-1 font-bold"
                >
                  Hapus
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
