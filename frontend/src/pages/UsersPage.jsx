import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, RefreshCw, Shield, UserCheck, UserPlus, UserRound, UserX } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../contexts/AuthContext';
import userService from '../services/userService';

const emptyForm = { name: '', username: '', password: '', role: 'pengguna' };
const inputClass = 'w-full rounded-xl border border-[#D5E7F7] bg-white px-3 py-2.5 text-sm text-[#142D50] outline-none focus:border-[#75B9E7]';

function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [resettingId, setResettingId] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await userService.getUsers();
      setUsers(result.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengambil daftar akun.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await userService.createUser(form);
      setForm(emptyForm);
      setNotice('Akun berhasil dibuat dan dapat digunakan untuk login.');
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal membuat akun.');
    } finally {
      setSaving(false);
    }
  };

  const updateAccount = async (account, changes) => {
    setBusyId(account.id);
    setError('');
    setNotice('');
    try {
      const result = await userService.updateUser(account.id, changes);
      setUsers((previous) => previous.map((item) => item.id === account.id ? result.data : item));
      setNotice(`Akun ${account.username} berhasil diperbarui. Jika role berubah, minta pengguna login kembali untuk memperbarui tampilan.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memperbarui akun.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (event, account) => {
    event.preventDefault();
    setBusyId(account.id);
    setError('');
    setNotice('');
    try {
      await userService.resetPassword(account.id, newPassword);
      setNewPassword('');
      setResettingId(null);
      setNotice(`Password akun ${account.username} berhasil direset. Sampaikan password baru secara aman kepada pengguna.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mereset password.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="page-enter min-h-screen bg-transparent px-4 py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1200px]">
        <Navbar />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#142D50]">Manajemen Pengguna</h1>
            <p className="mt-1 text-sm text-[#718096]">Buat akun dan atur role serta status akses. Akun dinonaktifkan agar riwayat transaksi tetap tersimpan.</p>
          </div>
          <button type="button" onClick={loadUsers} disabled={loading} className="flex items-center gap-2 rounded-xl border border-[#D5E7F7] bg-white px-4 py-2.5 text-xs font-semibold text-[#52647D] hover:bg-[#F4F8FC] disabled:opacity-50">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Muat ulang
          </button>
        </div>

        <form onSubmit={handleCreate} className="mb-6 rounded-2xl border border-[#DCEAF5] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><UserPlus size={17} className="text-[#2463A6]" /><h2 className="text-sm font-bold text-[#142D50]">Buat akun baru</h2></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputClass} value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} placeholder="Nama lengkap *" maxLength="100" autoComplete="name" required />
            <input className={inputClass} value={form.username} onChange={(event) => setForm((previous) => ({ ...previous, username: event.target.value }))} placeholder="Username *" maxLength="50" autoComplete="username" required />
            <input className={inputClass} type="password" value={form.password} onChange={(event) => setForm((previous) => ({ ...previous, password: event.target.value }))} placeholder="Password (min. 8 karakter) *" minLength="8" maxLength="100" autoComplete="new-password" required />
            <select className={inputClass} value={form.role} onChange={(event) => setForm((previous) => ({ ...previous, role: event.target.value }))} aria-label="Role akun">
              <option value="pengguna">Pengguna</option><option value="admin">Admin</option>
            </select>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[#8290A5]">Username disimpan huruf kecil. Password disimpan dalam bentuk hash.</p>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-[#142D50] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1C3C66] disabled:opacity-50"><Plus size={14} />{saving ? 'Menyimpan...' : 'Buat akun'}</button>
          </div>
        </form>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

        <section className="overflow-hidden rounded-2xl border border-[#DCEAF5] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#EDF2F7] px-4 py-3"><h2 className="text-sm font-bold text-[#142D50]">Daftar akun</h2><span className="text-xs text-[#718096]">{users.length} akun</span></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-[#EDF2F7] bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A0AF]"><tr><th className="px-4 py-3 font-semibold">Pengguna</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Dibuat</th><th className="px-4 py-3 font-semibold">Aksi</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="5" className="py-10 text-center text-xs text-[#94A0AF]">Memuat akun...</td></tr>
                  : users.length === 0 ? <tr><td colSpan="5" className="py-10 text-center text-xs text-[#94A0AF]">Belum ada akun.</td></tr>
                    : users.map((account) => {
                      const isSelf = String(account.id) === String(currentUser?.id);
                      const isAdmin = account.role === 'admin' || account.role === 'owner';
                      const rowBusy = busyId === account.id;
                      return <tr key={account.id} className="border-b border-[#EDF2F7] text-xs text-[#52647D]">
                        <td className="px-4 py-3"><span className="block font-semibold text-[#142D50]">{account.name}{isSelf ? ' (Anda)' : ''}</span><span className="mt-1 block text-[11px] text-[#8290A5]">@{account.username}</span></td>
                        <td className="px-4 py-3"><label className="flex items-center gap-2"><span className="sr-only">Role {account.username}</span>{isAdmin ? <Shield size={14} className="text-[#2463A6]" /> : <UserRound size={14} className="text-[#718096]" />}<select value={isAdmin ? 'admin' : 'pengguna'} disabled={rowBusy || isSelf} onChange={(event) => updateAccount(account, { role: event.target.value })} className="rounded-lg border border-[#D5E7F7] bg-white px-2 py-1.5 disabled:bg-slate-100"><option value="pengguna">Pengguna</option><option value="admin">Admin</option></select></label></td>
                        <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${account.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{account.is_active ? <><UserCheck size={12} /> Aktif</> : <><UserX size={12} /> Nonaktif</>}</span></td>
                        <td className="px-4 py-3">{account.created_at ? new Date(account.created_at).toLocaleDateString('id-ID') : '—'}</td>
                        <td className="px-4 py-3"><div className="flex items-center gap-2"><button type="button" disabled={rowBusy || isSelf} onClick={() => updateAccount(account, { is_active: !account.is_active })} className="whitespace-nowrap rounded-lg border border-[#D5E7F7] px-2.5 py-1.5 text-[10px] font-semibold text-[#52647D] hover:bg-[#F4F8FC] disabled:opacity-40">{account.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button><button type="button" disabled={rowBusy} onClick={() => { setError(''); setNotice(''); setResettingId(resettingId === account.id ? null : account.id); setNewPassword(''); }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D5E7F7] px-2.5 py-1.5 text-[10px] font-semibold text-[#2463A6] hover:bg-[#F4F8FC] disabled:opacity-40"><KeyRound size={12} /> Reset password</button></div>
                          {resettingId === account.id && <form onSubmit={(event) => handleResetPassword(event, account)} className="mt-2 flex gap-2"><input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength="8" maxLength="100" autoComplete="new-password" placeholder="Password baru, min. 8" aria-label={`Password baru ${account.username}`} className="min-w-0 rounded-lg border border-[#D5E7F7] px-2 py-1.5 text-[10px]" required /><button type="submit" disabled={rowBusy} className="rounded-lg bg-[#142D50] px-2 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50">{rowBusy ? '...' : 'Simpan'}</button></form>}
                        </td>
                      </tr>;
                    })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-[#EDF2F7] px-4 py-3 text-[11px] text-[#8290A5]">Admin tidak dapat menonaktifkan diri sendiri. Sistem juga menjaga agar selalu ada admin aktif.</p>
        </section>
      </div>
    </main>
  );
}

export default UsersPage;
