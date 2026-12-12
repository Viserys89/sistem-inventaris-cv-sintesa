import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  LayoutDashboard,
  Package,
  Receipt,
  FolderKanban,
  FileBarChart,
  Truck,
  Tags,
  ClipboardCheck,
  LogOut,
  AlertTriangle,
  ChevronRight,
  UsersRound,
  Moon,
  Sun,
} from "lucide-react";

import { NavLink } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../services/api";

const formatNumber = (value) => new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 3,
}).format(Number(value) || 0);

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const notificationRef = useRef(null);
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
    if (!notificationOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!notificationRef.current?.contains(event.target)) setNotificationOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setNotificationOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationOpen]);

  const navigation = [
    {
      name: "Dashboard",
      path: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Inventaris",
      path: "/inventory",
      icon: Package,
    },
    {
      name: "Transaksi",
      path: "/transactions",
      icon: Receipt,
    },
    { name: "Proyek", path: "/projects", icon: FolderKanban },
    { name: "Pemasok", path: "/suppliers", icon: Truck },
    { name: "Kategori", path: "/categories", icon: Tags },
    ...(user?.role === "admin" ? [{ name: "Pengguna", path: "/users", icon: UsersRound }] : []),
    { name: "Stock Opname", path: "/stock-opname", icon: ClipboardCheck },
    { name: "Laporan", icon: FileBarChart, path: "/reports" },
  ];

  return (
   <nav className="glass-nav relative z-40 mb-7 grid min-h-[64px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-[#D5E7F7] bg-white px-3 py-3 shadow-[0_4px_18px_rgba(20,45,80,0.035)] sm:gap-4 sm:px-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center">
        <img
          src="/logo.webp"
          alt="Logo CV Sintesa Mandiri Karya"
          className="h-full w-full object-contain"
        />
      </div>

      {/* NAVIGATION */}
   <div className="flex min-w-0 max-w-full items-center justify-start gap-1 overflow-x-auto md:justify-center md:gap-2">
        {navigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
             `shrink-0 whitespace-nowrap rounded-full px-2.5 py-2 text-[11px] font-medium leading-none font-sans transition-all duration-200 ease-out sm:px-3 ${
                isActive
                  ? "bg-gradient-to-r from-[#173D6B] to-[#2878B9] text-white shadow-[0_5px_14px_rgba(36,99,166,0.2)]"
                  : "text-[#52647D] hover:bg-[#F0F6FC]"
              }`
            }
          >
            {item.name}
          </NavLink>
        ))}

      </div>

      {/* USER ACTIONS */}
   <div className="flex items-center justify-self-end gap-1 sm:gap-3">
        <button
          type="button"
          onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
          title={theme === "dark" ? "Mode terang" : "Mode gelap"}
          className="theme-toggle rounded-full p-2 text-[#52647D] hover:bg-[#F0F6FC]"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div ref={notificationRef} className="relative">
          <button
            type="button"
            onClick={() => {
              if (!notificationOpen) loadNotifications();
              setNotificationOpen((open) => !open);
            }}
            aria-label={lowStockCount ? `${lowStockCount} peringatan stok minimum` : "Peringatan stok minimum"}
            aria-expanded={notificationOpen}
            aria-haspopup="dialog"
            className={`relative rounded-full p-2 transition hover:bg-[#F0F6FC] ${lowStockCount ? "text-amber-700" : "text-[#52647D]"}`}
          >
            <Bell size={17} />
            {lowStockCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[9px] font-bold leading-4 text-white">{lowStockCount > 99 ? "99+" : lowStockCount}</span>}
          </button>

          {notificationOpen && (
            <section role="dialog" aria-label="Peringatan stok minimum" className="notification-popover absolute right-0 top-12 z-[80] w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#D5E7F7] bg-white shadow-xl">
              <div className="flex items-start justify-between border-b border-[#EDF2F7] px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#142D50]">Peringatan stok minimum</h2>
                  <p className="mt-1 text-[11px] text-[#718096]">{notificationLoading ? "Memeriksa stok..." : `${lowStockCount} barang perlu diperhatikan`}</p>
                </div>
                <AlertTriangle size={17} className={lowStockCount ? "text-amber-600" : "text-emerald-600"} />
              </div>

              {notificationError ? (
                <p role="alert" className="px-4 py-6 text-center text-xs text-red-600">{notificationError}</p>
              ) : notificationLoading ? (
                <p className="px-4 py-6 text-center text-xs text-[#718096]">Memuat status stok...</p>
              ) : lowStockCount === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-emerald-700">Semua stok berada di atas batas minimum.</p>
              ) : (
                <>
                  <ul className="max-h-72 divide-y divide-[#EDF2F7] overflow-y-auto">
                    {lowStockItems.map((item) => (
                      <li key={item.id}>
                        <button type="button" onClick={() => { setNotificationOpen(false); navigate(`/inventory?status=stok_rendah`); }} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F8FAFC]">
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-[#142D50]">{item.name}</span>
                            <span className="mt-1 block text-[10px] text-[#8290A5]">{item.code} · Minimum {formatNumber(item.min_stock)} {item.unit}</span>
                          </span>
                          <span className="shrink-0 text-xs font-bold text-red-600">{formatNumber(item.current_stock)} {item.unit}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => { setNotificationOpen(false); navigate("/inventory?status=stok_rendah"); }} className="flex w-full items-center justify-center gap-1 border-t border-[#EDF2F7] px-4 py-3 text-xs font-semibold text-[#2463A6] hover:bg-[#F8FAFC]">
                    Lihat semua barang <ChevronRight size={14} />
                  </button>
                </>
              )}
            </section>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2 border-l border-[#DCE8F4] pl-2 sm:gap-3 sm:pl-3">
          <div className="max-w-[92px] min-w-0 sm:max-w-[150px]">
            <p className="truncate text-[10px] font-bold text-[#142D50] sm:text-[11px]">
              @{user?.username || "pengguna"}
            </p>
            <p className="mt-0.5 text-[9px] font-medium text-[#60758D]">
              {user?.role === "admin" ? "Admin" : "Pengguna"}
            </p>
          </div>

          <button
            onClick={logout}
            title="Logout"
            className="ml-1 rounded-lg p-2 text-[#94A0AF] hover:bg-red-50 hover:text-red-500"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
