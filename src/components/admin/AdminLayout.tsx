import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Users,
  UserCog,
  WalletCards,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { adminSupabase } from "@/lib/adminApi";
import { hasStaffPermission, type StaffPermission, type StaffRole } from "@/lib/staffPermissions";

type Counts = { products: number; gallery: number; reservations: number; reviews: number };
type Item = { href: string; label: string; icon: LucideIcon; count?: number; tab?: string; permission?: StaffPermission; adminOnly?: boolean };

const primaryItems: Item[] = [
  { href: "/admin", label: "Início", icon: LayoutDashboard, adminOnly: true },
  { href: "/admin/reservas", label: "Reservas", icon: CalendarDays, permission: "appointments.read" },
  { href: "/admin/agendamentos", label: "Importação", icon: MessageSquarePlus, permission: "messages.manage" },
  { href: "/admin/contratos", label: "Contratos", icon: FileCheck2, permission: "contracts.read" },
  { href: "/admin/financeiro", label: "Financeiro", icon: WalletCards, permission: "finance.read" },
];

const otherGroups: { label: string; items: Item[] }[] = [
  { label: "Catálogo e site", items: [
    { href: "/admin?tab=products", label: "Brinquedos e catálogo", icon: PackageCheck, tab: "products", adminOnly: true },
    { href: "/admin?tab=gallery", label: "Galeria", icon: Images, tab: "gallery", adminOnly: true },
  ] },
  { label: "Operação diária", items: [
    { href: "/admin/agendamentos/revisar", label: "Revisar mensagens", icon: ClipboardCheck, permission: "messages.manage" },
  ] },
  { label: "Comercial", items: [
    { href: "/admin/clientes", label: "Clientes", icon: Users, permission: "customers.read" },
    { href: "/admin/orcamentos", label: "Orçamentos", icon: FileText, permission: "quotes.read" },
    { href: "/admin/recibos", label: "Recibos", icon: ReceiptText, permission: "receipts.manage" },
  ] },
  { label: "Gestão", items: [
    { href: "/admin/estatisticas", label: "Estatísticas", icon: BarChart3, adminOnly: true },
    { href: "/admin/empresa", label: "Empresa", icon: Building2, adminOnly: true },
    { href: "/admin/usuarios", label: "Usuários e perfis", icon: UserCog, adminOnly: true },
  ] },
];

