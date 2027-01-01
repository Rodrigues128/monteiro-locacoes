import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import ScrollToTop from "./components/ScrollToTop";
import AdminLayout from "@/components/admin/AdminLayout";
import { adminSupabase } from "@/lib/adminApi";
import { getStaffHome, hasStaffPermission, type StaffPermission, type StaffRole } from "@/lib/staffPermissions";

const Home = lazy(() => import("@/pages/Home"));
const Admin = lazy(() => import("@/pages/Admin"));
const AppointmentImport = lazy(() => import("@/pages/AppointmentImport"));
const AppointmentReview = lazy(() => import("@/pages/AppointmentReview"));
const Reservations = lazy(() => import("@/pages/Reservations"));
const CrmModule = lazy(() => import("@/pages/CrmModule"));
const AdminUsers = lazy(() => import("@/pages/AdminUsers"));

function LoadingRoute() {
  return <main className="grid min-h-screen place-items-center bg-[#f3f8fa] text-sm font-bold text-slate-500">Carregando...</main>;
}

function AdminLoadingRoute() {
  return <AdminLayout counts={{ products: 0, gallery: 0, reservations: 0, reviews: 0 }} onSignOut={() => { window.location.assign("/admin?logout=1"); }}><main className="grid min-h-[60vh] place-items-center text-sm font-bold text-slate-500">Carregando...</main></AdminLayout>;
}

function RouteLoadingBoundary({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  return <Suspense fallback={admin ? <AdminLoadingRoute /> : <LoadingRoute />}>{children}</Suspense>;
}

function StaffRoute({ children, permission, adminOnly = false }: { children: ReactNode; permission?: StaffPermission; adminOnly?: boolean }) {
  const [role, setRole] = useState<StaffRole | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void adminSupabase?.from("admin_users").select("role, is_active").maybeSingle().then(({ data, error }) => {
      if (!active) return;
      setRole(!error && data?.is_active ? data.role as StaffRole : null);
      setReady(true);
    });
    if (!adminSupabase) setReady(true);
    return () => { active = false; };
  }, []);
  if (!ready) return <AdminLoadingRoute />;
  if (!role) return <Navigate to="/admin" replace />;
  const allowed = adminOnly ? role === "admin" : !permission || hasStaffPermission(role, permission);
  if (!allowed) return <Navigate to={getStaffHome(role)} replace />;
  return <>{children}</>;
}

function DriverHome() {
  return <AdminLayout counts={{ products: 0, gallery: 0, reservations: 0, reviews: 0 }} onSignOut={() => { window.location.assign("/admin?logout=1"); }}><section className="mx-auto mt-10 max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"><p className="text-xs font-black uppercase tracking-widest text-cyan-700">Equipe de operação</p><h1 className="mt-2 text-2xl font-black text-slate-900">Acesso do motorista / ajudante</h1><p className="mt-3 text-sm leading-6 text-slate-600">Seu perfil está ativo. A tela de rotas atribuídas ainda precisa ser implementada antes de disponibilizar tarefas neste painel.</p></section></AdminLayout>;
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
          <Route path="/" element={<RouteLoadingBoundary><Home /></RouteLoadingBoundary>} />
          <Route path="/admin" element={<RouteLoadingBoundary admin><Admin /></RouteLoadingBoundary>} />
          <Route path="/admin/agendamentos" element={<StaffRoute permission="messages.manage"><RouteLoadingBoundary admin><AppointmentImport /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/agendamentos/revisar" element={<StaffRoute permission="messages.manage"><RouteLoadingBoundary admin><AppointmentReview /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/reservas" element={<StaffRoute permission="appointments.read"><RouteLoadingBoundary admin><Reservations /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/minha-rota" element={<StaffRoute permission="driver.tasks"><DriverHome /></StaffRoute>} />
          <Route path="/admin/agenda" element={<Navigate to="/admin/reservas" replace />} />
          <Route path="/admin/brinquedos" element={<Navigate to="/admin?tab=products" replace />} />
          <Route path="/admin/catalogo" element={<Navigate to="/admin?tab=products" replace />} />
          <Route path="/admin/clientes" element={<StaffRoute permission="customers.read"><RouteLoadingBoundary admin><CrmModule module="customers" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/orcamentos" element={<StaffRoute permission="quotes.read"><RouteLoadingBoundary admin><CrmModule module="quotes" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/financeiro" element={<StaffRoute permission="finance.read"><RouteLoadingBoundary admin><CrmModule module="finance" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/contratos" element={<StaffRoute permission="contracts.read"><RouteLoadingBoundary admin><CrmModule module="contracts" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/recibos" element={<StaffRoute permission="receipts.manage"><RouteLoadingBoundary admin><CrmModule module="receipts" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/disponibilidade" element={<Navigate to="/admin/reservas" replace />} />
          <Route path="/admin/estatisticas" element={<StaffRoute adminOnly><RouteLoadingBoundary admin><CrmModule module="statistics" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/empresa" element={<StaffRoute adminOnly><RouteLoadingBoundary admin><CrmModule module="company" /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="/admin/usuarios" element={<StaffRoute adminOnly><RouteLoadingBoundary admin><AdminUsers /></RouteLoadingBoundary></StaffRoute>} />
          <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Router>
  );
}

export default App;
