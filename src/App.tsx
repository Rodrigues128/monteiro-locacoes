import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import ScrollToTop from "./components/ScrollToTop";
import AdminLayout from "@/components/admin/AdminLayout";

const Home = lazy(() => import("@/pages/Home"));
const Admin = lazy(() => import("@/pages/Admin"));
const AppointmentImport = lazy(() => import("@/pages/AppointmentImport"));
const AppointmentReview = lazy(() => import("@/pages/AppointmentReview"));
const Reservations = lazy(() => import("@/pages/Reservations"));
const CrmModule = lazy(() => import("@/pages/CrmModule"));

function LoadingRoute() {
  return <main className="grid min-h-screen place-items-center bg-[#f3f8fa] text-sm font-bold text-slate-500">Carregando...</main>;
}

function AdminLoadingRoute() {
  return <AdminLayout counts={{ products: 0, gallery: 0, reservations: 0, reviews: 0 }} onSignOut={() => { window.location.assign("/admin?logout=1"); }}><main className="grid min-h-[60vh] place-items-center text-sm font-bold text-slate-500">Carregando...</main></AdminLayout>;
}

function RouteLoadingBoundary({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  return <Suspense fallback={admin ? <AdminLoadingRoute /> : <LoadingRoute />}>{children}</Suspense>;
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
          <Route path="/" element={<RouteLoadingBoundary><Home /></RouteLoadingBoundary>} />
          <Route path="/admin" element={<RouteLoadingBoundary admin><Admin /></RouteLoadingBoundary>} />
          <Route path="/admin/agendamentos" element={<RouteLoadingBoundary admin><AppointmentImport /></RouteLoadingBoundary>} />
          <Route path="/admin/agendamentos/revisar" element={<RouteLoadingBoundary admin><AppointmentReview /></RouteLoadingBoundary>} />
          <Route path="/admin/reservas" element={<RouteLoadingBoundary admin><Reservations /></RouteLoadingBoundary>} />
          <Route path="/admin/agenda" element={<Navigate to="/admin/reservas" replace />} />
          <Route path="/admin/brinquedos" element={<Navigate to="/admin?tab=products" replace />} />
          <Route path="/admin/catalogo" element={<Navigate to="/admin?tab=products" replace />} />
          <Route path="/admin/clientes" element={<RouteLoadingBoundary admin><CrmModule module="customers" /></RouteLoadingBoundary>} />
          <Route path="/admin/orcamentos" element={<RouteLoadingBoundary admin><CrmModule module="quotes" /></RouteLoadingBoundary>} />
          <Route path="/admin/financeiro" element={<RouteLoadingBoundary admin><CrmModule module="finance" /></RouteLoadingBoundary>} />
          <Route path="/admin/contratos" element={<RouteLoadingBoundary admin><CrmModule module="contracts" /></RouteLoadingBoundary>} />
          <Route path="/admin/recibos" element={<RouteLoadingBoundary admin><CrmModule module="receipts" /></RouteLoadingBoundary>} />
          <Route path="/admin/disponibilidade" element={<Navigate to="/admin/reservas" replace />} />
          <Route path="/admin/estatisticas" element={<RouteLoadingBoundary admin><CrmModule module="statistics" /></RouteLoadingBoundary>} />
          <Route path="/admin/empresa" element={<RouteLoadingBoundary admin><CrmModule module="company" /></RouteLoadingBoundary>} />
          <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Router>
  );
}

export default App;
