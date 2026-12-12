import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import readExcelFile from 'read-excel-file/browser';
import api from '../../services/api';

const normalizedHeader = (value) => String(value ?? '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
const isBlankRow = (row) => row.every((value) => value == null || String(value).trim() === '');

const parseNumber = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const text = String(value ?? '').trim().replace(/\s/g, '');
  if (!text) return NaN;
  if (text.includes(',') && text.includes('.')) return Number(text.replace(/\./g, '').replace(',', '.'));
  if (text.includes(',')) return Number(text.replace(',', '.'));
  return Number(text);
};

function downloadTemplate() {
  const headers = ['Kategori', 'Nama Barang', 'Jumlah Stok', 'Satuan', 'Keterangan', 'Stok Minimum', 'Kualitas', 'Harga Beli', 'Harga Jual'];
  const blob = new Blob([`\uFEFF${headers.join(',')}\r\n`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'template-impor-stok-awal.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseCsv(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delimiter = [';', ',', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && quoted && text[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(value); value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(value); rows.push(row); row = []; value = '';
    } else {
      value += char;
    }
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  return rows;
}

function OpeningBalanceImportModal({ categories, onClose, onSuccess }) {
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [closeAfterSuccess, setCloseAfterSuccess] = useState(false);

  const parseFile = async (file) => {
    setError('');
    setSuccess('');
    setRows([]);
    setFileName(file.name);
    setLoading(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Ukuran file maksimal 10 MB.');
      const isCsv = file.name.toLocaleLowerCase('id-ID').endsWith('.csv');
      const sheets = isCsv
        ? [{ sheet: file.name, data: parseCsv((await file.text()).replace(/^\uFEFF/, '')) }]
        : file.name.toLocaleLowerCase('id-ID').endsWith('.xlsx')
          ? await readExcelFile(file)
          : (() => { throw new Error('Gunakan file .xlsx atau .csv. Simpan file .xls lama sebagai .xlsx terlebih dahulu.'); })();
      let parsedRows = null;
      let headerRowIndex = -1;
      let sheetName = '';

      for (const candidate of sheets) {
        const candidateName = candidate.sheet;
        const matrix = candidate.data;
        const index = matrix.findIndex((row) => {
          const headers = row.map(normalizedHeader);
          return headers.some((header) => ['nama barang', 'nama item'].includes(header))
            && headers.some((header) => ['jumlah stok', 'stok', 'quantity', 'jumlah'].includes(header));
        });
        if (index >= 0) {
          parsedRows = matrix;
          headerRowIndex = index;
          sheetName = candidateName;
          break;
        }
      }

      if (!parsedRows) throw new Error('Header tidak ditemukan. Gunakan template atau pastikan ada kolom Nama Barang dan Jumlah Stok.');
      const headers = parsedRows[headerRowIndex].map(normalizedHeader);
      const findColumn = (...aliases) => headers.findIndex((header) => aliases.includes(header));
      const columns = {
        category: findColumn('kategori', 'category', 'nama kategori'),
        name: findColumn('nama barang', 'nama item'),
        quantity: findColumn('jumlah stok', 'stok', 'quantity', 'jumlah'),
        unit: findColumn('satuan', 'unit'),
        description: findColumn('keterangan', 'deskripsi', 'description'),
        minStock: findColumn('stok minimum', 'minimum stok', 'min stock'),
        quality: findColumn('kualitas', 'quality'),
        purchasePrice: findColumn('harga beli', 'purchase price'),
        sellingPrice: findColumn('harga jual', 'selling price'),
      };
      if (columns.name < 0 || columns.quantity < 0 || columns.category < 0 || columns.unit < 0) {
        throw new Error('Kolom wajib: Kategori, Nama Barang, Jumlah Stok, dan Satuan.');
      }

      const categoryByName = new Map(categories.map((category) => [normalizedHeader(category.category_name), category]));
      const output = [];
      let currentCategory = '';
      const duplicateKeys = new Set();
      parsedRows.slice(headerRowIndex + 1).forEach((cells, offset) => {
        if (isBlankRow(cells)) return;
        const sourceRow = headerRowIndex + offset + 2;
        const rowCategory = String(cells[columns.category] ?? '').trim();
        if (rowCategory) currentCategory = rowCategory;
        const name = String(cells[columns.name] ?? '').trim();
        const unit = String(cells[columns.unit] ?? '').trim();
        const quantity = parseNumber(cells[columns.quantity]);
        const minRaw = columns.minStock < 0 || cells[columns.minStock] == null || cells[columns.minStock] === '' ? 0 : parseNumber(cells[columns.minStock]);
        const category = categoryByName.get(normalizedHeader(currentCategory));
        const quality = columns.quality < 0 ? '' : String(cells[columns.quality] ?? '').trim();
        const errors = [];
        if (/^0+$/.test(unit)) errors.push('Satuan tidak valid; ganti dengan satuan barang');
        if (!name) errors.push('Nama barang kosong');
        if (!category) errors.push(`Kategori "${currentCategory || '(kosong)'}" belum ada di sistem`);
        if (!unit) errors.push('Satuan kosong');
        if (!Number.isFinite(quantity) || quantity < 0 || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 1e-7) errors.push('Jumlah stok harus ≥ 0 dan maksimal 3 desimal');
        if (!Number.isFinite(minRaw) || minRaw < 0 || Math.abs(minRaw * 1000 - Math.round(minRaw * 1000)) > 1e-7) errors.push('Stok minimum harus ≥ 0 dan maksimal 3 desimal');
        const duplicateKey = `${category?.id ?? currentCategory}:${name.toLocaleLowerCase('id-ID')}:${quality.toLocaleLowerCase('id-ID')}`;
        if (name && duplicateKeys.has(duplicateKey)) errors.push('Nama barang ganda pada kategori yang sama');
        if (name) duplicateKeys.add(duplicateKey);
        const readOptionalNumber = (column) => {
          if (column < 0 || cells[column] == null || cells[column] === '') return null;
          const value = parseNumber(cells[column]);
          if (!Number.isFinite(value) || value < 0) errors.push('Harga harus berupa angka ≥ 0');
          return Number.isFinite(value) && value >= 0 ? value : null;
        };
        const purchasePrice = readOptionalNumber(columns.purchasePrice);
        const sellingPrice = readOptionalNumber(columns.sellingPrice);
        output.push({
          sourceRow,
          name,
          category_id: category ? Number(category.id) : null,
          category_name: category?.category_name ?? currentCategory,
          unit,
          quantity,
          min_stock: Number.isFinite(minRaw) ? minRaw : 0,
          description: columns.description < 0 ? '' : String(cells[columns.description] ?? '').trim(),
          quality,
          purchase_price: purchasePrice,
          selling_price: sellingPrice,
          errors,
        });
      });
      if (output.length === 0) throw new Error(`Tidak ada baris barang yang ditemukan pada sheet "${sheetName}".`);
      if (output.length > 2000) throw new Error('Maksimal 2.000 baris barang per impor. Pecah file menjadi beberapa bagian.');
      setRows(output);
    } catch (err) {
      setError(err.message || 'File tidak dapat dibaca.');
    } finally {
      setLoading(false);
    }
  };

  const invalidCount = rows.filter((row) => row.errors.length > 0).length;

  const handleImport = async () => {
    setImporting(true);
    setError('');
    try {
      const response = await api.post('/imports/opening-balance', {
        source_name: fileName,
        items: rows.map((row) => ({
          name: row.name,
          category_id: row.category_id,
          unit: row.unit,
          quantity: row.quantity,
          min_stock: row.min_stock,
          quality: row.quality,
          description: row.description,
          purchase_price: row.purchase_price,
          selling_price: row.selling_price,
        })),
      });
      setSuccess(response.data.message);
      setCloseAfterSuccess(true);
      await onSuccess();
      window.setTimeout(onClose, 900);
    } catch (err) {
      setError(err.response?.data?.message || 'Impor gagal. Data belum disimpan.');
    } finally {
      setImporting(false);
    }
  };

  return createPortal((
    <>
    <div className="modal-viewport-backdrop modal-backdrop-enter" aria-hidden="true" />
    <div className="modal-workspace-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-[#142D50]/40 p-2 backdrop-blur-sm sm:p-4">
      <div className="modal-glass-surface flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl sm:max-h-[92vh]">
        <div className="modal-glass-header flex shrink-0 items-center justify-between px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><FileSpreadsheet className="text-emerald-700" size={22} /><div><h2 className="font-bold text-[#142D50]">Impor Stok Awal</h2><p className="text-xs text-slate-500">Unggah Excel atau CSV, pratinjau, lalu simpan sebagai transaksi OPENING_BALANCE.</p></div></div>
          <button type="button" onClick={onClose} disabled={importing} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50" aria-label="Tutup"><X size={18} /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] p-4">
            <div className="text-xs text-slate-600"><p className="font-semibold text-[#142D50]">Format kolom</p><p>Kategori, Nama Barang, Jumlah Stok, Satuan. Stok minimum, kualitas, harga, dan keterangan bersifat opsional.</p><p className="mt-1">Kategori harus sudah tersedia. Kategori kosong di baris lanjutan akan mengikuti kategori sebelumnya, seperti pada spreadsheet mitra.</p></div>
            <button type="button" onClick={downloadTemplate} className="flex items-center gap-2 rounded-lg border border-[#D5E7F7] bg-white px-3 py-2 text-xs font-semibold text-[#2463A6]"><Download size={14} /> Unduh template CSV</button>
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C9DCEC] px-4 py-6 text-sm text-[#52647D] hover:bg-[#F8FBFE]">
            <Upload size={17} /> {loading ? 'Membaca file...' : fileName || 'Pilih file .xlsx atau .csv'}
            <input type="file" accept=".xlsx,.csv" className="hidden" disabled={loading || importing} onChange={(event) => event.target.files?.[0] && parseFile(event.target.files[0])} />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          {success && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{success} {closeAfterSuccess && 'Menutup jendela...'}</p>}
          {rows.length > 0 && <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><p className="font-semibold text-[#142D50]">Pratinjau {rows.length} baris</p><p className={invalidCount ? 'text-red-600' : 'text-emerald-700'}>{invalidCount ? `${invalidCount} baris bermasalah` : 'Semua baris lolos validasi file'}</p></div>
            {invalidCount > 0 && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">Impor bersifat sekaligus: seluruh file belum dapat disimpan. Perbaiki baris yang ditandai di spreadsheet, lalu unggah ulang.</p>}
            <div className="max-h-[34vh] overflow-auto rounded-xl border border-slate-200"><table className="w-full min-w-[900px] text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-500"><tr>{['Baris', 'Barang', 'Kategori', 'Stok awal', 'Satuan', 'Stok minimum', 'Validasi'].map((label) => <th key={label} className="px-3 py-2">{label}</th>)}</tr></thead><tbody>
              {rows.slice(0, 300).map((row) => <tr key={`${row.sourceRow}-${row.name}`} className="border-t border-slate-100"><td className="px-3 py-2">{row.sourceRow}</td><td className="px-3 py-2 font-medium">{row.name || '—'}</td><td className="px-3 py-2">{row.category_name || '—'}</td><td className="px-3 py-2">{Number.isFinite(row.quantity) ? row.quantity : '—'}</td><td className="px-3 py-2">{row.unit || '—'}</td><td className="px-3 py-2">{row.min_stock}</td><td className={`px-3 py-2 ${row.errors.length ? 'text-red-600' : 'text-emerald-700'}`}>{row.errors.join('; ') || 'OK'}</td></tr>)}
            </tbody></table></div>
            {rows.length > 300 && <p className="text-xs text-slate-500">Menampilkan 300 baris pertama pada pratinjau; semua {rows.length} baris tetap akan divalidasi dan diproses.</p>}
            <div className="modal-footer sticky bottom-0 -mx-5 flex justify-end gap-2 px-4 py-3 sm:-mx-6 sm:px-6"><button type="button" disabled={importing} onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600">Batal</button><button type="button" disabled={importing || invalidCount > 0} onClick={handleImport} className="rounded-xl bg-[#2463A6] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{importing ? 'Mengimpor...' : `Impor ${rows.length} barang`}</button></div>
          </>}
        </div>
      </div>
    </div>
    </>
  ), document.body);
}

export default OpeningBalanceImportModal;
