import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  LoaderCircle,
  MapPin,
  Rows3,
} from "lucide-react";
import { Link } from "react-router-dom";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import { adminSupabase as supabase } from "@/lib/adminApi";
import { isSupabaseConfigured } from "@/lib/supabase";

type Reservation = {
  id: string;
  event_date: string;
  start_time?: string | null;
  delivery_date?: string | null;
  delivery_time?: string | null;
  pickup_date?: string | null;
  pickup_time?: string | null;
  address?: string | null;
  venue_type?: string | null;
  status: string;
  customers?: { name?: string | null } | { name?: string | null }[] | null;
};
type Operation = {
  key: string;
  date: string;
  time: string;
  kind: "Entrega" | "Evento" | "Retirada";
  reservation: Reservation;
};
type RangeKey = "Hoje" | "Amanhã" | "Esta semana" | "Este mês";
type ViewKey = "Calendário" | "Lista";

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const displayDate = (value: string, options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }) =>
  new Intl.DateTimeFormat("pt-BR", options).format(new Date(`${value}T12:00:00`));
const nextDate = (value: string) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return dateKey(date);
};
const getCustomer = (reservation: Reservation) =>
  Array.isArray(reservation.customers) ? reservation.customers[0] : reservation.customers;

export default function Agenda() {
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<ViewKey>("Calendário");
  const [range, setRange] = useState<RangeKey>("Esta semana");
  const [activeMonth, setActiveMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return undefined;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      const session = data?.session;
      if (!session) {
        if (active) setReady(true);
        return;
      }
      supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle()
        .then(({ data: admin }) => {
          if (!active) return;
          setAllowed(Boolean(admin));
          setReady(true);
        });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !allowed || !supabase) return;
    let active = true;
    setLoading(true);
    supabase
      .from("appointments")
      .select("id, event_date, start_time, delivery_date, delivery_time, pickup_date, pickup_time, address, venue_type, status, customers(name)")
      .in("status", ["confirmed", "completed"])
      .order("event_date", { ascending: true })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(`Não foi possível carregar a agenda: ${queryError.message}`);
        else setReservations((data || []) as Reservation[]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, allowed]);

  const operations = useMemo(() => reservations.flatMap((reservation) => {
    const eventDate = reservation.event_date;
    const deliveryDate = reservation.delivery_date || eventDate;
    const pickupDate = reservation.pickup_date || nextDate(eventDate);
    return [
      { key: `${reservation.id}-delivery`, date: deliveryDate, time: reservation.delivery_time?.slice(0, 5) || "", kind: "Entrega" as const, reservation },
      { key: `${reservation.id}-event`, date: eventDate, time: reservation.start_time?.slice(0, 5) || "", kind: "Evento" as const, reservation },
      { key: `${reservation.id}-pickup`, date: pickupDate, time: reservation.pickup_time?.slice(0, 5) || "", kind: "Retirada" as const, reservation },
    ];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)), [reservations]);

  const todayKey = dateKey(new Date());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = dateKey(tomorrow);
  const firstOfMonth = new Date(activeMonth.getFullYear(), activeMonth.getMonth(), 1);
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(activeMonth.getFullYear(), activeMonth.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: offset }, () => null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  while (cells.length % 7) cells.push(null);
  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(activeMonth);

  const rangeBounds = useMemo(() => {
    if (range === "Hoje") return [todayKey, todayKey];
    if (range === "Amanhã") return [tomorrowKey, tomorrowKey];
    if (range === "Este mês") {
      const first = new Date(`${selectedDate}T12:00:00`);
      return [dateKey(new Date(first.getFullYear(), first.getMonth(), 1)), dateKey(new Date(first.getFullYear(), first.getMonth() + 1, 0))];
    }
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return [dateKey(monday), dateKey(sunday)];
  }, [range, selectedDate, todayKey, tomorrowKey]);
  const visibleOperations = operations.filter((item) => item.date >= rangeBounds[0] && item.date <= rangeBounds[1]);
  const selectedOperations = operations.filter((item) => item.date === selectedDate);
  const scheduledDates = new Set(operations.map((item) => item.date));

  function moveMonth(amount: number) {
    setActiveMonth((month) => {
      const nextMonth = new Date(month.getFullYear(), month.getMonth() + amount, 1);
      setSelectedDate(dateKey(nextMonth));
      setRange("Este mês");
      return nextMonth;
    });
  }

  if (!isSupabaseConfigured)
    return <main className="grid min-h-screen place-items-center p-5">Configure o Supabase para usar a agenda.</main>;
  if (!ready || (allowed && loading))
    return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-[#477664]" size={28} /></main>;
  if (!allowed)
    return <main className="grid min-h-screen place-items-center p-5"><Link to="/admin" className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white">Acesse o painel como administrador</Link></main>;

  return (
    <AdminWorkspace>
      <section className="mx-auto max-w-7xl">
        <div className="rounded-[1.4rem] border border-[#e9ede9] bg-white p-5 shadow-sm sm:p-7">
          <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><span className="text-[10px] font-black uppercase tracking-[.18em] text-[#477664]">Operação · Agenda</span><h1 className="mt-2 text-2xl font-black tracking-tight text-[#253d33] sm:text-3xl">Agenda operacional</h1><p className="mt-2 text-sm text-slate-500">Eventos, entregas e retiradas das reservas confirmadas.</p></div>
            <div className="inline-flex w-fit rounded-xl border border-[#e9ede9] bg-[#f7f8f6] p-1" role="group" aria-label="Modo de visualização">
              {(["Calendário", "Lista"] as const).map((mode) => <button key={mode} type="button" onClick={() => setView(mode)} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${view === mode ? "bg-white text-[#315745] shadow-sm" : "text-slate-500"}`}>{mode === "Calendário" ? <CalendarDays size={15} /> : <Rows3 size={15} />}{mode}</button>)}
            </div>
          </header>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {(["Hoje", "Amanhã", "Esta semana", "Este mês"] as const).map((item) => <button type="button" key={item} onClick={() => { setRange(item); if (item === "Hoje") setSelectedDate(todayKey); if (item === "Amanhã") setSelectedDate(tomorrowKey); }} className={`rounded-full border px-3 py-2 text-xs font-bold ${range === item ? "border-[#477664] bg-[#eff4f0] text-[#315745]" : "border-[#e9ede9] bg-white text-slate-500 hover:bg-[#f7f8f6]"}`}>{item}</button>)}
            <span className="ml-auto text-xs font-bold text-slate-400">{visibleOperations.length} atividades no período</span>
          </div>
          {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</p>}
          {view === "Calendário" ? <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]">
            <div className="rounded-xl border border-[#e9ede9] p-4 sm:p-5">
              <div className="flex items-center justify-between"><button type="button" aria-label="Mês anterior" onClick={() => moveMonth(-1)} className="grid h-9 w-9 place-items-center rounded-lg border border-[#e9ede9] text-slate-500 hover:bg-[#f7f8f6]"><ArrowLeft size={15} /></button><strong className="capitalize text-sm text-[#3b4941]">{monthLabel}</strong><button type="button" aria-label="Próximo mês" onClick={() => moveMonth(1)} className="grid h-9 w-9 place-items-center rounded-lg border border-[#e9ede9] text-slate-500 hover:bg-[#f7f8f6]"><ArrowRight size={15} /></button></div>
              <div className="mt-5 grid grid-cols-7 text-center text-[10px] font-black uppercase tracking-wide text-slate-400">{["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => <span key={day} className="pb-2">{day}</span>)}</div>
              <div className="grid grid-cols-7 gap-y-1">{cells.map((day, index) => {
                if (!day) return <span key={`empty-${index}`} className="h-11 sm:h-14" />;
                const key = dateKey(new Date(activeMonth.getFullYear(), activeMonth.getMonth(), day));
                const today = key === todayKey;
                const selected = key === selectedDate;
                return <button type="button" key={key} onClick={() => { setSelectedDate(key); setRange("Este mês"); }} aria-pressed={selected} className={`relative mx-auto grid h-10 w-10 place-items-center rounded-full text-sm font-semibold sm:h-12 sm:w-12 ${selected ? "bg-[#477664] text-white" : today ? "border border-[#477664] text-[#315745]" : "text-slate-600 hover:bg-[#eff4f0]"}`}><span>{day}</span>{scheduledDates.has(key) && <i className={`absolute bottom-1 h-1 w-1 rounded-full ${selected ? "bg-white" : "bg-[#bf9150]"}`} />}</button>;
              })}</div>
              <div className="mt-4 flex flex-wrap gap-4 border-t border-[#f0f2f0] pt-4 text-[10px] font-semibold text-slate-400"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-[#477664]" />Hoje</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#bf9150]" />Com atividade</span></div>
            </div>
            <div className="rounded-xl border border-[#e9ede9] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-[#f0f2f0] pb-4"><div><span className="text-[10px] font-black uppercase tracking-[.14em] text-[#477664]">Dia selecionado</span><h2 className="mt-1 text-sm font-bold capitalize text-[#3b4941]">{displayDate(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h2></div><span className="grid h-7 min-w-7 place-items-center rounded-full bg-[#eff4f0] px-2 text-xs font-bold text-[#315745]">{selectedOperations.length}</span></div>
              <div className="mt-4 space-y-3">{selectedOperations.length ? selectedOperations.map((item) => <OperationCard key={item.key} item={item} />) : <div className="grid min-h-44 place-items-center text-center text-slate-400"><div><CalendarDays className="mx-auto" size={22} /><p className="mt-3 text-sm font-bold">Nenhuma atividade neste dia.</p><span className="mt-1 block text-xs">Escolha outra data ou período.</span></div></div>}</div>
            </div>
          </div> : <div className="mt-6 divide-y divide-[#f0f2f0] rounded-xl border border-[#e9ede9]">{visibleOperations.length ? visibleOperations.map((item) => <div key={item.key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"><div className="w-16 shrink-0 text-center"><strong className="block text-lg text-[#315745]">{displayDate(item.date, { day: "2-digit" })}</strong><span className="text-[10px] font-bold uppercase text-slate-400">{displayDate(item.date, { month: "short" }).replace(".", "")}</span></div><div className="min-w-0 flex-1"><OperationCard item={item} /></div></div>) : <div className="grid min-h-44 place-items-center text-center text-sm font-semibold text-slate-400">Nenhuma atividade para este período.</div>}</div>}
          <aside className="mt-6 flex flex-col gap-3 rounded-xl bg-[#f7f8f6] p-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span className="inline-flex items-center gap-2"><Activity size={15} className="text-[#477664]" /> Entrega e retirada usam as datas configuradas em cada reserva.</span><Link to="/admin/reservas" className="font-bold text-[#315745] hover:underline">Abrir reservas →</Link></aside>
        </div>
      </section>
    </AdminWorkspace>
  );
}

function OperationCard({ item }: { item: Operation }) {
  const customer = getCustomer(item.reservation);
  const tone = item.kind === "Entrega" ? "bg-sky-50 text-sky-700" : item.kind === "Retirada" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700";
  return <article className="flex items-start gap-3 rounded-xl border border-[#f0f2f0] bg-white p-3"><span className={`rounded-lg px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wide ${tone}`}>{item.kind}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#3b4941]">{customer?.name || "Cliente não identificado"}</p><p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400"><MapPin size={12} />{item.reservation.address || "Endereço a definir"}{item.reservation.venue_type ? ` · ${item.reservation.venue_type}` : ""}</p></div><span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-slate-500"><Clock3 size={12} />{item.time || "A definir"}</span></article>;
}
