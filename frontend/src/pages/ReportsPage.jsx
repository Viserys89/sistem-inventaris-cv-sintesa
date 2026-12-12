import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import itemService from '../services/itemService';
import masterDataService from '../services/masterDataService';
import reportService from '../services/reportService';
import { downloadExcelReport } from '../utils/excelExport';

const REPORT_OPTIONS = [
  ['stock', 'Stok barang saat ini'],
  ['incoming', 'Barang masuk'],
  ['outgoing', 'Barang keluar'],
  ['project-usage', 'Pemakaian bahan per proyek'],
  ['low-stock', 'Stok hampir habis'],
  ['adjustments', 'Penyesuaian stok'],
  ['purchase-history', 'Riwayat harga beli'],
  ['sales', 'Barang terjual'],
  ['stock-opname', 'Hasil stock opname'],
];

const COLUMNS = {
  stock: [['code', 'Kode'], ['name', 'Nama barang'], ['parent_category', 'Kategori induk'], ['category_name', 'Kategori'], ['quality', 'Kualitas'], ['unit', 'Satuan'], ['current_stock', 'Stok'], ['min_stock', 'Stok minimum'], ['stock_status', 'Status']],
  'low-stock': [['code', 'Kode'], ['name', 'Nama barang'], ['category_name', 'Kategori'], ['quality', 'Kualitas'], ['current_stock', 'Stok'], ['min_stock', 'Stok minimum'], ['unit', 'Satuan']],
  incoming: [['transaction_date', 'Tanggal'], ['transaction_code', 'Kode transaksi'], ['transaction_type', 'Jenis'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['category_name', 'Kategori'], ['quantity', 'Jumlah'], ['unit', 'Satuan'], ['unit_price', 'Harga satuan'], ['supplier_name', 'Pemasok'], ['recorded_by', 'Dicatat oleh']],
  outgoing: [['transaction_date', 'Tanggal'], ['transaction_code', 'Kode transaksi'], ['transaction_type', 'Jenis'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['category_name', 'Kategori'], ['quantity', 'Jumlah'], ['unit', 'Satuan'], ['project_code', 'Kode proyek'], ['project_name', 'Proyek'], ['recorded_by', 'Dicatat oleh']],
  'project-usage': [['transaction_date', 'Tanggal'], ['project_code', 'Kode proyek'], ['project_name', 'Nama proyek'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['category_name', 'Kategori'], ['quantity', 'Jumlah'], ['unit', 'Satuan'], ['recorded_by', 'Dicatat oleh']],
  adjustments: [['transaction_date', 'Tanggal'], ['transaction_code', 'Kode transaksi'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['system_stock', 'Stok sistem'], ['physical_stock', 'Stok fisik'], ['difference', 'Selisih'], ['reason', 'Alasan'], ['recorded_by', 'Dicatat oleh']],
  'purchase-history': [['transaction_date', 'Tanggal'], ['transaction_code', 'Kode transaksi'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['quality', 'Kualitas'], ['quantity', 'Jumlah'], ['unit', 'Satuan'], ['unit_price', 'Harga beli per transaksi'], ['supplier_name', 'Pemasok']],
  sales: [['transaction_date', 'Tanggal'], ['transaction_code', 'Kode transaksi'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['quantity', 'Jumlah terjual'], ['unit', 'Satuan'], ['unit_price', 'Harga satuan'], ['project_code', 'Kode proyek'], ['project_name', 'Nama proyek']],
  'stock-opname': [['transaction_date', 'Tanggal opname'], ['opname_code', 'Kode opname'], ['item_code', 'Kode barang'], ['item_name', 'Nama barang'], ['category_name', 'Kategori'], ['system_stock', 'Stok sistem'], ['physical_stock', 'Stok fisik'], ['difference', 'Selisih'], ['unit', 'Satuan'], ['reason', 'Alasan'], ['recorded_by', 'Dicatat oleh']],
};

const isTransactionReport = (type) => !['stock', 'low-stock'].includes(type);
const formatValue = (key, value) => {
  if (value == null || value === '') return '—';
  if (key === 'transaction_date') return new Date(value).toLocaleDateString('id-ID');
  if (['quantity', 'current_stock', 'min_stock', 'system_stock', 'physical_stock', 'difference', 'unit_price'].includes(key)) {
    return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 3 });
  }
  return String(value);
};
function ReportsPage() {
  const [type, setType] = useState('stock');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [project, setProject] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categories, setCategories] = useState([]);
  const [projects, setProjects] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadFilters = useCallback(async () => {
    const [categoryResult, projectResult] = await Promise.allSettled([
      itemService.getCategories(), masterDataService.getProjects(),
    ]);
    if (categoryResult.status === 'fulfilled') setCategories(categoryResult.value.data || []);
    if (projectResult.status === 'fulfilled') setProjects(projectResult.value.data || []);
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await reportService.get(type, {
        search,
        category,
        project: ['outgoing', 'project-usage', 'sales'].includes(type) ? project : '',
        start_date: startDate,
        end_date: endDate,
      });
      setRows(result.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengambil laporan.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [type, search, category, project, startDate, endDate]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadFilters();
  }, [loadFilters]);
  useEffect(() => {
    const timer = window.setTimeout(loadReport, 250);
    return () => window.clearTimeout(timer);
  }, [loadReport]);

  const downloadExcel = () => {
    const reportTitle = REPORT_OPTIONS.find(([value]) => value === type)?.[1] || 'Laporan Persediaan';
    const filterLabels = [
      search ? `Pencarian: ${search}` : '',
      category ? `Kategori: ${categories.find((item) => String(item.id) === String(category))?.full_name || categories.find((item) => String(item.id) === String(category))?.category_name || category}` : '',
      project ? `Proyek: ${projects.find((item) => String(item.id) === String(project))?.project_code || project} - ${projects.find((item) => String(item.id) === String(project))?.project_name || ''}` : '',
      startDate || endDate ? `Periode: ${startDate || 'awal'} s.d. ${endDate || 'sekarang'}` : '',
    ].filter(Boolean);
    const metadata = `Diekspor ${new Date().toLocaleString('id-ID')}${filterLabels.length ? ` | ${filterLabels.join(' | ')}` : ' | Tanpa filter tambahan'}`;
    downloadExcelReport({
      fileName: `laporan-${type}-${new Date().toISOString().slice(0, 10)}.xlsx`,
      title: reportTitle,
      columns: COLUMNS[type],
      rows,
      metadata,
    });
  };

  const showDates = isTransactionReport(type);
  const showProject = ['outgoing', 'project-usage', 'sales'].includes(type);

  return (
    <main className="page-enter min-h-screen bg-transparent px-4 py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold text-[#142D50]">Laporan Persediaan</h1><p className="mt-1 text-sm text-[#718096]">Pilih laporan dan gunakan filter untuk meninjau data inventaris.</p></div>
          <div className="flex gap-2">
            <button type="button" onClick={loadReport} className="flex items-center gap-2 rounded-xl border border-[#D5E7F7] bg-white px-3 py-2.5 text-xs font-semibold text-[#52647D]"><RefreshCw size={14} /> Muat ulang</button>
            <button type="button" onClick={downloadExcel} disabled={!rows.length || loading} className="flex items-center gap-2 rounded-xl bg-[#142D50] px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40"><Download size={14} /> Ekspor Excel (.xlsx)</button>
          </div>
        </div>
        <section className="reports-filter-grid mb-5 grid min-w-0 gap-3 rounded-2xl border border-[#DCEAF5] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <select className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs text-[#142D50]" value={type} onChange={(event) => { setType(event.target.value); setProject(''); }}>{REPORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <input className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari barang atau kode..." />
          <select className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs text-[#142D50]" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Semua kategori</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.full_name || item.category_name}</option>)}</select>
          {showProject && <select className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs text-[#142D50]" value={project} onChange={(event) => setProject(event.target.value)}><option value="">Semua proyek</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.project_code} - {item.project_name}</option>)}</select>}
          {showDates && <><input className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} aria-label="Tanggal mulai" /><input className="reports-filter-control w-full min-w-0 rounded-xl border border-[#D5E7F7] px-3 py-2.5 text-xs" type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} aria-label="Tanggal akhir" /></>}
        </section>
        <section className="overflow-hidden rounded-2xl border border-[#DCEAF5] bg-white shadow-sm">
          <div className="flex justify-between border-b border-[#EDF2F7] px-4 py-3 text-xs"><span className="font-semibold text-[#142D50]">{REPORT_OPTIONS.find(([value]) => value === type)?.[1]}</span><span className="text-[#718096]">{loading ? 'Memuat...' : `${rows.length} baris${rows.length === 5000 ? ' (batas 5.000 baris)' : ''}`}</span></div>
          {error ? <p className="p-6 text-sm text-red-600">{error}</p> : <div className="max-h-[65vh] overflow-auto"><table className="w-full min-w-[850px] text-left text-xs"><thead className="sticky top-0 bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A0AF]"><tr>{COLUMNS[type].map(([key, label]) => <th key={key} className="px-3 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>
            {loading ? <tr><td colSpan={COLUMNS[type].length} className="py-12 text-center text-[#94A0AF]">Memuat laporan...</td></tr> : rows.length === 0 ? <tr><td colSpan={COLUMNS[type].length} className="py-12 text-center text-[#94A0AF]">Tidak ada data untuk filter ini.</td></tr> : rows.map((row, rowIndex) => <tr key={`${row.transaction_code || row.code || rowIndex}-${row.item_code || ''}`} className="border-t border-[#EDF2F7] text-[#52647D]">{COLUMNS[type].map(([key]) => <td key={key} className="whitespace-nowrap px-3 py-3">{formatValue(key, row[key])}</td>)}</tr>)}
          </tbody></table></div>}
        </section>
        <p className="mt-3 text-[11px] text-[#8290A5]">File Excel menyertakan judul laporan, filter aktif, header tabel, filter kolom, dan format angka. Hasil dibatasi hingga 5.000 baris per permintaan.</p>
      </div>
    </main>
  );
}

export default ReportsPage;
