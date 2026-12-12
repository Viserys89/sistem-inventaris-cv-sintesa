import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../contexts/AuthContext';
import masterDataService from '../services/masterDataService';

const emptyProject = {
  project_code: '', project_name: '', customer_name: '', project_type: '',
  project_date: '', status: 'ongoing', notes: '',
};
const emptySupplier = { name: '', contact: '', address: '' };
const inputClass = 'w-full rounded-xl border border-[#D5E7F7] bg-white px-3 py-2.5 text-sm text-[#142D50] outline-none focus:border-[#75B9E7]';

function MasterDataPage({ type }) {
  const isProject = type === 'projects';
  const isAdmin = useAuth().user?.role === 'admin';
  const title = isProject ? 'Proyek' : 'Pemasok';
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(isProject ? emptyProject : emptySupplier);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRows = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const result = isProject
        ? await masterDataService.getProjects()
        : await masterDataService.getSuppliers();
      setRows(result.data || []);
    } catch (err) {
      setError(err.response?.data?.message || `Gagal mengambil data ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [isProject, title]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadRows(false);
  }, [loadRows]);

  const handleChange = (event) => {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (isProject) await masterDataService.createProject(form);
      else await masterDataService.createSupplier(form);
      setForm(isProject ? emptyProject : emptySupplier);
      setNotice(`${title} berhasil ditambahkan.`);
      await loadRows();
    } catch (err) {
      setError(err.response?.data?.message || `Gagal menyimpan ${title.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main key={type} className="page-enter min-h-screen bg-transparent px-4 py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1200px]">
        <Navbar />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#142D50]">Data {title}</h1>
            <p className="mt-1 text-sm text-[#718096]">Daftar {title.toLowerCase()} untuk transaksi persediaan.</p>
          </div>
          <button onClick={loadRows} className="flex items-center gap-2 rounded-xl border border-[#D5E7F7] bg-white px-4 py-2.5 text-xs font-semibold text-[#52647D] hover:bg-[#F4F8FC]">
            <RefreshCw size={14} /> Muat ulang
          </button>
        </div>

        {isAdmin && (
          <form onSubmit={handleSubmit} className="mb-6 rounded-2xl border border-[#DCEAF5] bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-bold text-[#142D50]">Tambah {title}</h2>
            {isProject ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input className={inputClass} name="project_code" value={form.project_code} onChange={handleChange} placeholder="Kode proyek *" maxLength="50" required />
                <input className={inputClass} name="project_name" value={form.project_name} onChange={handleChange} placeholder="Nama proyek *" maxLength="150" required />
                <input className={inputClass} name="customer_name" value={form.customer_name} onChange={handleChange} placeholder="Nama pelanggan" maxLength="150" />
                <input className={inputClass} name="project_type" value={form.project_type} onChange={handleChange} placeholder="Jenis proyek" maxLength="100" />
                <input className={inputClass} type="date" name="project_date" value={form.project_date} onChange={handleChange} aria-label="Tanggal proyek" />
                <select className={inputClass} name="status" value={form.status} onChange={handleChange}>
                  <option value="ongoing">Berjalan</option><option value="completed">Selesai</option><option value="paused">Ditunda</option>
                </select>
                <textarea className={`${inputClass} sm:col-span-2 lg:col-span-3`} name="notes" value={form.notes} onChange={handleChange} placeholder="Catatan (opsional)" rows="2" />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <input className={inputClass} name="name" value={form.name} onChange={handleChange} placeholder="Nama pemasok *" maxLength="150" required />
                <input className={inputClass} name="contact" value={form.contact} onChange={handleChange} placeholder="Kontak" maxLength="50" />
                <textarea className={`${inputClass} sm:col-span-2`} name="address" value={form.address} onChange={handleChange} placeholder="Alamat (opsional)" rows="2" />
              </div>
            )}
            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
            {notice && <p className="mt-3 text-xs text-emerald-700">{notice}</p>}
            <button type="submit" disabled={saving} className="mt-4 flex items-center gap-2 rounded-xl bg-[#142D50] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1C3C66] disabled:opacity-50">
              <Plus size={14} /> {saving ? 'Menyimpan...' : `Tambah ${title}`}
            </button>
          </form>
        )}

        {!isAdmin && <p className="mb-4 text-xs text-[#718096]">Data ini dikelola admin. Hubungi admin jika perlu menambahkan {title.toLowerCase()}.</p>}
        {!isAdmin && error && <p className="mb-4 text-xs text-red-600">{error}</p>}

        <section className="overflow-hidden rounded-2xl border border-[#DCEAF5] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead className="border-b border-[#EDF2F7] bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A0AF]">
                <tr>{(isProject ? ['Kode', 'Nama proyek', 'Pelanggan', 'Jenis', 'Tanggal', 'Status'] : ['Nama pemasok', 'Kontak', 'Alamat']).map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={isProject ? 6 : 3} className="py-10 text-center text-xs text-[#94A0AF]">Memuat data...</td></tr>
                  : rows.length === 0 ? <tr><td colSpan={isProject ? 6 : 3} className="py-10 text-center text-xs text-[#94A0AF]">Belum ada data {title.toLowerCase()}.</td></tr>
                    : rows.map((row) => <tr key={row.id} className="border-b border-[#EDF2F7] text-xs text-[#52647D]">
                      {isProject ? <>
                        <td className="px-4 py-3 font-semibold text-[#2463A6]">{row.project_code}</td><td className="px-4 py-3 font-medium text-[#142D50]">{row.project_name}</td><td className="px-4 py-3">{row.customer_name || '—'}</td><td className="px-4 py-3">{row.project_type || '—'}</td><td className="px-4 py-3">{row.project_date ? new Date(row.project_date).toLocaleDateString('id-ID') : '—'}</td><td className="px-4 py-3">{row.status}</td>
                      </> : <>
                        <td className="px-4 py-3 font-medium text-[#142D50]">{row.name}</td><td className="px-4 py-3">{row.contact || '—'}</td><td className="px-4 py-3">{row.address || '—'}</td>
                      </>}
                    </tr>)}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

export default MasterDataPage;
