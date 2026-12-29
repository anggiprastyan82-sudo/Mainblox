import React, { useState } from 'react';
import {
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Crown, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { logAdminAction } from '../../lib/audit';
import { db } from '../../lib/firebase';
import {
  compressImageToDataUrl,
  formatRupiah,
  getFirebaseErrorMessageID,
  isValidSafeUrl,
  PRODUCT_TYPE_LABELS,
} from '../../lib/format';
import type { Category, Product, ProductType } from '../../types';
import { RobuxHexIcon } from '../../components/MainbloxArtwork';

interface AdminProductsProps {
  products: Product[];
  costPrices: Record<string, number>;
  categories: Category[];
  onRefresh: () => void;
}

interface ProductForm {
  name: string;
  description: string;
  imageUrl: string;
  costPrice: string;
  price: string;
  categoryId: string;
  productType: ProductType;
  terms: string;
  isFeatured: boolean;
  displayOrder: string;
  isActive: boolean;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  description: '',
  imageUrl: '',
  costPrice: '',
  price: '',
  categoryId: '',
  productType: 'username',
  terms: '',
  isFeatured: false,
  displayOrder: '0',
  isActive: false, // CRITICAL: New products default to inactive DRAFT!
};

export function AdminProducts({ products, costPrices, categories, onRefresh }: AdminProductsProps) {
  const { user, role } = useAuth();
  const { showToast, confirm } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, displayOrder: String(products.length) });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description || '',
      imageUrl: p.imageUrl || '',
      costPrice: costPrices[p.id] !== undefined ? String(costPrices[p.id]) : '',
      price: String(p.price),
      categoryId: p.categoryId || '',
      productType: p.productType,
      terms: p.terms || '',
      isFeatured: p.isFeatured,
      displayOrder: String(p.displayOrder),
      isActive: p.isActive,
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const { dataUrl } = await compressImageToDataUrl(file, 600, 0.78);
      if (dataUrl.length > 480_000) {
        throw new Error('Gambar terlalu besar setelah kompresi. Gunakan gambar lebih kecil.');
      }
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      showToast('Gambar produk siap disimpan.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses gambar.', 'error');
    } finally {
      setCompressing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const costPrice = form.costPrice.trim() === '' ? 0 : Number(form.costPrice);
    const price = Number(form.price);
    const displayOrder = Math.max(0, Number(form.displayOrder) || 0);

    if (name.length < 2) {
      showToast('Nama produk minimal 2 karakter.', 'warning');
      return;
    }
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      showToast('Harga modal harus berupa angka 0 atau lebih.', 'warning');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      showToast('Harga jual harus lebih dari 0.', 'warning');
      return;
    }

    const cat = categories.find((c) => c.id === form.categoryId);

    setSaving(true);
    try {
      const baseData = {
        name: name.slice(0, 120),
        description: form.description.trim().slice(0, 2000),
        imageUrl: form.imageUrl.trim().slice(0, 500000),
        robuxAmount: editing ? Math.max(0, Math.round(editing.robuxAmount || 0)) : 0,
        price: Math.round(price),
        categoryId: cat?.id || '',
        categoryName: cat?.name || '',
        productType: form.productType,
        terms: form.terms.trim().slice(0, 2000),
        isFeatured: form.isFeatured,
        displayOrder,
        // Force new products to be saved as inactive draft unless explicitly editing
        isActive: editing ? form.isActive : false,
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      if (editing) {
        batch.update(doc(db, 'products', editing.id), baseData);
        batch.set(doc(db, 'product_costs', editing.id), {
          costPrice: Math.round(costPrice),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        if (user && (role === 'admin' || role === 'superadmin')) {
          await logAdminAction({
            actorUid: user.uid,
            actorEmail: user.email || '',
            actorRole: role,
            action: 'EDIT_PRODUCT',
            entityType: 'product',
            entityId: editing.id,
            details: `Memperbarui produk ${baseData.name} (Modal: ${formatRupiah(costPrice)}, Jual: ${formatRupiah(baseData.price)}, aktif: ${baseData.isActive})`,
          });
        }
        showToast('Produk berhasil diperbarui!', 'success');
      } else {
        const newRef = doc(collection(db, 'products'));
        batch.set(newRef, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'product_costs', newRef.id), {
          costPrice: Math.round(costPrice),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        if (user && (role === 'admin' || role === 'superadmin')) {
          await logAdminAction({
            actorUid: user.uid,
            actorEmail: user.email || '',
            actorRole: role,
            action: 'CREATE_PRODUCT_DRAFT',
            entityType: 'product',
            entityId: newRef.id,
            details: `Membuat draft produk ${baseData.name} (Modal: ${formatRupiah(costPrice)}, Jual: ${formatRupiah(baseData.price)})`,
          });
        }
        showToast('Produk disimpan sebagai Draft (nonaktif). Klik Publish untuk menampilkan di beranda!', 'info');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: Product) => {
    try {
      const next = !p.isActive;
      await updateDoc(doc(db, 'products', p.id), {
        isActive: next,
        updatedAt: serverTimestamp(),
      });
      if (user && (role === 'admin' || role === 'superadmin')) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: next ? 'PUBLISH_PRODUCT' : 'UNPUBLISH_PRODUCT',
          entityType: 'product',
          entityId: p.id,
          details: `${next ? 'Mengaktifkan' : 'Menonaktifkan'} produk ${p.name}`,
        });
      }
      showToast(next ? `${p.name} sekarang tampil di beranda!` : `${p.name} disembunyikan.`, 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  const toggleFeatured = async (p: Product) => {
    try {
      await updateDoc(doc(db, 'products', p.id), {
        isFeatured: !p.isFeatured,
        updatedAt: serverTimestamp(),
      });
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  const handleDelete = async (p: Product) => {
    const ok = await confirm({
      title: 'Hapus Produk?',
      message: `Produk "${p.name}" akan dihapus permanen. Jika ini produk aktif terakhir, beranda otomatis kembali ke tampilan "Produk Segera Hadir!".`,
      confirmLabel: 'Hapus Permanen',
      danger: true,
    });
    if (!ok) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'products', p.id));
      batch.delete(doc(db, 'product_costs', p.id));
      await batch.commit();
      if (user && (role === 'admin' || role === 'superadmin')) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: 'DELETE_PRODUCT',
          entityType: 'product',
          entityId: p.id,
          details: `Menghapus produk ${p.name}`,
        });
      }
      showToast('Produk dihapus.', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Manajemen Produk</h1>
          <p className="text-xs sm:text-sm text-[#4A6B57]">
            Produk baru selalu dibuat sebagai Draft (nonaktif) hingga Anda mempublikasikannya.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="comic-btn inline-flex items-center gap-1.5 rounded-full bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Produk
        </button>
      </div>

      {products.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-10 text-center">
          <p className="font-display text-xl font-bold text-[#0C331D]">Belum Ada Produk</p>
          <p className="mt-1 text-sm text-[#4A6B57]">
            Halaman beranda publik saat ini menampilkan status &ldquo;Produk Segera Hadir!&rdquo;. Klik &ldquo;Tambah Produk&rdquo; untuk memulai.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#E9FAEF] border-b-2 border-[#0C331D] text-xs font-extrabold text-[#0C331D]">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Harga Modal</th>
                  <th className="px-4 py-3">Harga Jual</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9FAEF]">
                {products.map((p) => {
                  const modal = costPrices[p.id];
                  const profit = typeof modal === 'number' && modal > 0 ? p.price - modal : null;
                  return (
                  <tr key={p.id} className="hover:bg-[#F6FBF7]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[180px]">
                        <div className="w-10 h-10 rounded-xl bg-[#EFFBF2] border border-[#0C331D] flex items-center justify-center overflow-hidden shrink-0">
                          {p.imageUrl && isValidSafeUrl(p.imageUrl) ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-contain" />
                          ) : (
                            <RobuxHexIcon className="w-7 h-7" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0C331D] truncate">{p.name}</p>
                          <p className="text-[11px] text-[#4A6B57] truncate">
                            {p.categoryName || 'Tanpa kategori'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#2D503B] whitespace-nowrap">
                      {PRODUCT_TYPE_LABELS[p.productType]}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums whitespace-nowrap text-[#2D503B]">
                      {typeof modal === 'number' ? formatRupiah(modal) : '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-mono text-xs font-extrabold text-[#15B853] tabular-nums">
                        {formatRupiah(p.price)}
                      </p>
                      {profit !== null && (
                        <p className={`font-mono text-[10px] font-bold tabular-nums ${profit >= 0 ? 'text-[#2D503B]' : 'text-rose-700'}`}>
                          {profit >= 0 ? `+${formatRupiah(profit)}` : formatRupiah(profit)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{p.displayOrder}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          p.isActive
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-500'
                            : 'bg-slate-100 text-slate-700 border-slate-400'
                        }`}
                      >
                        {p.isActive ? 'Aktif' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleActive(p)}
                          title={p.isActive ? 'Nonaktifkan' : 'Publish / Aktifkan'}
                          className={`inline-flex items-center gap-1 rounded-lg border-2 border-[#0C331D] px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            p.isActive ? 'bg-white text-[#0C331D]' : 'bg-[#15B853] text-white'
                          }`}
                        >
                          {p.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {p.isActive ? 'Draft' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFeatured(p)}
                          title="Tandai Best Seller"
                          className={`p-1.5 rounded-lg border-2 border-[#0C331D] cursor-pointer ${
                            p.isFeatured ? 'bg-[#F9DC3B] text-[#0C331D]' : 'bg-white text-[#6A8273]'
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Edit"
                          className="p-1.5 rounded-lg border-2 border-[#0C331D] bg-white text-[#0C331D] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          title="Hapus"
                          className="p-1.5 rounded-lg border-2 border-rose-600 bg-rose-50 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
      )}

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C331D]/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl bg-white comic-card rounded-3xl p-5 sm:p-6 my-auto max-h-[92vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#E9FAEF]">
              <h2 className="font-display text-xl font-bold text-[#0C331D]">
                {editing ? 'Edit Produk' : 'Tambah Produk Baru (Draft)'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-full border-2 border-[#0C331D] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0C331D]">Nama Produk *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  maxLength={120}
                  placeholder="Contoh: 100 Robux"
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">Harga Modal (Rp) *</label>
                <input
                  type="number"
                  min={0}
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                  required
                  placeholder="Contoh: 10000"
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 font-mono text-sm font-bold"
                />
                <p className="mt-0.5 text-[10px] font-medium text-[#4A6B57]">
                  Hanya terlihat oleh Admin / Super Admin.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">Harga Jual (Rp) *</label>
                <input
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                  placeholder="Contoh: 14200"
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 font-mono text-sm font-bold"
                />
                {form.costPrice !== '' && form.price !== '' && Number.isFinite(Number(form.price) - Number(form.costPrice)) && (
                  <p className={`mt-0.5 font-mono text-[10px] font-bold tabular-nums ${Number(form.price) - Number(form.costPrice) >= 0 ? 'text-[#15B853]' : 'text-rose-700'}`}>
                    Estimasi laba: {formatRupiah(Number(form.price) - Number(form.costPrice))}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">Tipe Produk *</label>
                <select
                  value={form.productType}
                  onChange={(e) => setForm({ ...form, productType: e.target.value as ProductType })}
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold bg-white"
                >
                  <option value="username">Robux via Username</option>
                  <option value="gamepass">Robux via Gamepass</option>
                  <option value="login">Robux via Login (Manual)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">Kategori</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold bg-white"
                >
                  <option value="">Tanpa Kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C331D]">Urutan Tampil</label>
                <input
                  type="number"
                  min={0}
                  value={form.displayOrder}
                  onChange={(e) => setForm({ ...form, displayOrder: e.target.value })}
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 font-mono text-sm"
                />
              </div>

              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs font-bold text-[#0C331D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="w-4 h-4 accent-[#15B853]"
                  />
                  Tandai Best Seller / Unggulan
                </label>
                {editing && (
                  <label className="flex items-center gap-2 text-xs font-bold text-[#0C331D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="w-4 h-4 accent-[#15B853]"
                    />
                    Aktif (tampil publik di beranda)
                  </label>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0C331D]">
                  Gambar Produk (opsional — default ikon Robux emas)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <label className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold cursor-pointer">
                    {compressing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Upload Gambar
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <input
                    type="url"
                    value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="atau tempel URL https://..."
                    className="flex-1 rounded-xl border-2 border-[#0C331D] px-3 py-2 text-xs"
                  />
                  {form.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: '' })}
                      className="text-xs font-bold text-rose-700 hover:underline"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0C331D]">Deskripsi</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  maxLength={2000}
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0C331D]">Syarat &amp; Ketentuan Produk</label>
                <textarea
                  value={form.terms}
                  onChange={(e) => setForm({ ...form, terms: e.target.value })}
                  rows={2}
                  maxLength={2000}
                  className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {!editing && (
              <p className="rounded-xl bg-[#FFF8D6] border border-[#0C331D] px-3 py-2 text-xs font-semibold text-[#4A3B00]">
                Produk baru akan disimpan sebagai <strong>Draft (Nonaktif)</strong> secara default. Setelah tersimpan, klik tombol <strong>Publish</strong> agar muncul di beranda.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="comic-btn rounded-xl bg-white px-4 py-2 text-sm font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="comic-btn inline-flex items-center gap-1.5 rounded-xl bg-[#15B853] px-5 py-2 text-sm font-bold text-white cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing ? 'Simpan Perubahan' : 'Simpan Draft'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
