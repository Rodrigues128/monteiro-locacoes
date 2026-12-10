import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ClipboardList,
  Eye,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Save,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import { Link } from "react-router-dom";

/** @typedef {{ id?: string, name?: string, document_number?: string, phone?: string }} Customer */
/** @typedef {{ original_name: string, quantity: number }} ReservationItem */
/** @typedef {{ id: string, event_date: string, start_time?: string | null, end_time?: string | null, delivery_date?: string | null, delivery_time?: string | null, pickup_date?: string | null, pickup_time?: string | null, address?: string | null, venue_type?: string | null, notes?: string | null, total_amount?: number | null, amount_paid?: number | null, third_party_cost?: number | null, monitor_cost?: number | null, other_cost?: number | null, delivered?: boolean, picked_up?: boolean, status: string, customers?: Customer | Customer[], appointment_items?: ReservationItem[] }} Reservation */

const statusLabels = {
  confirmed: "Confirmada",
  completed: "Concluída",
  cancelled: "Cancelada",
  draft: "Rascunho",
};

const statusClasses = {
  confirmed: "bg-cyan-100 text-cyan-800",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-rose-100 text-rose-800",
  draft: "bg-slate-100 text-slate-600",
};

/** @param {string | null | undefined} value */
function formatTime(value) {
  return value ? value.slice(0, 5) : "A definir";
}

/** @param {number | null | undefined} value */
function formatMoney(value) {
  return value === null || value === undefined
    ? "A combinar"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(value);
}

/** @param {Reservation} reservation */
function getCustomer(reservation) {
  return Array.isArray(reservation.customers)
    ? reservation.customers[0]
    : reservation.customers;
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("pt-BR").format(new Date(`${value}T12:00:00`))
    : "A definir";
}

