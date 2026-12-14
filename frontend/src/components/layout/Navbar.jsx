import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { NavLink, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  ClipboardCheck,
  FileBarChart,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  Tags,
  Truck,
  UsersRound,
  X,
  Sun,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../services/api";

const formatNumber = (value) => new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 3,
}).format(Number(value) || 0);

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const notificationRef = useRef(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationError, setNotificationError] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("cv-sintesa-theme") || "light");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("cv-sintesa-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    const commitTheme = () => flushSync(() => {
      document.documentElement.dataset.theme = nextTheme;
      localStorage.setItem("cv-sintesa-theme", nextTheme);
      setTheme(nextTheme);
    });

    if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commitTheme();
      return;
    }

    document.documentElement.classList.add("theme-changing");
    try {
      const transition = document.startViewTransition(commitTheme);
      transition.finished.then(
        () => document.documentElement.classList.remove("theme-changing"),
        () => document.documentElement.classList.remove("theme-changing"),
      );
    } catch {
      document.documentElement.classList.remove("theme-changing");
      commitTheme();
    }
  };

  const loadNotifications = useCallback(async () => {
    setNotificationLoading(true);
    setNotificationError("");
    try {
      const [summaryResponse, lowStockResponse] = await Promise.all([
        api.get("/dashboard/summary"),
        api.get("/dashboard/low-stock"),
      ]);
      setLowStockCount(Number(summaryResponse.data?.data?.low_stock) || 0);
      setLowStockItems(lowStockResponse.data?.data || []);
    } catch {
      setNotificationError("Tidak dapat memuat status stok. Coba buka kembali panel ini.");
    } finally {
      setNotificationLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!notificationOpen && !mobileOpen && !logoutConfirmOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (notificationOpen && !notificationRef.current?.contains(event.target)) setNotificationOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setNotificationOpen(false);
        setMobileOpen(false);
        setLogoutConfirmOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationOpen, mobileOpen, logoutConfirmOpen]);

  const navigation = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Inventaris", path: "/inventory", icon: Package },
    { name: "Transaksi", path: "/transactions", icon: Receipt },
    { name: "Proyek", path: "/projects", icon: FolderKanban },
    { name: "Pemasok", path: "/suppliers", icon: Truck },
    { name: "Kategori", path: "/categories", icon: Tags },
    ...(user?.role === "admin" ? [{ name: "Pengguna", path: "/users", icon: UsersRound }] : []),
    { name: "Stock Opname", path: "/stock-opname", icon: ClipboardCheck },
    { name: "Laporan", path: "/reports", icon: FileBarChart },
  ];

  const dismissSidebar = () => setMobileOpen(false);

  return (
    <>
      <header className="sidebar-mobile-header">
        <div className="flex items-center gap-2.5">
          <img src="/logomitra.jpg" alt="Logo CV Sintesa Mandiri Karya" className="h-9 w-9 rounded-lg object-contain" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold leading-tight text-[#142D50]">Sintesa Mandiri Karya</p>
            <p className="text-[10px] text-[#718096]">Sistem Inventaris</p>
          </div>
        </div>
        <button type="button" onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? "Tutup menu" : "Buka menu"} aria-expanded={mobileOpen} className="rounded-xl border border-[#D5E7F7] bg-white/80 p-2.5 text-[#2463A6] shadow-sm">
          {mobileOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      {mobileOpen && <button type="button" aria-label="Tutup menu" className="sidebar-mobile-backdrop" onClick={dismissSidebar} />}

      <aside className={`app-sidebar ${mobileOpen ? "app-sidebar-open" : ""}`} aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <img src="/logomitra.jpg" alt="Logo CV Sintesa Mandiri Karya" className="h-11 w-11 rounded-xl object-contain" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold leading-tight tracking-tight text-[#142D50]">Sintesa Mandiri Karya</p>
            <p className="text-[10px] font-medium text-[#718096]">Sistem Inventaris</p>
          </div>
          <button type="button" onClick={dismissSidebar} aria-label="Tutup menu" className="sidebar-close-mobile ml-auto rounded-lg p-2 text-[#718096] hover:bg-[#F0F6FC]"><X size={18} /></button>
        </div>

        <div ref={notificationRef} className="sidebar-notification-wrap">
          <button
            type="button"
            onClick={() => {
              if (!notificationOpen) loadNotifications();
              setNotificationOpen((open) => !open);
            }}
            aria-label={lowStockCount ? `${lowStockCount} peringatan stok minimum` : "Peringatan stok minimum"}
            aria-expanded={notificationOpen}
            aria-haspopup="dialog"
            className={`sidebar-notification ${lowStockCount ? "text-amber-700" : "text-[#52647D]"}`}
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF5FC] text-[#2463A6]">
              <Bell size={17} />
              {lowStockCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[9px] font-bold leading-4 text-white">{lowStockCount > 99 ? "99+" : lowStockCount}</span>}
            </span>
            <span className="flex-1 text-left"><span className="block text-xs font-semibold">Peringatan stok</span><span className="mt-0.5 block text-[10px] text-[#8290A5]">{lowStockCount} barang perlu dicek</span></span>
            <ChevronRight size={15} className={`text-[#94A0AF] transition-transform ${notificationOpen ? "rotate-90" : ""}`} />
          </button>

          {notificationOpen && (
            <section role="dialog" aria-label="Peringatan stok minimum" className="notification-popover absolute left-0 top-[calc(100%+8px)] z-[80] w-full overflow-hidden rounded-2xl border border-[#D5E7F7] bg-white shadow-xl">
              <div className="flex items-start justify-between border-b border-[#EDF2F7] px-4 py-3">
                <div><h2 className="text-xs font-bold text-[#142D50]">Stok minimum</h2><p className="mt-1 text-[10px] text-[#718096]">{notificationLoading ? "Memeriksa stok..." : `${lowStockCount} barang perlu diperhatikan`}</p></div>
                <AlertTriangle size={16} className={lowStockCount ? "text-amber-600" : "text-emerald-600"} />
              </div>
              {notificationError ? <p role="alert" className="px-4 py-5 text-center text-[11px] text-red-600">{notificationError}</p>
                : notificationLoading ? <p className="px-4 py-5 text-center text-[11px] text-[#718096]">Memuat status stok...</p>
                  : lowStockCount === 0 ? <p className="px-4 py-5 text-center text-[11px] text-emerald-700">Semua stok berada di atas batas minimum.</p>
                    : <>
                      <ul className="max-h-64 divide-y divide-[#EDF2F7] overflow-y-auto">
              {lowStockItems.map((item) => <li key={item.id}><button type="button" onClick={() => { setNotificationOpen(false); dismissSidebar(); navigate("/inventory?status=stok_rendah", { viewTransition: true }); }} className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left hover:bg-[#F8FAFC]"><span className="min-w-0"><span className="block truncate text-[11px] font-semibold text-[#142D50]">{item.name}</span><span className="mt-1 block text-[10px] text-[#8290A5]">{item.code} · Min. {formatNumber(item.min_stock)} {item.unit}</span></span><span className="shrink-0 text-[11px] font-bold text-red-600">{formatNumber(item.current_stock)}</span></button></li>)}
                      </ul>
              <button type="button" onClick={() => { setNotificationOpen(false); dismissSidebar(); navigate("/inventory?status=stok_rendah", { viewTransition: true }); }} className="flex w-full items-center justify-center gap-1 border-t border-[#EDF2F7] px-3 py-3 text-[11px] font-semibold text-[#2463A6] hover:bg-[#F8FAFC]">Lihat semua barang <ChevronRight size={13} /></button>
                    </>}
            </section>
          )}
        </div>

        <nav className="sidebar-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            return <NavLink key={item.path} to={item.path} viewTransition onClick={dismissSidebar} className={({ isActive }) => `sidebar-link ${isActive ? "sidebar-link-active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{item.name}</span>
              {item.path === "/inventory" && lowStockCount > 0 && <span className="ml-auto h-2 w-2 rounded-full bg-amber-500" aria-label="Ada stok menipis" />}
            </NavLink>;
          })}
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-avatar">{user?.name?.charAt(0)?.toUpperCase() || "U"}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-[#142D50]">{user?.name || "Pengguna"}</p><p className="mt-0.5 text-[10px] text-[#718096]">{user?.role === "admin" ? "Admin" : "Pengguna"}</p></div>
          <button type="button" onClick={toggleTheme} title={theme === "dark" ? "Mode terang" : "Mode gelap"} aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"} className="theme-toggle rounded-lg p-2 text-[#52647D] transition hover:bg-[#F0F6FC]">{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button type="button" onClick={() => setLogoutConfirmOpen(true)} title="Keluar" aria-label="Keluar" className="rounded-lg p-2 text-[#718096] transition hover:bg-red-50 hover:text-red-600"><LogOut size={16} /></button>
        </div>
      </aside>

      {logoutConfirmOpen && createPortal(
        <>
          <div className="modal-viewport-backdrop modal-backdrop-enter" aria-hidden="true" />
          <div
            className="modal-workspace-backdrop fixed inset-0 z-[70] flex items-center justify-center p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setLogoutConfirmOpen(false);
            }}
          >
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="logout-confirm-title"
              aria-describedby="logout-confirm-description"
              className="modal-glass-surface modal-content-enter w-full max-w-[420px] overflow-hidden rounded-2xl"
            >
              <div className="modal-glass-header flex items-start gap-3 px-5 py-5 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <LogOut size={18} />
                </span>
                <div>
                  <h2 id="logout-confirm-title" className="text-base font-semibold text-[#142D50]">Keluar dari akun?</h2>
                  <p id="logout-confirm-description" className="mt-1 text-sm text-[#718096]">Kamu perlu login kembali untuk menggunakan sistem inventaris.</p>
                </div>
              </div>
              <div className="modal-footer flex justify-end gap-2 px-5 py-4 sm:px-6">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="rounded-xl border border-[#D5E7F7] bg-white/70 px-4 py-2 text-sm font-semibold text-[#52647D] hover:bg-[#F0F6FC]"
                >
                  Batalkan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    logout();
                  }}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
                >
                  Lanjut
                </button>
              </div>
            </section>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

export default Navbar;
