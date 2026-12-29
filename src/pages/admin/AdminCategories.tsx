import React, { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { logAdminAction } from '../../lib/audit';
import { db } from '../../lib/firebase';
import { getFirebaseErrorMessageID, slugify } from '../../lib/format';
import type { Category } from '../../types';

export function AdminCategories({
  categories,
  onRefresh,
}: {
  categories: Category[];
  onRefresh: () => void;
}) {
  const { user, role } = useAuth();
  const { showToast, confirm } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const slug = slugify(cleanName);
    if (!cleanName || !slug) {
      showToast('Masukkan nama kategori yang valid.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const ref = await addDoc(collection(db, 'categories'), {
        name: cleanName.slice(0, 80),
        slug,
        description: description.trim().slice(0, 300),
        displayOrder: categories.length,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (user && (role === 'admin' || role === 'superadmin')) {
        await logAdminAction({
          actorUid: user.uid,
          actorEmail: user.email || '',
          actorRole: role,
          action: 'CREATE_CATEGORY',
          entityType: 'category',
          entityId: ref.id,
          details: `Menambahkan kategori ${cleanName}`,
        });
      }
      setName('');
      setDescription('');
      showToast('Kategori berhasil ditambahkan!', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (cat: Category) => {
    try {
      await updateDoc(doc(db, 'categories', cat.id), {
        isActive: !cat.isActive,
        updatedAt: serverTimestamp(),
      });
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  const handleDelete = async (cat: Category) => {
    const ok = await confirm({
      title: 'Hapus Kategori?',
      message: `Hapus kategori "${cat.name}"?`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      showToast('Kategori dihapus.', 'success');
      onRefresh();
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Kategori Produk</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">Kelola kategori filter pada katalog MAINBLOX.</p>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={80}
          placeholder="Nama kategori baru"
          className="flex-1 rounded-xl border-2 border-[#0C331D] px-3.5 py-2 text-sm font-semibold"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={300}
          placeholder="Deskripsi singkat (opsional)"
          className="flex-1 rounded-xl border-2 border-[#0C331D] px-3.5 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="comic-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15B853] px-5 py-2 text-sm font-bold text-white shrink-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Tambah
        </button>
      </form>

      {categories.length === 0 ? (
        <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] p-8 text-center text-sm text-[#4A6B57]">
          Belum ada kategori.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categories.map((cat) => (
            <div key={cat.id} className="bg-white rounded-2xl border-2 border-[#0C331D] p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-[#0C331D] truncate">{cat.name}</p>
                <p className="font-mono text-[11px] text-[#4A6B57] truncate">/{cat.slug}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleActive(cat)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                    cat.isActive ? 'bg-emerald-100 border-emerald-500 text-emerald-900' : 'bg-slate-100 border-slate-400 text-slate-700'
                  }`}
                >
                  {cat.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  className="p-1.5 rounded-lg border border-rose-500 text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
