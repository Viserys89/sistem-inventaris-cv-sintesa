import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../contexts/AuthContext';
import categoryService from '../services/categoryService';

const blankForm = { category_name: '', description: '', parent_id: '' };
const fieldClass = 'w-full rounded-xl border border-[#D5E7F7] bg-white px-3 py-2.5 text-sm text-[#142D50] outline-none focus:border-[#75B9E7]';

function CategoriesPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const parents = categories.filter((category) => !category.parent_id);

  const loadCategories = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const response = await categoryService.getAll();
      setCategories(response.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengambil kategori.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadCategories(false);
  }, [loadCategories]);

  const resetForm = () => {
    setForm(blankForm);
    setEditingId(null);
  };

  const editCategory = (category) => {
    setForm({
      category_name: category.category_name,
      description: category.description || '',
      parent_id: category.parent_id ? String(category.parent_id) : '',
    });
    setEditingId(category.id);
    setError('');
    setNotice('');
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const payload = { ...form, parent_id: form.parent_id || null };
    try {
      if (editingId) await categoryService.update(editingId, payload);
      else await categoryService.create(payload);
      setNotice(editingId ? 'Kategori berhasil diperbarui.' : 'Kategori berhasil ditambahkan.');
      resetForm();
      await loadCategories();
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menyimpan kategori.');
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Hapus kategori "${category.category_name}"?`)) return;
    setError('');
    setNotice('');
    try {
      await categoryService.remove(category.id);
      setNotice('Kategori berhasil dihapus.');
      if (editingId === category.id) resetForm();
      await loadCategories();
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus kategori.');
    }
  };

  return (
    <main className="page-enter min-h-screen bg-transparent px-4 py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1200px]">
        <Navbar />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold text-[#142D50]">Kategori Barang</h1><p className="mt-1 text-sm text-[#718096]">Kelola kategori dan subkategori inventaris.</p></div>
          <button onClick={() => loadCategories()} className="flex items-center gap-2 rounded-xl border border-[#D5E7F7] bg-white px-4 py-2.5 text-xs font-semibold text-[#52647D]"><RefreshCw size={14} /> Muat ulang</button>
        </div>

        {isAdmin ? (
          <form onSubmit={submitForm} className="mb-6 rounded-2xl border border-[#DCEAF5] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold text-[#142D50]">{editingId ? 'Edit Kategori' : 'Tambah Kategori'}</h2>{editingId && <button type="button" onClick={resetForm} className="rounded-lg p-1 text-[#718096] hover:bg-slate-100" aria-label="Batal edit"><X size={16} /></button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={fieldClass} name="category_name" value={form.category_name} onChange={(e) => setForm({ ...form, category_name: e.target.value })} placeholder="Nama kategori *" maxLength="100" required />
              <select className={fieldClass} name="parent_id" value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
                <option value="">Kategori induk (kosong = kategori utama)</option>
                {parents.filter((category) => String(category.id) !== String(editingId)).map((parent) => <option key={parent.id} value={parent.id}>{parent.category_name}</option>)}
              </select>
              <textarea className={`${fieldClass} sm:col-span-2`} name="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Deskripsi (opsional)" rows="2" />
            </div>
            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}{notice && <p className="mt-3 text-xs text-emerald-700">{notice}</p>}
            <button disabled={saving} className="mt-4 flex items-center gap-2 rounded-xl bg-[#142D50] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Plus size={14} />{saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah Kategori'}</button>
          </form>
        ) : <p className="mb-4 text-xs text-[#718096]">Kategori dikelola admin.</p>}

        {!isAdmin && error && <p className="mb-4 text-xs text-red-600">{error}</p>}
        <section className="overflow-hidden rounded-2xl border border-[#DCEAF5] bg-white shadow-sm">
          <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left">
            <thead className="border-b border-[#EDF2F7] bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A0AF]"><tr><th className="px-4 py-3">Nama Kategori</th><th className="px-4 py-3">Induk</th><th className="px-4 py-3">Deskripsi</th>{isAdmin && <th className="px-4 py-3">Aksi</th>}</tr></thead>
            <tbody>{loading ? <tr><td colSpan={isAdmin ? 4 : 3} className="py-10 text-center text-xs text-[#94A0AF]">Memuat kategori...</td></tr>
              : categories.length === 0 ? <tr><td colSpan={isAdmin ? 4 : 3} className="py-10 text-center text-xs text-[#94A0AF]">Belum ada kategori.</td></tr>
                : categories.map((category) => <tr key={category.id} className="border-b border-[#EDF2F7] text-xs text-[#52647D]">
                  <td className="px-4 py-3 font-medium text-[#142D50]">{category.category_name}</td><td className="px-4 py-3">{category.parent_name || '—'}</td><td className="px-4 py-3">{category.description || '—'}</td>
                  {isAdmin && <td className="px-4 py-3"><div className="flex gap-2"><button type="button" onClick={() => editCategory(category)} className="flex items-center gap-1 text-[#2463A6]"><Pencil size={13} /> Edit</button><button type="button" onClick={() => deleteCategory(category)} className="flex items-center gap-1 text-red-600"><Trash2 size={13} /> Hapus</button></div></td>}
                </tr>)}</tbody>
          </table></div>
        </section>
      </div>
    </main>
  );
}

export default CategoriesPage;
