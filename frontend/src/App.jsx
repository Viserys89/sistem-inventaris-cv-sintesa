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

        <Route
          path="/dashboard"
          element={
            user ? (
              <DashboardPage />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/inventory"
          element={
            user ? (
              <InventoryPage />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/transactions"
          element={
            user ? (
              <TransactionsPage />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="/projects" element={user ? <MasterDataPage type="projects" /> : <Navigate to="/login" replace />} />
        <Route path="/suppliers" element={user ? <MasterDataPage type="suppliers" /> : <Navigate to="/login" replace />} />
        <Route path="/categories" element={user ? <CategoriesPage /> : <Navigate to="/login" replace />} />
        <Route path="/reports" element={user ? <ReportsPage /> : <Navigate to="/login" replace />} />
        <Route path="/stock-opname" element={user ? <StockOpnamePage /> : <Navigate to="/login" replace />} />
        <Route path="/users" element={user?.role === "admin" ? <UsersPage /> : <Navigate to={user ? "/dashboard" : "/login"} replace />} />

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