function getWhatsAppUrl(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const number = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${number}`;
}

function getNetAmount(reservation) {
  if (reservation.total_amount === null || reservation.total_amount === undefined) return null;
  return Number(reservation.total_amount)
    - Number(reservation.third_party_cost || 0)
    - Number(reservation.monitor_cost || 0)
    - Number(reservation.other_cost || 0);
}

function getReservationColorStatus(reservation) {
  const total = Number(reservation.total_amount);
  const paid = reservation.total_amount !== null
    && reservation.total_amount !== undefined
    && total > 0
    && Number(reservation.amount_paid || 0) >= total;
  const delivered = Boolean(reservation.delivered);
  const pickedUp = Boolean(reservation.picked_up);

  if (pickedUp && !delivered) {
    return {
      label: "Inconsistente: retirada sem entrega",
      rowClass: "bg-violet-50/70 hover:bg-violet-100/70",
      badgeClass: "bg-violet-100 text-violet-800",
    };
  }
  if (paid && delivered && pickedUp) {
    return {
      label: "Concluída",
      rowClass: "bg-sky-50/70 hover:bg-sky-100/70",
      badgeClass: "bg-sky-100 text-sky-800",
    };
  }
  if (!paid && delivered && pickedUp) {
    return {
      label: "Pagamento em atraso",
      rowClass: "bg-red-50/70 hover:bg-red-100/70",
      badgeClass: "bg-red-100 text-red-800",
    };
  }
  if (paid && delivered) {
    return {
      label: "Aguardando retirada",
      rowClass: "bg-amber-50/70 hover:bg-amber-100/70",
      badgeClass: "bg-amber-100 text-amber-800",
    };
  }
  if (delivered) {
    return {
      label: "Pagamento pendente",
      rowClass: "bg-orange-50/70 hover:bg-orange-100/70",
      badgeClass: "bg-orange-100 text-orange-800",
    };
  }
  if (paid) {
    return {
      label: "Pago · aguardando entrega",
      rowClass: "bg-emerald-50/70 hover:bg-emerald-100/70",
      badgeClass: "bg-emerald-100 text-emerald-800",
    };
  }
  return {
    label: "Pendente",
    rowClass: "bg-slate-50/80 hover:bg-slate-100/80",
    badgeClass: "bg-slate-200 text-slate-700",
  };
}

function StatusConfirmationModal({ action, busy, onCancel, onConfirm }) {
  if (!action) return null;

  const customer = getCustomer(action.reservation);
  const completing = action.status === "completed";
  const Icon = completing ? CheckCircle2 : Ban;
  const title = completing
    ? "Concluir esta reserva?"
    : "Cancelar esta reserva?";
  const description = completing
    ? "O evento será marcado como concluído e continuará disponível no histórico."
    : "A reserva será cancelada e deixará de aparecer como um evento confirmado.";

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-5 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reservation-status-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl"
      >
        <div
          className={`px-6 py-7 text-white sm:px-8 ${completing ? "bg-gradient-to-br from-emerald-500 to-emerald-700" : "bg-gradient-to-br from-rose-500 to-rose-700"}`}
        >
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
              <Icon size={24} />
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 transition hover:bg-white/25 disabled:opacity-50"
              aria-label="Fechar confirmação"
            >
              <X size={18} />
            </button>
          </div>
          <p className="mt-5 text-xs font-black uppercase tracking-[.18em] text-white/75">
            Atualizar reserva
          </p>
          <h2
            id="reservation-status-title"
            className="mt-2 text-3xl font-black tracking-[-.04em]"
          >
            {title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/85">
            {description}
          </p>
        </div>
        <div className="space-y-5 p-6 sm:p-8">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-black uppercase tracking-wide text-slate-400">
              Reserva de
            </p>
            <p className="mt-1 font-black text-slate-900">
              {customer?.name || "Cliente não identificado"}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-500">
              {new Intl.DateTimeFormat("pt-BR").format(
                new Date(`${action.reservation.event_date}T12:00:00`),
              )}{" "}
              · {action.reservation.appointment_items?.length || 0} produtos
            </p>
          </div>
          {!completing && (
            <div className="flex gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm leading-relaxed text-rose-800">
              <TriangleAlert className="mt-0.5 shrink-0" size={18} /> Esta ação
              altera o status da reserva. Você poderá consultá-la no histórico
              depois.
            </div>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-60 ${completing ? "bg-slate-950 hover:bg-slate-800" : "bg-rose-600 hover:bg-rose-700"}`}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <Icon size={17} />
              )}
              {busy
                ? "Atualizando..."
                : completing
                  ? "Concluir reserva"
                  : "Cancelar reserva"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function Reservations() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(null);
  const [reservations, setReservations] = useState(
    /** @type {Reservation[]} */ [],
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [editingReservation, setEditingReservation] = useState(null);
  const [financialDetailsReservation, setFinancialDetailsReservation] = useState(null);
  const [editData, setEditData] = useState(null);
  const [editBusy, setEditBusy] = useState(false);
  const [trackingBusyId, setTrackingBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setNotice("");
    try {
      const { data: readyReviews, error: reviewsError } = await supabase
        .from("appointment_messages")
        .select("id")
        .eq("status", "ready_to_confirm");
      if (reviewsError) throw reviewsError;

      const creationResults = await Promise.all(
        (readyReviews || []).map(({ id }) =>
          supabase.rpc("confirm_appointment_message", { p_message_id: id }),
        ),
      );
      const failedCreations = creationResults.filter((result) => result.error);

      const { data, error } = await supabase
        .from("appointments")
        .select(
          "id, event_date, start_time, end_time, delivery_date, delivery_time, pickup_date, pickup_time, address, venue_type, notes, total_amount, amount_paid, third_party_cost, monitor_cost, other_cost, delivered, picked_up, status, customers(name, document_number, phone), appointment_items(quantity, original_name)",
        )
        .order("event_date", { ascending: true });
      if (error) throw error;
      setReservations(/** @type {Reservation[]} */ data || []);
      if (failedCreations.length) {
        setNotice(
          `${failedCreations.length} revisão(ões) pronta(s) não puderam virar reserva. Abra “Revisar mensagens” para conferir os dados.`,
        );
      }
    } catch (error) {
      setNotice(`Não foi possível carregar as reservas: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setIsAdmin(false);
      return;
    }
    supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setIsAdmin(Boolean(data)));
  }, [session]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  const filteredReservations = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return reservations.filter((reservation) => {
      const customer = getCustomer(reservation);
      const matchesStatus =
        statusFilter === "all" || reservation.status === statusFilter;
      const haystack = [
        customer?.name,
        customer?.document_number,
        customer?.phone,
        reservation.address,
        reservation.venue_type,
        reservation.notes,
        ...(reservation.appointment_items || []).map((item) => item.original_name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return (
        matchesStatus &&
        (!normalizedQuery || haystack.includes(normalizedQuery))
      );
    });
  }, [query, reservations, statusFilter]);

  const performStatusUpdate = async (reservation, status) => {
    const label = statusLabels[status] || status;
    setStatusBusy(true);
    try {
      const { error } = await supabase
        .from("appointments")
        .update({ status })
        .eq("id", reservation.id);
      if (error) throw error;
      setNotice(`Reserva marcada como ${label.toLocaleLowerCase("pt-BR")}.`);
      load();
    } catch (error) {
      setNotice(`Não foi possível atualizar o status: ${error.message}`);
    } finally {
      setStatusBusy(false);
      setPendingAction(null);
    }
  };

  const openEditor = (reservation) => {
    setNotice("");
    setEditingReservation(reservation);
    setEditData({
      delivery_date: reservation.delivery_date || "",
      delivery_time: reservation.delivery_time?.slice(0, 5) || "",
      pickup_date: reservation.pickup_date || "",
      pickup_time: reservation.pickup_time?.slice(0, 5) || "",
      address: reservation.address || "",
      venue_type: reservation.venue_type || "",
      notes: reservation.notes || "",
      total_amount:
        reservation.total_amount === null || reservation.total_amount === undefined
          ? ""
          : String(reservation.total_amount),
      amount_paid: String(reservation.amount_paid ?? 0),
      third_party_cost: String(reservation.third_party_cost ?? 0),
      monitor_cost: String(reservation.monitor_cost ?? 0),
      other_cost: String(reservation.other_cost ?? 0),
    });
  };

  const saveOperationalDetails = async (event) => {
    event.preventDefault();
    if (!editingReservation || !editData) return;
    const amountPaid = Number(editData.amount_paid || 0);
    const totalAmount = editData.total_amount === "" ? null : Number(editData.total_amount);
    const thirdPartyCost = Number(editData.third_party_cost || 0);
    const monitorCost = Number(editData.monitor_cost || 0);
    const otherCost = Number(editData.other_cost || 0);
    if (!Number.isFinite(amountPaid) || amountPaid < 0 || (totalAmount !== null && (!Number.isFinite(totalAmount) || totalAmount < 0)) || !Number.isFinite(thirdPartyCost) || thirdPartyCost < 0 || !Number.isFinite(monitorCost) || monitorCost < 0 || !Number.isFinite(otherCost) || otherCost < 0) {
      setNotice("Informe valores válidos e iguais ou maiores que zero.");
      return;
    }

    setEditBusy(true);
    setNotice("");
    try {
      const { error } = await supabase
        .from("appointments")
        .update({
          delivery_date: editData.delivery_date || null,
          delivery_time: editData.delivery_time || null,
          pickup_date: editData.pickup_date || null,
          pickup_time: editData.pickup_time || null,
          address: editData.address.trim() || null,
          venue_type: editData.venue_type.trim() || null,
          notes: editData.notes.trim() || null,
          total_amount: totalAmount,
          amount_paid: amountPaid,
          third_party_cost: thirdPartyCost,
          monitor_cost: monitorCost,
          other_cost: otherCost,
        })
        .eq("id", editingReservation.id);
      if (error) throw error;
      setEditingReservation(null);
      setEditData(null);
      await load();
      setNotice("Dados da reserva atualizados.");
    } catch (error) {
      setNotice(`Não foi possível atualizar a reserva: ${error.message}`);
    } finally {
      setEditBusy(false);
    }
  };

  const toggleTrackingStatus = async (reservation, field, label) => {
    setTrackingBusyId(reservation.id);
    setNotice("");
    try {
      const nextValue = !reservation[field];
      const updates =
        field === "picked_up" && nextValue
          ? { [field]: nextValue, delivered: true }
          : { [field]: nextValue };
      const { error } = await supabase
        .from("appointments")
        .update(updates)
        .eq("id", reservation.id);
      if (error) throw error;
      setReservations((current) =>
        current.map((item) =>
          item.id === reservation.id ? { ...item, ...updates } : item,
        ),
      );
      setNotice(
        field === "picked_up" && nextValue
          ? "Retirada registrada; entrega também marcada."
          : `${label}: ${nextValue ? "sim" : "não"}.`,
      );
    } catch (error) {
      setNotice(`Não foi possível atualizar ${label.toLocaleLowerCase("pt-BR")}: ${error.message}`);
    } finally {
      setTrackingBusyId("");
    }
  };

  if (!isSupabaseConfigured)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        Configure o Supabase para usar as reservas.
      </main>
    );
  if (!session)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <Link
          to="/admin"
          className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white"
        >
          Entre no painel administrativo primeiro
        </Link>
      </main>
    );
  if (isAdmin === null)
    return (
      <main className="grid min-h-screen place-items-center">
        Verificando permissões...
      </main>
    );
  if (!isAdmin)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        Acesso restrito a administradores.
      </main>
    );

  return (
    <AdminWorkspace>
      <div className="w-full max-w-none">
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#008fc0]"
          >
            <ArrowLeft size={16} /> Voltar ao painel
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/admin/agendamentos/revisar"
              className="text-sm font-bold text-[#008fc0]"
            >
              Revisar mensagens
            </Link>
            <Link
              to="/admin/agendamentos"
              className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white"
            >
              Importar mensagem
            </Link>
          </div>
        </div>

        <header className="mt-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-black uppercase tracking-[.2em] text-[#00BFFF]">
              Agenda interna
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-[-.04em]">
              Reservas
            </h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-slate-500">
              Acompanhe as reservas confirmadas e mantenha o status do evento
              atualizado.
            </p>
          </div>
          <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
              Confirmadas
            </p>
            <p className="mt-1 text-2xl font-black">
              {
                reservations.filter(
                  (reservation) => reservation.status === "confirmed",
                ).length
              }
            </p>
          </div>
        </header>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row">
            <label className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar por cliente, telefone ou endereço"
                className="w-full rounded-2xl bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium outline-none focus:ring-2 focus:ring-cyan-200"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                ["all", "Todas"],
                ["confirmed", "Confirmadas"],
                ["completed", "Concluídas"],
                ["cancelled", "Canceladas"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setStatusFilter(value)}
                  className={`rounded-xl px-4 py-3 text-sm font-bold transition ${statusFilter === value ? "bg-[#00BFFF] text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold" aria-label="Legenda das cores das reservas">
            {[
              ["bg-slate-200 text-slate-700", "Cinza · pendente"],
              ["bg-emerald-100 text-emerald-800", "Verde · pago, aguardando entrega"],
              ["bg-amber-100 text-amber-800", "Amarelo · aguardando retirada"],
              ["bg-orange-100 text-orange-800", "Laranja · pagamento pendente"],
              ["bg-red-100 text-red-800", "Vermelho · pagamento em atraso"],
              ["bg-sky-100 text-sky-800", "Azul · concluída"],
              ["bg-violet-100 text-violet-800", "Roxo · dados inconsistentes"],
            ].map(([className, label]) => (
              <span key={label} className={`rounded-full px-2.5 py-1 ${className}`}>
                {label}
              </span>
            ))}
          </div>
        </section>

        {notice && (
          <p className="mt-5 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white">
            {notice}
          </p>
        )}

        {loading ? (
          <div className="mt-8 grid min-h-64 place-items-center rounded-3xl bg-white">
            <LoaderCircle className="animate-spin text-[#00BFFF]" size={28} />
          </div>
        ) : !filteredReservations.length ? (
          <section className="mt-8 grid min-h-80 place-items-center rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div>
              <ClipboardList className="mx-auto text-[#00BFFF]" size={34} />
              <h2 className="mt-4 text-xl font-black">
                Nenhuma reserva encontrada
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                Importe uma mensagem, revise os dados e confirme a primeira
                reserva.
              </p>
            </div>
          </section>
        ) : (
          <div className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-[1750px] w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-4">Evento</th>
                    <th className="px-4 py-4">Entrega</th>
                    <th className="px-4 py-4">Retirada</th>
                    <th className="px-4 py-4">Cliente</th>
                    <th className="px-4 py-4">WhatsApp</th>
                    <th className="px-4 py-4">Endereço / tipo</th>
                    <th className="px-4 py-4">Observações</th>
                    <th className="px-4 py-4">Serviços</th>
                    <th className="px-4 py-4">Valor líquido</th>
                    <th className="px-4 py-4">Entregue</th>
                    <th className="px-4 py-4">Retirado</th>
                    <th className="px-4 py-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReservations.map((reservation) => {
                    const customer = getCustomer(reservation);
                    const whatsappUrl = getWhatsAppUrl(customer?.phone);
                    const canComplete = reservation.status === "confirmed";
                    const colorStatus = getReservationColorStatus(reservation);
                    return (
                      <tr key={reservation.id} className={`align-top transition-colors ${colorStatus.rowClass}`}>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-black text-slate-900">{formatDate(reservation.event_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatTime(reservation.start_time)}{reservation.end_time ? `–${formatTime(reservation.end_time)}` : ""}
                          </p>
                          <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses[reservation.status] || statusClasses.draft}`}>
                            {statusLabels[reservation.status] || reservation.status}
                          </span>
                          <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${colorStatus.badgeClass}`}>
                            {colorStatus.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-semibold text-slate-700">{formatDate(reservation.delivery_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">{formatTime(reservation.delivery_time)}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-semibold text-slate-700">{formatDate(reservation.pickup_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">{formatTime(reservation.pickup_time)}</p>
                        </td>
                        <td className="max-w-48 px-4 py-4 font-bold text-slate-900">{customer?.name || "Cliente não identificado"}</td>
                        <td className="whitespace-nowrap px-4 py-4">
                          {whatsappUrl ? (
                            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-100" aria-label={`Abrir WhatsApp de ${customer?.name || "cliente"}`}>
                              <MessageCircle size={16} /> {customer.phone}
                            </a>
                          ) : <span className="text-slate-400">Sem celular</span>}
                        </td>
                        <td className="max-w-64 px-4 py-4">
                          <p className="font-medium text-slate-700">{reservation.address || "Endereço não informado"}</p>
                          <p className="mt-1 text-xs text-slate-500">{reservation.venue_type || "Tipo não informado"}</p>
                        </td>
                        <td className="max-w-56 whitespace-normal px-4 py-4 text-slate-600">{reservation.notes || "—"}</td>
                        <td className="max-w-64 whitespace-normal px-4 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {(reservation.appointment_items || []).map((item, index) => (
                              <span key={`${item.original_name}-${index}`} className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-800">
                                {item.quantity}× {item.original_name}
                              </span>
                            ))}
                            {!reservation.appointment_items?.length && <span className="text-slate-400">—</span>}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <div className="flex items-center gap-2 font-black text-slate-900">
                            <span>
                              {formatMoney(getNetAmount(reservation))}
                            </span>
                            <button
                              type="button"
                              onClick={() => setFinancialDetailsReservation(reservation)}
                              className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-cyan-50 hover:text-[#008fc0]"
                              aria-label={`Ver composição financeira da reserva de ${customer?.name || "cliente"}`}
                              title="Ver composição do valor"
                            >
                              <Eye size={17} />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <button type="button" disabled={trackingBusyId === reservation.id} onClick={() => toggleTrackingStatus(reservation, "delivered", "Entrega realizada")} aria-pressed={Boolean(reservation.delivered)} className={`rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50 ${reservation.delivered ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                            {reservation.delivered ? "Sim" : "Não"}
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <button type="button" disabled={trackingBusyId === reservation.id} onClick={() => toggleTrackingStatus(reservation, "picked_up", "Retirada realizada")} aria-pressed={Boolean(reservation.picked_up)} className={`rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50 ${reservation.picked_up ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                            {reservation.picked_up ? "Sim" : "Não"}
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-2">
                            <button type="button" onClick={() => openEditor(reservation)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                              <Pencil size={14} /> Editar
                            </button>
                            {canComplete && <button type="button" onClick={() => setPendingAction({ reservation, status: "completed" })} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700"><CheckCircle2 size={14} /> Concluir</button>}
                            {reservation.status === "confirmed" && <button type="button" onClick={() => setPendingAction({ reservation, status: "cancelled" })} className="text-xs font-bold text-rose-600">Cancelar</button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-100 px-4 py-3 text-xs font-medium text-slate-500">Deslize horizontalmente para ver todas as colunas. Clique no olho para ver o cálculo do valor líquido ou em “Editar” para alterar horários, observações e valores.</p>
          </div>
        )}
      </div>
      <StatusConfirmationModal
        action={pendingAction}
        busy={statusBusy}
        onCancel={() => setPendingAction(null)}
        onConfirm={() =>
          performStatusUpdate(pendingAction.reservation, pendingAction.status)
        }
      />
      {financialDetailsReservation && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFinancialDetailsReservation(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-financial-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.18em] text-[#008fc0]">Composição financeira</p>
                <h2 id="reservation-financial-title" className="mt-2 text-2xl font-black text-slate-900">
                  {getCustomer(financialDetailsReservation)?.name || "Reserva"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFinancialDetailsReservation(null)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Fechar composição financeira"
              >
                <X size={20} />
              </button>
            </div>
            <dl className="mt-6 space-y-3">
              <div className="flex justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3">
                <dt className="text-slate-600">Valor total</dt>
                <dd className="font-bold text-slate-900">{formatMoney(financialDetailsReservation.total_amount)}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-slate-600">Valor pago</dt>
                <dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.amount_paid || 0)}</dd>
              </div>
              {financialDetailsReservation.total_amount !== null && financialDetailsReservation.total_amount !== undefined && (
                <div className="flex justify-between gap-4 px-4 py-2">
                  <dt className="text-slate-600">Saldo a receber</dt>
                  <dd className="font-semibold text-slate-800">{formatMoney(Math.max(0, Number(financialDetailsReservation.total_amount) - Number(financialDetailsReservation.amount_paid || 0)))}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-slate-600">Gasto com terceiro</dt>
                <dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.third_party_cost || 0)}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-slate-600">Gasto com monitor</dt>
                <dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.monitor_cost || 0)}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-slate-600">Outros gastos</dt>
                <dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.other_cost || 0)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-slate-200 px-4 pt-4">
                <dt className="font-black text-slate-900">Valor líquido</dt>
                <dd className="font-black text-[#008fc0]">
                  {formatMoney(getNetAmount(financialDetailsReservation))}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              O valor líquido é o valor total menos os gastos com terceiro, monitor e outros.
            </p>
          </section>
        </div>
      )}
      {editingReservation && editData && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !editBusy) { setEditingReservation(null); setEditData(null); } }}>
          <section role="dialog" aria-modal="true" aria-labelledby="reservation-edit-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.18em] text-[#008fc0]">Reserva · {getCustomer(editingReservation)?.name || "Cliente"}</p>
                <h2 id="reservation-edit-title" className="mt-2 text-2xl font-black text-slate-900">Editar operação e pagamento</h2>
              </div>
              <button type="button" disabled={editBusy} onClick={() => { setEditingReservation(null); setEditData(null); }} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar edição"><X size={20} /></button>
            </div>
            <form className="mt-6 space-y-5" onSubmit={saveOperationalDetails}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-bold text-slate-700">Data de entrega<input type="date" value={editData.delivery_date} onChange={(event) => setEditData({ ...editData, delivery_date: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Horário de entrega<input type="time" value={editData.delivery_time} onChange={(event) => setEditData({ ...editData, delivery_time: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Data de retirada<input type="date" value={editData.pickup_date} onChange={(event) => setEditData({ ...editData, pickup_date: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Horário de retirada<input type="time" value={editData.pickup_time} onChange={(event) => setEditData({ ...editData, pickup_time: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700 sm:col-span-2">Endereço<input type="text" value={editData.address} onChange={(event) => setEditData({ ...editData, address: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700 sm:col-span-2">Tipo de endereço<input type="text" value={editData.venue_type} onChange={(event) => setEditData({ ...editData, venue_type: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" placeholder="Ex.: residência, salão ou área rural" /></label>
                <label className="text-sm font-bold text-slate-700">Valor total (R$)<input type="number" min="0" step="0.01" value={editData.total_amount} onChange={(event) => setEditData({ ...editData, total_amount: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Sinal / valor já pago (R$)<input type="number" min="0" step="0.01" value={editData.amount_paid} onChange={(event) => setEditData({ ...editData, amount_paid: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Gasto com terceiro (R$)<input type="number" min="0" step="0.01" value={editData.third_party_cost} onChange={(event) => setEditData({ ...editData, third_party_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Gasto com monitor (R$)<input type="number" min="0" step="0.01" value={editData.monitor_cost} onChange={(event) => setEditData({ ...editData, monitor_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Outros gastos (R$)<input type="number" min="0" step="0.01" value={editData.other_cost} onChange={(event) => setEditData({ ...editData, other_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
              </div>
              <label className="block text-sm font-bold text-slate-700">Observações<textarea rows={4} value={editData.notes} onChange={(event) => setEditData({ ...editData, notes: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" placeholder="Instruções para entrega, retirada ou montagem" /></label>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" disabled={editBusy} onClick={() => { setEditingReservation(null); setEditData(null); }} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">Cancelar</button>
                <button type="submit" disabled={editBusy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{editBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}{editBusy ? "Salvando..." : "Salvar alterações"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminWorkspace>
  );
}
