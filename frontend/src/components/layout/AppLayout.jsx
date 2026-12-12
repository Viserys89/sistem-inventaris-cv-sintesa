import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";

function AppLayout() {
  const location = useLocation();

  return (
    <div className="app-shell">
      <Navbar />
      <div key={location.pathname} className="route-content-enter">
        <Suspense fallback={<div className="route-loading" role="status">Memuat halaman...</div>}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  );
}

export default AppLayout;
