import { useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  PackageCheck,
  ReceiptText,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

type Counts = { products: number; gallery: number; reservations: number; reviews: number };
type Item = { href: string; label: string; icon: typeof LayoutDashboard; count?: number; tab?: string };

const moreGroups: { label: string; items: Item[] }[] = [
  { label: "Catálogo e site", items: [
    { href: "/admin?tab=products", label: "Catálogo", icon: PackageCheck, tab: "products" },
    { href: "/admin?tab=gallery", label: "Galeria", icon: Images, tab: "gallery" },
  ] },
  { label: "Operação diária", items: [
    { href: "/admin/agendamentos/revisar", label: "Revisar mensagens", icon: ClipboardCheck, count: 0 },
  ] },
  { label: "Comercial e financeiro", items: [
    { href: "/admin/clientes", label: "Clientes", icon: Users },
    { href: "/admin/orcamentos", label: "Orçamentos", icon: FileText },
    { href: "/admin/recibos", label: "Recibos", icon: ReceiptText },
  ] },
  { label: "Gestão", items: [
    { href: "/admin/estatisticas", label: "Estatísticas", icon: BarChart3 },
    { href: "/admin/empresa", label: "Empresa", icon: Building2 },
  ] },
];

export default function AdminMobileNav({ counts, onSignOut }: { counts: Counts; onSignOut: () => void }) {
  const { pathname, search } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const tab = new URLSearchParams(search).get("tab");
  const primary: Item[] = [
    { href: "/admin", label: "Início", icon: LayoutDashboard },
    { href: "/admin/reservas", label: "Reservas", icon: CalendarDays, count: counts.reservations },
    { href: "/admin/agendamentos", label: "Importação", icon: MessageSquarePlus },
    { href: "/admin/contratos", label: "Contratos", icon: FileCheck2 },
    { href: "/admin/financeiro", label: "Financeiro", icon: WalletCards },
  ];
  const isActive = (item: Item) => item.tab
    ? pathname === "/admin" && tab === item.tab
    : pathname === item.href && (item.href !== "/admin" || !tab);
  const moreActive = moreGroups.some((group) => group.items.some(isActive));

  return (
    <>
      {moreOpen && <button type="button" aria-label="Fechar menu" onClick={() => setMoreOpen(false)} className="fixed inset-0 z-40 bg-slate-950/20 lg:hidden" />}
      {moreOpen && <section aria-label="Mais áreas do painel" className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.35)] lg:hidden">
        <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#477664]">Navegação</p><h2 className="mt-1 text-lg font-black text-slate-900">Mais áreas</h2></div><button type="button" onClick={() => setMoreOpen(false)} aria-label="Fechar menu" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500"><X size={17} /></button></div>
        <div className="space-y-4">
          {moreGroups.map((group) => <div key={group.label}><p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group.label}</p><div className="grid grid-cols-2 gap-1">
            {group.items.map((item) => { const Icon = item.icon; const active = isActive(item); const count = item.label === "Revisar mensagens" ? counts.reviews : item.label === "Catálogo" ? counts.products : item.label === "Galeria" ? counts.gallery : undefined; return <Link key={item.href} to={item.href} onClick={() => setMoreOpen(false)} aria-current={active ? "page" : undefined} className={`flex min-h-12 items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${active ? "bg-[#eff4f0] text-[#315745]" : "text-slate-600 hover:bg-slate-50"}`}><Icon size={16} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{item.label}</span>{count !== undefined && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px]">{count}</span>}</Link>; })}
          </div></div>)}
        </div>
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button type="button" onClick={() => { setMoreOpen(false); onSignOut(); }} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-50"><LogOut size={17} /> Sair do painel</button>
        </div>
      </section>}
      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/80 bg-white/95 px-2 pt-2 shadow-[0_-8px_30px_-24px_rgba(15,23,42,0.35)] backdrop-blur-xl pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-6">
          {primary.map((item) => { const Icon = item.icon; const active = isActive(item); return <Link key={item.href} to={item.href} aria-current={active ? "page" : undefined} onClick={() => setMoreOpen(false)} className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[9px] font-semibold transition ${active ? "text-[#315745]" : "text-slate-400 hover:text-slate-700"}`}><span className={`relative grid h-7 w-9 place-items-center rounded-xl transition ${active ? "bg-[#eff4f0]" : ""}`}><Icon size={18} strokeWidth={active ? 2.4 : 2} />{item.count !== undefined && item.count > 0 && <span className="absolute -right-0.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#315745] px-1 text-[9px] font-black text-white">{item.count > 99 ? "99+" : item.count}</span>}</span>{item.label}</Link>; })}
          <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition ${moreOpen || moreActive ? "text-[#315745]" : "text-slate-400 hover:text-slate-700"}`}><span className={`grid h-7 w-10 place-items-center rounded-xl ${moreOpen || moreActive ? "bg-[#eff4f0]" : ""}`}>{moreOpen ? <X size={18} /> : <Menu size={18} />}</span>Mais</button>
        </div>
      </nav>
    </>
  );
}
