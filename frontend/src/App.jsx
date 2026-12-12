import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const InventoryPage = lazy(() => import("./pages/InventoryPage"));
const TransactionsPage = lazy(() => import("./pages/TransactionsPage"));
const MasterDataPage = lazy(() => import("./pages/MasterDataPage"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const StockOpnamePage = lazy(() => import("./pages/StockOpnamePage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const AppLayout = lazy(() => import("./components/layout/AppLayout"));

function App() {
  const { user } = useAuth();

  return (
    <BrowserRouter>
      <Suspense fallback={<div className="grid min-h-screen place-items-center bg-[#F7FAFC] text-sm font-medium text-[#52647D]">Memuat halaman...</div>}>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <LoginPage />
            )
          }
        />

        <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/projects" element={<MasterDataPage type="projects" />} />
          <Route path="/suppliers" element={<MasterDataPage type="suppliers" />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/stock-opname" element={<StockOpnamePage />} />
          <Route path="/users" element={user?.role === "admin" ? <UsersPage /> : <Navigate to="/dashboard" replace />} />
        </Route>

        <Route
          path="*"
          element={
            <Navigate
              to={user ? "/dashboard" : "/login"}
              replace
            />
          }
        />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