function AdminNavigation({ counts, onSignOut, compact, onToggleCompact, role }: {
  counts: Counts;
  onSignOut: () => void;
  compact: boolean;
  onToggleCompact: () => void;
  role: StaffRole | null;
}) {
  const { pathname, search } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const tab = new URLSearchParams(search).get("tab");
  const isActive = (item: Item) => item.tab
    ? pathname === "/admin" && tab === item.tab
    : pathname === item.href && (item.href !== "/admin" || !tab);
  const canSee = (item: Item) => item.adminOnly ? role === "admin" : !item.permission || hasStaffPermission(role, item.permission);
  const visiblePrimaryItems = role === "driver_helper"
    ? [{ href: "/admin/minha-rota", label: "Minha rota", icon: Truck, permission: "driver.tasks" as const }]
    : primaryItems.filter(canSee);
  const visibleGroups = otherGroups.map((group) => ({ ...group, items: group.items.filter(canSee) })).filter((group) => group.items.length);
  const allOtherItems = visibleGroups.flatMap((group) => group.items);
  const moreActive = allOtherItems.some(isActive);

  const renderDesktopLink = (item: Item) => {
    const Icon = item.icon;
    const active = isActive(item);
    const count = item.label === "Reservas" ? counts.reservations
      : item.label === "Revisar mensagens" ? counts.reviews
        : item.label === "Brinquedos e catálogo" ? counts.products
          : item.label === "Galeria" ? counts.gallery : undefined;
    return <Link key={item.href} to={item.href} title={compact ? item.label : undefined} aria-label={compact ? item.label : undefined} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${compact ? "justify-center" : ""} ${active ? "bg-[#eff4f0] text-[#315745]" : "text-[#77827a] hover:bg-[#f6f8f5] hover:text-[#365b49]"}`}><Icon size={18} className="shrink-0" />{!compact && <><span className="min-w-0 flex-1">{item.label}</span>{count !== undefined && <span className={`grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs ${active ? "bg-white text-[#315745]" : "bg-[#f0f2f0] text-slate-500"}`}>{count}</span>}</>}</Link>;
  };

  return <>
    <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-y-auto border-r border-[#e9ede9] bg-white px-3 py-5 transition-[width] duration-200 lg:flex ${compact ? "w-20" : "w-64"}`}>
      <div className={`flex items-center ${compact ? "justify-center" : "justify-between px-1"}`}>
        <Link to="/admin" title="Visão geral" className="flex items-center gap-3">
          <img src="/images/logo.jpg" alt="Monteiro Locações" className="h-10 w-10 shrink-0 rounded-2xl object-cover" />
          {!compact && <div><p className="font-black leading-none">MONTEIRO</p><p className="mt-1 text-[10px] font-black tracking-[.2em] text-cyan-500">LOCAÇÕES</p></div>}
        </Link>
        {!compact && <button type="button" onClick={onToggleCompact} aria-label="Recolher navegação" title="Recolher navegação" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><PanelLeftClose size={17} /></button>}
      </div>
      {compact && <button type="button" onClick={onToggleCompact} aria-label="Expandir navegação" title="Expandir navegação" className="mt-4 grid h-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><PanelLeftOpen size={17} /></button>}
      <p className={`mt-7 px-2 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5] ${compact ? "sr-only" : ""}`}>Principal</p>
      <nav aria-label="Navegação principal do painel" className="mt-2 space-y-1">{visiblePrimaryItems.map(renderDesktopLink)}</nav>
      {visibleGroups.map((group) => <section key={group.label} className="mt-5">
        {!compact && <p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5]">{group.label}</p>}
        <nav aria-label={compact ? group.label : undefined} className="space-y-1">{group.items.map(renderDesktopLink)}</nav>
      </section>)}
      <div className={`mt-auto border-t border-[#e9ede9] pt-3 ${compact ? "space-y-1" : "space-y-2"}`}>
        {!compact && <div className="rounded-xl bg-[#f7f8f6] px-3 py-2.5"><p className="text-[11px] font-semibold text-slate-400">Gestão Monteiro</p><p className="mt-0.5 text-sm font-bold text-[#3b4941]">Painel administrativo</p></div>}
        <a href="/" title={compact ? "Ver site público" : undefined} aria-label={compact ? "Ver site público" : undefined} className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-[#77827a] transition hover:bg-[#f6f8f5] hover:text-[#365b49] ${compact ? "justify-center" : ""}`}><ExternalLink size={17} />{!compact && "Ver site público"}</a>
        <button type="button" onClick={onSignOut} title={compact ? "Sair do painel" : undefined} aria-label="Sair do painel" className={`flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 ${compact ? "justify-center" : ""}`}><LogOut size={17} />{!compact && "Sair do painel"}</button>
      </div>
    </aside>

    {moreOpen && <button type="button" aria-label="Fechar menu" onClick={() => setMoreOpen(false)} className="fixed inset-0 z-40 bg-slate-950/20 lg:hidden" />}
    {moreOpen && <section aria-label="Mais áreas do painel" className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 max-h-[68vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.35)] lg:hidden">
      <div className="mb-2 flex items-center justify-between"><h2 className="text-base font-black text-slate-900">Mais áreas</h2><button type="button" onClick={() => setMoreOpen(false)} aria-label="Fechar menu" className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500"><X size={16} /></button></div>
      <div className="space-y-2.5">{visibleGroups.map((group) => <div key={group.label}><p className="mb-1 px-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">{group.label}</p><div className="grid grid-cols-2 gap-1">
        {group.items.map((item) => { const Icon = item.icon; const active = isActive(item); const count = item.label === "Revisar mensagens" ? counts.reviews : item.label === "Brinquedos e catálogo" ? counts.products : item.label === "Galeria" ? counts.gallery : undefined; return <Link key={item.href} to={item.href} onClick={() => setMoreOpen(false)} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-2 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition ${active ? "bg-[#eff4f0] text-[#315745]" : "text-slate-600 hover:bg-slate-50"}`}><Icon size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{item.label}</span>{count !== undefined && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px]">{count}</span>}</Link>; })}
      </div></div>)}</div>
      <div className="mt-2 border-t border-slate-100 pt-2"><button type="button" onClick={() => { setMoreOpen(false); onSignOut(); }} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50"><LogOut size={15} /> Sair do painel</button></div>
    </section>}
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/80 bg-white/95 px-1 pt-1 shadow-[0_-8px_30px_-24px_rgba(15,23,42,0.35)] backdrop-blur-xl pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-6">
        {visiblePrimaryItems.map((item) => { const Icon = item.icon; const active = isActive(item); const count = item.label === "Reservas" ? counts.reservations : undefined; return <Link key={item.href} to={item.href} aria-current={active ? "page" : undefined} onClick={() => setMoreOpen(false)} className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[9px] font-semibold transition ${active ? "text-[#315745]" : "text-slate-400 hover:text-slate-700"}`}><span className={`relative grid h-6 w-8 place-items-center rounded-lg ${active ? "bg-[#eff4f0]" : ""}`}><Icon size={17} strokeWidth={active ? 2.4 : 2} />{count !== undefined && count > 0 && <span className="absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[#315745] px-1 text-[8px] font-black text-white">{count > 99 ? "99+" : count}</span>}</span>{item.label}</Link>; })}
        <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)} className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[9px] font-semibold transition ${moreOpen || moreActive ? "text-[#315745]" : "text-slate-400 hover:text-slate-700"}`}><span className={`grid h-6 w-8 place-items-center rounded-lg ${moreOpen || moreActive ? "bg-[#eff4f0]" : ""}`}>{moreOpen ? <X size={17} /> : <Menu size={17} />}</span>Mais</button>
      </div>
    </nav>
  </>;
}

export default function AdminLayout({ children, counts, onSignOut }: {
  children: ReactNode;
  counts: Counts;
  onSignOut: () => void;
}) {
  const [compact, setCompact] = useState(() => window.localStorage.getItem("monteiro-admin-nav-compact") === "true");
  const [role, setRole] = useState<StaffRole | null>(null);
  useEffect(() => {
    let active = true;
    void adminSupabase?.from("admin_users").select("role, is_active").maybeSingle().then(({ data }) => {
      if (active && data?.is_active) setRole(data.role as StaffRole);
    });
    return () => { active = false; };
  }, []);
  const toggleCompact = () => setCompact((value) => {
    const next = !value;
    window.localStorage.setItem("monteiro-admin-nav-compact", String(next));
    return next;
  });

  return <main className="min-h-screen bg-[#f7f8f6] text-[#25352e]">
    <AdminNavigation counts={counts} onSignOut={onSignOut} compact={compact} onToggleCompact={toggleCompact} role={role} />
    <div className={`min-h-screen transition-[padding] duration-200 ${compact ? "lg:pl-20" : "lg:pl-64"}`}>
      <div className="min-w-0 p-5 pb-20 sm:p-8 sm:pb-20 lg:p-9">{children}</div>
    </div>
  </main>;
}
