import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, RefreshCw } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import itemService from '../services/itemService';
import stockOpnameService from '../services/stockOpnameService';

const formatNumber = (value) => Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 3 });

function StockOpnamePage() {
  const [items, setItems] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const firstPage = await itemService.getItems({ page: 1, limit: 100 });
      const data = [...(firstPage.data || [])];
      for (let page = 2; page <= (firstPage.pagination?.totalPages || 1); page += 1) {
        const nextPage = await itemService.getItems({ page, limit: 100 });
        data.push(...(nextPage.data || []));
      }
      const activeItems = data.filter((item) => item.is_active);
      setItems(activeItems);
      setEntries(Object.fromEntries(activeItems.map((item) => [String(item.id), {
        selected: true,
        physical_stock: '',
        reason: '',
      }])));
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat daftar barang.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadItems();
  }, [loadItems]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    if (!query) return items;
    return items.filter((item) => `${item.code} ${item.name}`.toLocaleLowerCase('id-ID').includes(query));
  }, [items, search]);
  const selectedItems = items.filter((item) => entries[String(item.id)]?.selected);

  const updateEntry = (itemId, patch) => {
    setEntries((previous) => ({
      ...previous,
      [String(itemId)]: { ...previous[String(itemId)], ...patch },
    }));
  };

  const toggleVisible = (selected) => {
    setEntries((previous) => {
      const next = { ...previous };
      visibleItems.forEach((item) => { next[String(item.id)] = { ...next[String(item.id)], selected }; });
      return next;
    });
  };

  const toggleAll = (selected) => {
    setEntries((previous) => {
      const next = { ...previous };
      items.forEach((item) => { next[String(item.id)] = { ...next[String(item.id)], selected }; });
      return next;
    });
  };

  const submitOpname = async (event) => {
    event.preventDefault();
    setError('');
    setResult(null);
    if (selectedItems.length === 0) {
      setError('Pilih minimal satu barang yang sudah dihitung.');
      return;
    }
    const missing = selectedItems.find((item) => {
      const value = entries[String(item.id)]?.physical_stock;
      return value === '' || !Number.isFinite(Number(value)) || Number(value) < 0
        || Math.abs(Number(value) * 1000 - Math.round(Number(value) * 1000)) > 1e-7;
    });
    if (missing) {
      setError(`Masukkan stok fisik yang valid (maksimal 3 desimal) untuk ${missing.name}.`);
      return;
    }

    setSaving(true);
    try {
      const response = await stockOpnameService.create({
        notes,
        items: selectedItems.map((item) => ({
          item_id: Number(item.id),
          physical_stock: Number(entries[String(item.id)].physical_stock),
          reason: entries[String(item.id)].reason,
        })),
      });
      setResult(response.data);
      setNotes('');
      await loadItems();
    } catch (err) {
      setError(err.response?.data?.message || 'Stock opname gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="page-enter min-h-screen bg-transparent px-4 py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1200px]">
        <Navbar />
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold text-[#142D50]">Stock Opname</h1><p className="mt-1 text-sm text-[#718096]">Catat stok fisik beberapa barang sekaligus. Selisih akan menjadi transaksi penyesuaian.</p></div>
          <button type="button" onClick={loadItems} className="flex items-center gap-2 rounded-xl border border-[#D5E7F7] bg-white px-3 py-2.5 text-xs font-semibold text-[#52647D]"><RefreshCw size={14} /> Muat ulang</button>
        </div>

        {result && <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">{result.opname_code} berhasil disimpan</p>
          <p className="mt-1">{result.counted_count} barang dihitung; {result.adjustment_count} barang disesuaikan.</p>
          <div className="mt-3 overflow-x-auto rounded-xl border border-emerald-100 bg-white"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{['Barang', 'Stok sistem', 'Stok fisik', 'Selisih', 'Alasan'].map((label) => <th key={label} className="px-3 py-2">{label}</th>)}</tr></thead><tbody>{result.items.map((item) => <tr key={item.item_id} className="border-t border-slate-100"><td className="px-3 py-2">{item.code} — {item.name}</td><td className="px-3 py-2">{formatNumber(item.system_stock)}</td><td className="px-3 py-2">{formatNumber(item.physical_stock)}</td><td className={`px-3 py-2 font-semibold ${item.difference === 0 ? 'text-slate-500' : 'text-amber-700'}`}>{item.difference > 0 ? '+' : ''}{formatNumber(item.difference)}</td><td className="px-3 py-2">{item.reason || (item.difference === 0 ? 'Tidak ada selisih' : '—')}</td></tr>)}</tbody></table></div>
          <p className="mt-2 text-xs">Laporan lengkap tersedia pada menu Laporan → Stock opname.</p>
        </section>}

        <form onSubmit={submitOpname} className="rounded-2xl border border-[#DCEAF5] bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari kode/nama barang..." className="rounded-xl border border-[#D5E7F7] px-3 py-2 text-xs" /><span className="text-xs text-[#718096]">{selectedItems.length} dari {items.length} dipilih</span></div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => toggleAll(true)} className="rounded-lg border border-[#D5E7F7] px-3 py-2 text-[11px] text-[#52647D]">Pilih semua</button><button type="button" onClick={() => toggleAll(false)} className="rounded-lg border border-[#D5E7F7] px-3 py-2 text-[11px] text-[#52647D]">Kosongkan semua</button><button type="button" onClick={() => toggleVisible(true)} className="rounded-lg border border-[#D5E7F7] px-3 py-2 text-[11px] text-[#52647D]">Pilih hasil</button><button type="button" onClick={() => toggleVisible(false)} className="rounded-lg border border-[#D5E7F7] px-3 py-2 text-[11px] text-[#52647D]">Kosongkan hasil</button></div>
          </div>
          <div className="max-h-[58vh] overflow-auto rounded-xl border border-[#E7EDF4]"><table className="w-full min-w-[900px] text-left text-xs"><thead className="sticky top-0 bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A0AF]"><tr>{['Hitung', 'Barang', 'Kategori', 'Stok sistem', 'Stok fisik', 'Alasan selisih'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>
            {loading ? <tr><td colSpan="6" className="py-10 text-center text-[#94A0AF]">Memuat barang...</td></tr> : visibleItems.length === 0 ? <tr><td colSpan="6" className="py-10 text-center text-[#94A0AF]">Tidak ada barang.</td></tr> : visibleItems.map((item) => {
              const entry = entries[String(item.id)] || { selected: false, physical_stock: '', reason: '' };
              return <tr key={item.id} className="border-t border-[#EDF2F7] text-[#52647D]"><td className="px-3 py-2"><input type="checkbox" checked={entry.selected} onChange={(event) => updateEntry(item.id, { selected: event.target.checked })} aria-label={`Hitung ${item.name}`} /></td><td className="px-3 py-2 font-medium text-[#142D50]">{item.code} — {item.name}{item.quality ? ` (${item.quality})` : ''}</td><td className="px-3 py-2">{item.parent_category_name ? `${item.parent_category_name} › ${item.category_name}` : item.category_name}</td><td className="px-3 py-2">{formatNumber(item.current_stock)} {item.unit}</td><td className="px-3 py-2"><input type="number" min="0" step="0.001" value={entry.physical_stock} onChange={(event) => updateEntry(item.id, { physical_stock: event.target.value })} disabled={!entry.selected} className="w-28 rounded-lg border border-[#D5E7F7] px-2 py-1.5 disabled:bg-slate-100" aria-label={`Stok fisik ${item.name}`} /></td><td className="px-3 py-2"><input value={entry.reason} onChange={(event) => updateEntry(item.id, { reason: event.target.value })} disabled={!entry.selected} placeholder="Opsional" className="w-48 rounded-lg border border-[#D5E7F7] px-2 py-1.5 disabled:bg-slate-100" aria-label={`Alasan selisih ${item.name}`} /></td></tr>;
            })}
          </tbody></table></div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3"><div className="min-w-[260px] flex-1"><label className="mb-1 block text-xs font-semibold text-[#52647D]">Catatan opname</label><input value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs" placeholder="Contoh: Pemeriksaan gudang Desember 2026" /></div><button type="submit" disabled={saving || loading || selectedItems.length === 0} className="flex items-center gap-2 rounded-xl bg-[#142D50] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><ClipboardCheck size={15} />{saving ? 'Menyimpan...' : `Simpan opname (${selectedItems.length})`}</button></div>
          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
        </form>
      </div>
    </main>
  );
}

export default StockOpnamePage;
