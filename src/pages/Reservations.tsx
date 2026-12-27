import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Ban,
  Check,
  ClipboardList,
  Copy,
  Hash,
  ExternalLink,
  Eye,
  Info,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Search,
  TriangleAlert,
  Trash2,
  X,
} from "lucide-react";
import { formatPersonName } from "@/lib/appointmentParser";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import ActionNotice from "@/components/admin/ActionNotice";
import { Link } from "react-router-dom";

/** @typedef {{ id?: string, name?: string, document_number?: string, phone?: string }} Customer */
/** @typedef {{ id?: string, product_id?: string | null, original_name: string, quantity: number, unit_amount?: number | null }} ReservationItem */
/** @typedef {{ id: string, name: string, color: string }} ReservationLabel */
/** @typedef {{ id: string, message_id?: string | null, event_date: string, start_time?: string | null, end_time?: string | null, delivery_date?: string | null, delivery_time?: string | null, pickup_date?: string | null, pickup_time?: string | null, address?: string | null, venue_type?: string | null, notes?: string | null, cancellation_reason?: string | null, total_amount?: number | null, amount_paid?: number | null, amount_paid_cash?: number | null, amount_paid_pix?: number | null, amount_paid_other?: number | null, third_party_cost?: number | null, monitor_cost?: number | null, other_cost?: number | null, delivered?: boolean, picked_up?: boolean, status: string, customers?: Customer | Customer[], appointment_items?: ReservationItem[], labels?: ReservationLabel[] }} Reservation */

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

function getReservationSortTime(reservation) {
  return reservation.start_time?.slice(0, 5)
    || reservation.delivery_time?.slice(0, 5)
    || reservation.pickup_time?.slice(0, 5)
    || "99:99";
}

function getWhatsAppUrl(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const number = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${number}`;
}

function getMapsUrl(address, venueType) {
  const query = `${address || ""} ${venueType || ""}`.trim();
  return query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : "";
}

function getNetAmount(reservation) {
  if (reservation.total_amount === null || reservation.total_amount === undefined) return null;
  return Number(reservation.total_amount)
    - Number(reservation.third_party_cost || 0)
    - Number(reservation.monitor_cost || 0)
    - Number(reservation.other_cost || 0);
}

function getTotalPaid(reservation) {
  return Number(reservation.amount_paid_cash || 0)
    + Number(reservation.amount_paid_pix || 0)
    + Number(reservation.amount_paid_other || 0);
}

function getDerivedStatus(reservation, amountPaid = getTotalPaid(reservation)) {
  if (reservation.status === "cancelled") return "cancelled";
  const total = Number(reservation.total_amount);
  const paid = reservation.total_amount !== null
    && reservation.total_amount !== undefined
    && total > 0
    && amountPaid >= total;
  return paid && reservation.delivered && reservation.picked_up ? "completed" : "confirmed";
}

function getReservationColorStatus(reservation) {
  const total = Number(reservation.total_amount);
  const paid = reservation.total_amount !== null
    && reservation.total_amount !== undefined
    && total > 0
    && getTotalPaid(reservation) >= total;
  const delivered = Boolean(reservation.delivered);
  const pickedUp = Boolean(reservation.picked_up);

  if (pickedUp && !delivered) {
    return "bg-violet-200/80 hover:bg-violet-300/90";
  }
  if (paid && delivered && pickedUp) {
    return "bg-sky-200/80 hover:bg-sky-300/90";
  }
  if (!paid && delivered && pickedUp) {
    return "bg-rose-200/80 hover:bg-rose-300/90";
  }
  if (paid && delivered) {
    return "bg-amber-200/80 hover:bg-amber-300/90";
  }
  if (delivered) {
    return "bg-orange-200/80 hover:bg-orange-300/90";
  }
  if (paid) {
    return "bg-emerald-200/80 hover:bg-emerald-300/90";
  }
  return "bg-slate-200/80 hover:bg-slate-300/90";
}

function CancellationModal({ action, reason, busy, onCancel, onConfirm, onReasonChange }) {
  if (!action) return null;

  const customer = getCustomer(action.reservation);

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-5 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reservation-cancel-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl"
      >
        <div className="bg-gradient-to-br from-rose-500 to-rose-700 px-6 py-7 text-white sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
              <Ban size={24} />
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
            Cancelamento
          </p>
          <h2
            id="reservation-cancel-title"
            className="mt-2 text-3xl font-black tracking-[-.04em]"
          >
            Cancelar esta reserva?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/85">
            Ela ficará no filtro “Canceladas”. Os valores recebidos serão mantidos no histórico.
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
          <label className="block text-sm font-bold text-slate-700">
            Motivo do cancelamento
            <textarea required minLength={3} rows={3} value={reason} onChange={(event) => onReasonChange(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" placeholder="Ex.: cliente desistiu, evento adiado..." />
          </label>
          <div className="flex gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm leading-relaxed text-rose-800">
            <TriangleAlert className="mt-0.5 shrink-0" size={18} /> O motivo ficará registrado para consulta. Nenhum valor recebido será apagado.
          </div>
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <Ban size={17} />
              )}
              {busy ? "Cancelando..." : "Confirmar cancelamento"}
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
  const [labels, setLabels] = useState(/** @type {ReservationLabel[]} */ ([]));
  const [labelFilter, setLabelFilter] = useState("");
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState("#ec4899");
  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [labelBusy, setLabelBusy] = useState(false);
  const [labelSelectionBusyId, setLabelSelectionBusyId] = useState("");
  const [labelPicker, setLabelPicker] = useState(/** @type {{ reservationId: string, top: number, left: number } | null} */ (null));
  const [labelPickerSearch, setLabelPickerSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedEventDate, setSelectedEventDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [copiedReservationId, setCopiedReservationId] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [pendingDeleteReservation, setPendingDeleteReservation] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [editingReservation, setEditingReservation] = useState(null);
  const [financialDetailsReservation, setFinancialDetailsReservation] = useState(null);
  const [editData, setEditData] = useState(null);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [productToAdd, setProductToAdd] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [trackingBusyId, setTrackingBusyId] = useState("");

  useEffect(() => {
    if (!labelPicker) return undefined;
    const handlePointerDown = (event) => {
      if (!event.target.closest?.("[data-label-picker]")) {
        setLabelPicker(null);
        setLabelPickerSearch("");
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setLabelPicker(null);
        setLabelPickerSearch("");
      }
    };
    const handleScroll = () => {
      setLabelPicker(null);
      setLabelPickerSearch("");
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [labelPicker]);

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
          "id, message_id, event_date, start_time, end_time, delivery_date, delivery_time, pickup_date, pickup_time, address, venue_type, notes, cancellation_reason, cancelled_at, total_amount, amount_paid, amount_paid_cash, amount_paid_pix, amount_paid_other, third_party_cost, monitor_cost, other_cost, delivered, picked_up, status, customers(id, name, document_number, phone), appointment_items(id, product_id, quantity, original_name, unit_amount)",
        )
        .order("event_date", { ascending: true });
      if (error) throw error;
      const [{ data: labelData, error: labelError }, { data: assignments, error: assignmentError }] = await Promise.all([
        supabase.from("reservation_labels").select("id, name, color").order("name"),
        supabase.from("appointment_label_assignments").select("appointment_id, label_id"),
      ]);
      if (labelError) throw labelError;
      if (assignmentError) throw assignmentError;
      const loadedLabels = /** @type {ReservationLabel[]} */ (labelData || []);
      const labelsById = new Map(loadedLabels.map((label) => [label.id, label]));
      const labelsByAppointment = new Map();
      (assignments || []).forEach(({ appointment_id, label_id }) => {
        const label = labelsById.get(label_id);
        if (!label) return;
        labelsByAppointment.set(appointment_id, [...(labelsByAppointment.get(appointment_id) || []), label]);
      });
      const { data: productData, error: productsError } = await supabase
        .from("products")
        .select("id, name, price")
        .eq("active", true)
        .order("name");
      if (productsError) throw productsError;
      setCatalogProducts(productData || []);
      setLabels(loadedLabels);
      setReservations((/** @type {Reservation[]} */ (data || [])).map((reservation) => ({ ...reservation, labels: labelsByAppointment.get(reservation.id) || [] })));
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
      const matchesStatus = statusFilter === "all"
        || getDerivedStatus(reservation) === statusFilter;
      const matchesDate = selectedEventDate
        ? reservation.event_date === selectedEventDate
        : reservation.event_date.startsWith(selectedMonth);
      const haystack = [
        customer?.name,
        customer?.document_number,
        customer?.phone,
        reservation.address,
        reservation.venue_type,
        reservation.notes,
        reservation.cancellation_reason,
        ...(reservation.appointment_items || []).map((item) => item.original_name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return (
        matchesStatus &&
        matchesDate &&
        (!labelFilter || (reservation.labels || []).some((label) => label.id === labelFilter)) &&
        (!normalizedQuery || haystack.includes(normalizedQuery))
      );
    }).sort((a, b) => a.event_date.localeCompare(b.event_date)
      || getReservationSortTime(a).localeCompare(getReservationSortTime(b))
      || (getCustomer(a)?.name || "").localeCompare(getCustomer(b)?.name || "", "pt-BR"));
  }, [labelFilter, query, reservations, selectedEventDate, selectedMonth, statusFilter]);

  const selectedDayClientCount = useMemo(() => {
    if (!selectedEventDate) return null;
    const clients = new Set(reservations
      .filter((reservation) => reservation.event_date === selectedEventDate && getDerivedStatus(reservation) !== "cancelled")
      .map((reservation) => {
        const customer = getCustomer(reservation);
        return customer?.id || customer?.phone || customer?.name?.trim().toLocaleLowerCase("pt-BR") || reservation.id;
      }));
    return clients.size;
  }, [reservations, selectedEventDate]);

  const copyDayMaterials = async (detailByCustomer) => {
    if (!selectedEventDate) return;
    const dayReservations = reservations
      .filter((reservation) => reservation.event_date === selectedEventDate && getDerivedStatus(reservation) !== "cancelled")
      .sort((a, b) => (a.delivery_time || "").localeCompare(b.delivery_time || ""));
    const headingDate = selectedEventDate.split("-").reverse().map((part, index) => index === 0 ? part : part.slice(-2)).join(".");
    const lines = [`*BRINQUEDOS ALUGADOS ${headingDate}*`, "", `Clientes: ${selectedDayClientCount || 0}`, ""];

    if (detailByCustomer) {
      const customers = new Map();
      dayReservations.forEach((reservation) => {
        const customer = getCustomer(reservation);
        const key = customer?.id || customer?.phone || customer?.name?.trim().toLocaleLowerCase("pt-BR") || reservation.id;
        if (!customers.has(key)) customers.set(key, { name: customer?.name || "Cliente não identificado", items: new Map() });
        const customerGroup = customers.get(key);
        (reservation.appointment_items || []).forEach((item) => {
          const name = item.original_name.trim();
          const itemKey = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ");
          const existing = customerGroup.items.get(itemKey);
          if (existing) existing.quantity += Number(item.quantity) || 0;
          else customerGroup.items.set(itemKey, { name, quantity: Number(item.quantity) || 0 });
        });
      });
      customers.forEach((customer) => {
        lines.push(formatPersonName(customer.name));
        customer.items.forEach((item) => lines.push(`• ${item.quantity}× ${item.name}`));
        lines.push("");
      });
    } else {
      const materials = new Map();
      dayReservations.forEach((reservation) => {
        (reservation.appointment_items || []).forEach((item) => {
          const name = item.original_name.trim();
          const itemKey = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ");
          const existing = materials.get(itemKey);
          if (existing) existing.quantity += Number(item.quantity) || 0;
          else materials.set(itemKey, { name, quantity: Number(item.quantity) || 0 });
        });
      });
      materials.forEach((item) => lines.push(`- ${item.quantity} ${item.name}`));
    }

    const copyKey = detailByCustomer ? "day:detail" : "day:summary";
    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      setCopiedReservationId(copyKey);
      setNotice(`Lista ${detailByCustomer ? "detalhada" : "simplificada"} dos materiais copiada.`);
      window.setTimeout(() => setCopiedReservationId((current) => current === copyKey ? "" : current), 2000);
    } catch {
      setNotice("Não foi possível copiar a lista. Verifique a permissão de área de transferência do navegador.");
    }
  };

  const performCancellation = async () => {
    if (!pendingAction?.reservation || cancellationReason.trim().length < 3) {
      setNotice("Informe o motivo do cancelamento.");
      return;
    }
    setStatusBusy(true);
    setNotice("");
    try {
      const { error } = await supabase
        .from("appointments")
        .update({
          status: "cancelled",
          cancellation_reason: cancellationReason.trim(),
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", pendingAction.reservation.id);
      if (error) throw error;
      setPendingAction(null);
      setCancellationReason("");
      setEditingReservation(null);
      setEditData(null);
      await load();
      setNotice("Reserva cancelada; motivo e recebimentos foram mantidos no histórico.");
    } catch (error) {
      setNotice(`Não foi possível cancelar a reserva: ${error.message}`);
    } finally {
      setStatusBusy(false);
    }
  };

  const performDelete = async () => {
    if (!pendingDeleteReservation) return;
    setDeleteBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.rpc("delete_appointment", {
        p_appointment_id: pendingDeleteReservation.id,
      });
      if (error) throw error;
      setPendingDeleteReservation(null);
      if (editingReservation?.id === pendingDeleteReservation.id) {
        setEditingReservation(null);
        setEditData(null);
      }
      if (financialDetailsReservation?.id === pendingDeleteReservation.id) {
        setFinancialDetailsReservation(null);
      }
      await load();
      setNotice("Reserva excluída.");
    } catch (error) {
      setNotice(`Não foi possível excluir a reserva: ${error.message}`);
    } finally {
      setDeleteBusy(false);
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
      amount_paid_cash: String(reservation.amount_paid_cash ?? 0),
      amount_paid_pix: String(reservation.amount_paid_pix ?? 0),
      amount_paid_other: String(reservation.amount_paid_other ?? 0),
      third_party_cost: String(reservation.third_party_cost ?? 0),
      monitor_cost: String(reservation.monitor_cost ?? 0),
      other_cost: String(reservation.other_cost ?? 0),
      labelIds: (reservation.labels || []).map((label) => label.id),
      services: (reservation.appointment_items || []).map((item) => ({ ...item })),
      removed_service_ids: [],
    });
    setProductToAdd("");
  };

  const changeService = (index, field, value) => {
    setEditData((current) => ({
      ...current,
      services: current.services.map((item, itemIndex) => itemIndex === index
        ? { ...item, [field]: value }
        : item),
    }));
  };

  const addCatalogService = () => {
    const product = catalogProducts.find((item) => item.id === productToAdd);
    if (!product) return;
    setEditData((current) => ({
      ...current,
      services: [...current.services, { product_id: product.id, original_name: product.name, quantity: 1, unit_amount: product.price }],
    }));
    setProductToAdd("");
  };

  const removeService = (index) => {
    setEditData((current) => {
      const item = current.services[index];
      return {
        ...current,
        services: current.services.filter((_, itemIndex) => itemIndex !== index),
        removed_service_ids: item?.id ? [...current.removed_service_ids, item.id] : current.removed_service_ids,
      };
    });
  };

  const saveOperationalDetails = async (event) => {
    event.preventDefault();
    if (!editingReservation || !editData) return;
    const amountPaidCash = Number(editData.amount_paid_cash || 0);
    const amountPaidPix = Number(editData.amount_paid_pix || 0);
    const amountPaidOther = Number(editData.amount_paid_other || 0);
    const amountPaid = amountPaidCash + amountPaidPix + amountPaidOther;
    const totalAmount = editData.total_amount === "" ? null : Number(editData.total_amount);
    const thirdPartyCost = Number(editData.third_party_cost || 0);
    const monitorCost = Number(editData.monitor_cost || 0);
    const otherCost = Number(editData.other_cost || 0);
    const invalidServices = !editData.services.length || editData.services.some((item) => !item.original_name.trim() || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1);
    if (invalidServices || ![amountPaidCash, amountPaidPix, amountPaidOther].every((amount) => Number.isFinite(amount) && amount >= 0) || (totalAmount !== null && (!Number.isFinite(totalAmount) || totalAmount < 0)) || !Number.isFinite(thirdPartyCost) || thirdPartyCost < 0 || !Number.isFinite(monitorCost) || monitorCost < 0 || !Number.isFinite(otherCost) || otherCost < 0) {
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
          amount_paid_cash: amountPaidCash,
          amount_paid_pix: amountPaidPix,
          amount_paid_other: amountPaidOther,
          third_party_cost: thirdPartyCost,
          monitor_cost: monitorCost,
          other_cost: otherCost,
          status: getDerivedStatus({ ...editingReservation, total_amount: totalAmount }, amountPaid),
        })
        .eq("id", editingReservation.id);
      if (error) throw error;
      const { error: servicesError } = await supabase.rpc("save_appointment_items", {
        p_appointment_id: editingReservation.id,
        p_items: editData.services.map((item) => ({
          product_id: item.product_id || null,
          original_name: item.original_name.trim(),
          quantity: Number(item.quantity),
          unit_amount: item.unit_amount ?? null,
        })),
      });
      if (servicesError) throw servicesError;
      const selectedLabelIds = editData.labelIds || [];
      const existingLabelIds = (editingReservation.labels || []).map((label) => label.id);
      const labelsToAdd = selectedLabelIds.filter((id) => !existingLabelIds.includes(id));
      const labelsToRemove = existingLabelIds.filter((id) => !selectedLabelIds.includes(id));
      if (labelsToAdd.length) {
        const { error: labelsInsertError } = await supabase.from("appointment_label_assignments").insert(
          labelsToAdd.map((label_id) => ({ appointment_id: editingReservation.id, label_id })),
        );
        if (labelsInsertError) throw labelsInsertError;
      }
      if (labelsToRemove.length) {
        const { error: labelsDeleteError } = await supabase
          .from("appointment_label_assignments")
          .delete()
          .eq("appointment_id", editingReservation.id)
          .in("label_id", labelsToRemove);
        if (labelsDeleteError) throw labelsDeleteError;
      }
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

  const createReservationLabel = async (event) => {
    event.preventDefault();
    const name = newLabelName.trim();
    if (!name) return;
    setLabelBusy(true);
    setNotice("");
    try {
      const duplicate = labels.some((label) => label.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"));
      if (duplicate) throw new Error("Já existe uma etiqueta com esse nome.");
      const { data, error } = await supabase
        .from("reservation_labels")
        .insert({ name, color: newLabelColor })
        .select("id, name, color")
        .single();
      if (error) throw error;
      setLabels((current) => [...current, data].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));
      setNewLabelName("");
      setNotice(`Etiqueta “${data.name}” criada.`);
    } catch (error) {
      setNotice(`Não foi possível criar a etiqueta: ${error.message}`);
    } finally {
      setLabelBusy(false);
    }
  };

  const deleteReservationLabel = async (label) => {
    if (!window.confirm(`Excluir a etiqueta “${label.name}”? Ela será removida de todas as reservas.`)) return;
    setLabelBusy(true);
    try {
      const { error } = await supabase.from("reservation_labels").delete().eq("id", label.id);
      if (error) throw error;
      setLabels((current) => current.filter((item) => item.id !== label.id));
      setReservations((current) => current.map((reservation) => ({ ...reservation, labels: (reservation.labels || []).filter((item) => item.id !== label.id) })));
      setNotice(`Etiqueta “${label.name}” excluída.`);
    } catch (error) {
      setNotice(`Não foi possível excluir a etiqueta: ${error.message}`);
    } finally {
      setLabelBusy(false);
    }
  };

  const toggleReservationLabel = async (reservation, label, selected) => {
    const busyKey = `${reservation.id}:${label.id}`;
    setLabelSelectionBusyId(busyKey);
    setNotice("");
    try {
      const result = selected
        ? await supabase.from("appointment_label_assignments").insert({ appointment_id: reservation.id, label_id: label.id })
        : await supabase.from("appointment_label_assignments").delete().eq("appointment_id", reservation.id).eq("label_id", label.id);
      if (result.error) throw result.error;
      setReservations((current) => current.map((item) => item.id !== reservation.id ? item : {
        ...item,
        labels: selected
          ? [...(item.labels || []), label]
          : (item.labels || []).filter((itemLabel) => itemLabel.id !== label.id),
      }));
    } catch (error) {
      setNotice(`Não foi possível atualizar as etiquetas: ${error.message}`);
    } finally {
      setLabelSelectionBusyId("");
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
      const updatedReservation = { ...reservation, ...updates };
      const status = getDerivedStatus(updatedReservation);
      const { error } = await supabase
        .from("appointments")
        .update({ ...updates, status })
        .eq("id", reservation.id);
      if (error) throw error;
      setReservations((current) =>
        current.map((item) =>
          item.id === reservation.id ? { ...item, ...updates, status } : item,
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

  const copyReservationDetails = async (reservation, routeType) => {
    const customer = getCustomer(reservation);
    const mapUrl = getMapsUrl(reservation.address, reservation.venue_type);
    const shortName = formatPersonName(customer?.name).split(/\s+/).filter(Boolean).slice(0, 2).join(" ");
    const phone = String(customer?.phone || "").replace(/\D/g, "");
    const routeTime = routeType === "delivery" ? reservation.delivery_time : reservation.pickup_time;
    const lines = [
      mapUrl || "Endereço não informado",
      `${formatTime(routeTime)} - ${shortName || "Cliente não identificado"} - ${phone || "WhatsApp não informado"}`,
      ...(reservation.appointment_items || []).map((item) => `• ${item.quantity}× ${item.original_name}`),
      ...(reservation.notes?.trim() ? [`OBS: ${reservation.notes.trim()}`] : []),
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      const copiedKey = `${reservation.id}:${routeType}`;
      setCopiedReservationId(copiedKey);
      setNotice(`Rota de ${routeType === "delivery" ? "entrega" : "retirada"} copiada.`);
      window.setTimeout(() => {
        setCopiedReservationId((current) => current === copiedKey ? "" : current);
      }, 2000);
    } catch {
      setNotice("Não foi possível copiar. Verifique a permissão de área de transferência do navegador.");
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
              Operação diária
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
                  (reservation) => getDerivedStatus(reservation) === "confirmed",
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
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <label className="text-xs font-bold text-slate-500">
              Etiqueta
              <select value={labelFilter} onChange={(event) => setLabelFilter(event.target.value)} className="mt-1 block min-w-48 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                <option value="">Todas as etiquetas</option>
                {labels.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setLabelManagerOpen((open) => !open)} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
              <Hash size={16} /> {labelManagerOpen ? "Fechar etiquetas" : "Gerenciar etiquetas"}
            </button>
            {labelManagerOpen && <form onSubmit={createReservationLabel} className="mt-4 flex flex-wrap items-center gap-2">
              <input value={newLabelName} onChange={(event) => setNewLabelName(event.target.value)} maxLength={32} placeholder="Nova etiqueta (ex.: SAV 01)" className="min-w-52 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200" />
              <input aria-label="Cor da etiqueta" type="color" value={newLabelColor} onChange={(event) => setNewLabelColor(event.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />
              <button type="submit" disabled={labelBusy || !newLabelName.trim()} className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Criar etiqueta</button>
              {labels.length > 0 && <div className="flex flex-wrap gap-2">
                {labels.map((label) => <span key={label.id} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-2 pr-1 text-xs font-bold text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: label.color }} />{label.name}
                  <button type="button" disabled={labelBusy} onClick={() => deleteReservationLabel(label)} className="ml-1 rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Excluir etiqueta ${label.name}`}><X size={12} /></button>
                </span>)}
              </div>}
            </form>}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-xs font-bold text-slate-500">
              Mês das reservas
              <input type="month" value={selectedMonth} onChange={(event) => { setSelectedMonth(event.target.value); setSelectedEventDate(""); }} className="mt-1 block rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700" />
            </label>
            <label className="text-xs font-bold text-slate-500">
              Filtrar por dia
              <input type="date" value={selectedEventDate} onChange={(event) => setSelectedEventDate(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700" />
            </label>
            {selectedEventDate && <button type="button" onClick={() => setSelectedEventDate("")} className="rounded-xl px-3 py-2 text-sm font-bold text-[#008fc0] hover:bg-cyan-50">Limpar dia</button>}
            <p className="pb-2 text-xs text-slate-500">{selectedEventDate ? `Exibindo reservas de ${formatDate(selectedEventDate)}` : "Sem dia selecionado: exibindo o mês inteiro, inclusive concluídas."}</p>
            {selectedEventDate && <div className="rounded-xl bg-cyan-50 px-4 py-2 text-sm font-bold text-cyan-900">{selectedDayClientCount} cliente(s) com reserva neste dia</div>}
            {selectedEventDate && <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copyDayMaterials(false)} className="inline-flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm font-bold text-cyan-900 hover:bg-cyan-100">
                {copiedReservationId === "day:summary" ? <Check size={15} /> : <Copy size={15} />}
                {copiedReservationId === "day:summary" ? "Resumo copiado" : "Copiar materiais do dia"}
              </button>
              <button type="button" onClick={() => copyDayMaterials(true)} className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-900 hover:bg-indigo-100">
                {copiedReservationId === "day:detail" ? <Check size={15} /> : <Copy size={15} />}
                {copiedReservationId === "day:detail" ? "Detalhamento copiado" : "Copiar por cliente"}
              </button>
            </div>}
          </div>
          <div className="group relative mt-3 flex justify-end">
            <button
              type="button"
              aria-label="Informações sobre as cores das reservas"
              aria-describedby="reservation-color-tooltip"
              className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-cyan-200 hover:bg-cyan-50 hover:text-[#008fc0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <Info size={18} />
            </button>
            <div
              id="reservation-color-tooltip"
              role="tooltip"
              className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-[min(23rem,calc(100vw-2rem))] translate-y-1 rounded-2xl border border-slate-200 bg-white p-4 opacity-0 shadow-xl transition-all group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100"
            >
              <p className="text-xs font-black uppercase tracking-wide text-slate-500">Significado das cores</p>
              <ul className="mt-3 space-y-2 text-xs font-semibold text-slate-700">
                {[
                  ["bg-slate-400", "Cinza", "Não pago, não entregue nem retirado"],
                  ["bg-emerald-500", "Verde", "Pago; aguardando entrega"],
                  ["bg-amber-400", "Amarelo", "Pago e entregue; aguardando retirada"],
                  ["bg-orange-500", "Laranja", "Entregue sem pagamento; aguardando retirada"],
                  ["bg-red-500", "Vermelho", "Entregue e retirado; pagamento pendente"],
                  ["bg-sky-500", "Azul", "Pago, entregue e retirado"],
                  ["bg-violet-500", "Roxo", "Retirada marcada sem entrega"],
                ].map(([dotClass, color, meaning]) => (
                  <li key={color} className="flex items-start gap-2">
                    <span className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
                    <span><strong>{color}:</strong> {meaning}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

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
              <table className="min-w-[1850px] w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-4">Evento</th>
                    <th className="px-4 py-4">Entrega</th>
                    <th className="px-4 py-4">Retirada</th>
                    <th className="px-4 py-4">Cliente</th>
                    <th className="px-4 py-4">Etiquetas</th>
                    <th className="px-4 py-4">WhatsApp</th>
                    <th className="px-4 py-4">Endereço / tipo</th>
                    <th className="px-4 py-4">Observações</th>
                    <th className="px-4 py-4">Serviços</th>
                    <th className="px-4 py-4">Valor líquido</th>
                    <th className="px-4 py-4">Pago</th>
                    <th className="px-4 py-4">Entregue</th>
                    <th className="px-4 py-4">Retirado</th>
                    <th className="px-4 py-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReservations.map((reservation) => {
                    const customer = getCustomer(reservation);
                    const whatsappUrl = getWhatsAppUrl(customer?.phone);
                    const colorStatus = getReservationColorStatus(reservation);
                    return (
                      <tr key={reservation.id} className={`align-top transition-colors ${colorStatus}`}>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-black text-slate-900">{formatDate(reservation.event_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatTime(reservation.start_time)}{reservation.end_time ? `–${formatTime(reservation.end_time)}` : ""}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-semibold text-slate-700">{formatDate(reservation.delivery_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">{formatTime(reservation.delivery_time)}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <p className="font-semibold text-slate-700">{formatDate(reservation.pickup_date)}</p>
                          <p className="mt-1 text-xs text-slate-500">{formatTime(reservation.pickup_time)}</p>
                        </td>
                        <td className="max-w-48 px-4 py-4 font-bold text-slate-900">{formatPersonName(customer?.name) || "Cliente não identificado"}</td>
                        <td className="min-w-48 px-4 py-4">
                          <div className="flex max-w-64 flex-wrap items-center gap-1.5">
                            {(reservation.labels || []).map((label) => <span key={label.id} className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold leading-none transition-colors" style={{ backgroundColor: `${label.color}18`, color: label.color }} title={label.name}>
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />{label.name}
                            </span>)}
                            <button
                              type="button"
                              data-label-picker
                              aria-label={reservation.labels?.length ? "Adicionar ou remover etiquetas" : "Adicionar etiqueta"}
                              title={reservation.labels?.length ? "Editar etiquetas" : "+ Etiqueta"}
                              onClick={(event) => {
                                if (labelPicker?.reservationId === reservation.id) {
                                  setLabelPicker(null);
                                  setLabelPickerSearch("");
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                const width = 264;
                                const height = Math.min(380, 124 + labels.length * 36);
                                setLabelPicker({
                                  reservationId: reservation.id,
                                  top: rect.bottom + height + 8 > window.innerHeight ? Math.max(8, rect.top - height - 8) : rect.bottom + 8,
                                  left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
                                });
                                setLabelPickerSearch("");
                              }}
                              className={`inline-flex h-6 items-center justify-center rounded-md text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${reservation.labels?.length ? "w-6 border border-slate-200 bg-white" : "border border-dashed border-slate-300 bg-slate-50 px-2 hover:border-slate-400"}`}
                            >
                              {reservation.labels?.length ? <Plus size={13} strokeWidth={2.25} /> : "+ Etiqueta"}
                            </button>
                          </div>
                        </td>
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
                          {reservation.address?.trim() && (
                            <a
                              href={getMapsUrl(reservation.address, reservation.venue_type)}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#008fc0] hover:underline"
                              aria-label={`Visualizar endereço de ${customer?.name || "cliente"} no Google Maps`}
                            >
                              <ExternalLink size={13} /> Visualizar endereço no Maps
                            </a>
                          )}
                        </td>
                        <td className="max-w-56 whitespace-normal px-4 py-4 text-slate-600">{reservation.notes || "—"}{reservation.cancellation_reason && <p className="mt-2 text-xs font-semibold text-rose-700">Cancelamento: {reservation.cancellation_reason}</p>}</td>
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
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className={`inline-flex rounded-full px-3 py-2 text-xs font-black ${Number(reservation.total_amount) > 0 && getTotalPaid(reservation) >= Number(reservation.total_amount) ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                            {Number(reservation.total_amount) > 0 && getTotalPaid(reservation) >= Number(reservation.total_amount) ? "Sim" : "Não"}
                          </span>
                          <p className="mt-2 text-xs text-slate-600">Recebido: {formatMoney(getTotalPaid(reservation))}</p>
                          {reservation.total_amount !== null && reservation.total_amount !== undefined && <p className="mt-2 text-xs text-slate-600">Falta: {formatMoney(Math.max(0, Number(reservation.total_amount) - getTotalPaid(reservation)))}</p>}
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
                            <button type="button" onClick={() => setPendingDeleteReservation(reservation)} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50" aria-label={`Excluir reserva de ${customer?.name || "cliente"}`} title="Excluir reserva">
                              <Trash2 size={14} /> Excluir
                            </button>
                            <button type="button" onClick={() => copyReservationDetails(reservation, "delivery")} className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 px-3 py-2 text-xs font-bold text-cyan-800 hover:bg-cyan-50" aria-label={`Copiar rota de entrega de ${customer?.name || "cliente"}`} title="Copiar rota de entrega">
                              {copiedReservationId === `${reservation.id}:delivery` ? <Check size={14} /> : <Copy size={14} />}
                              {copiedReservationId === `${reservation.id}:delivery` ? "Copiado" : "Entrega"}
                            </button>
                            <button type="button" onClick={() => copyReservationDetails(reservation, "pickup")} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-50" aria-label={`Copiar rota de retirada de ${customer?.name || "cliente"}`} title="Copiar rota de retirada">
                              {copiedReservationId === `${reservation.id}:pickup` ? <Check size={14} /> : <Copy size={14} />}
                              {copiedReservationId === `${reservation.id}:pickup` ? "Copiado" : "Retirada"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-100 px-4 py-3 text-xs font-medium text-slate-500">Deslize horizontalmente para ver todas as colunas. Clique no olho para ver a composição financeira ou em “Editar” para alterar horários, recebimentos e gastos.</p>
          </div>
        )}
      </div>
      {labelPicker && createPortal((() => {
        const pickerReservation = reservations.find((item) => item.id === labelPicker.reservationId);
        if (!pickerReservation) return null;
        const visibleLabels = labels.filter((label) => label.name.toLocaleLowerCase("pt-BR").includes(labelPickerSearch.trim().toLocaleLowerCase("pt-BR")));
        return <div
          data-label-picker
          role="dialog"
          aria-label={`Etiquetas de ${formatPersonName(getCustomer(pickerReservation)?.name) || "cliente"}`}
          style={{ position: "fixed", top: labelPicker.top, left: labelPicker.left, width: 264, zIndex: 1000 }}
          className="overflow-hidden rounded-xl border border-slate-200/90 bg-white p-2 shadow-[0_16px_40px_-18px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.03] animate-in fade-in zoom-in-95 duration-150"
        >
          <label className="relative block">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={labelPickerSearch}
              onChange={(event) => setLabelPickerSearch(event.target.value)}
              placeholder="Buscar etiqueta"
              aria-label="Buscar etiqueta"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs font-medium text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:bg-white focus:ring-2 focus:ring-cyan-100"
            />
          </label>
          <div className="mt-1.5 max-h-64 space-y-0.5 overflow-y-auto">
            {visibleLabels.length ? visibleLabels.map((label) => {
              const selected = (pickerReservation.labels || []).some((item) => item.id === label.id);
              const busy = labelSelectionBusyId === `${pickerReservation.id}:${label.id}`;
              return <label key={label.id} className={`flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 ${busy ? "opacity-55" : ""}`}>
                <input type="checkbox" checked={selected} disabled={busy} onChange={(event) => toggleReservationLabel(pickerReservation, label, event.target.checked)} className="h-3.5 w-3.5 rounded border-slate-300 accent-cyan-600" />
                <span className="h-2 w-2 shrink-0 rounded-full ring-2 ring-white" style={{ backgroundColor: label.color, boxShadow: `0 0 0 1px ${label.color}35` }} />
                <span className="truncate">{label.name}</span>
              </label>;
            }) : <p className="px-2.5 py-3 text-center text-xs text-slate-400">{labels.length ? "Nenhuma etiqueta encontrada" : "Crie etiquetas em Gerenciar etiquetas"}</p>}
          </div>
          <p className="mt-1 border-t border-slate-100 px-2 pt-2 text-[10px] font-medium text-slate-400">{(pickerReservation.labels || []).length} selecionada(s)</p>
        </div>;
      })(), document.body)}
      <CancellationModal
        action={pendingAction}
        reason={cancellationReason}
        busy={statusBusy}
        onCancel={() => { setPendingAction(null); setCancellationReason(""); }}
        onReasonChange={setCancellationReason}
        onConfirm={performCancellation}
      />
      {pendingDeleteReservation && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-reservation-title" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-700"><Trash2 size={22} /></span>
              <div>
                <h2 id="delete-reservation-title" className="text-xl font-black text-slate-900">Excluir esta reserva?</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{formatPersonName(getCustomer(pendingDeleteReservation)?.name) || "Cliente não identificado"} · {formatDate(pendingDeleteReservation.event_date)}</p>
              </div>
            </div>
            <p className="mt-5 rounded-2xl bg-rose-50 p-4 text-sm leading-relaxed text-rose-900">A reserva, os serviços e a mensagem importada serão removidos permanentemente. Contratos, recibos e lançamentos financeiros existentes serão mantidos, mas perderão o vínculo com esta reserva. Para manter o histórico completo, use <strong>Cancelar</strong> em vez de excluir.</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setPendingDeleteReservation(null)} disabled={deleteBusy} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Voltar</button>
              <button type="button" onClick={performDelete} disabled={deleteBusy} className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-60">
                {deleteBusy ? <LoaderCircle className="animate-spin" size={16} /> : <Trash2 size={16} />}
                {deleteBusy ? "Excluindo..." : "Excluir permanentemente"}
              </button>
            </div>
          </section>
        </div>
      )}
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
                <dd className="font-semibold text-slate-800">{formatMoney(getTotalPaid(financialDetailsReservation))}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2"><dt className="text-slate-600">Em dinheiro</dt><dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.amount_paid_cash || 0)}</dd></div>
              <div className="flex justify-between gap-4 px-4 py-2"><dt className="text-slate-600">Em Pix</dt><dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.amount_paid_pix || 0)}</dd></div>
              {Number(financialDetailsReservation.amount_paid_other || 0) > 0 && <div className="flex justify-between gap-4 px-4 py-2"><dt className="text-slate-600">Outro meio / pagamento antigo sem classificação</dt><dd className="font-semibold text-slate-800">{formatMoney(financialDetailsReservation.amount_paid_other || 0)}</dd></div>}
              {financialDetailsReservation.total_amount !== null && financialDetailsReservation.total_amount !== undefined && (
                <div className="flex justify-between gap-4 px-4 py-2">
                  <dt className="text-slate-600">Saldo a receber</dt>
                  <dd className="font-semibold text-slate-800">{formatMoney(Math.max(0, Number(financialDetailsReservation.total_amount) - getTotalPaid(financialDetailsReservation)))}</dd>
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
                <label className="text-sm font-bold text-slate-700">Recebido em dinheiro (R$)<input type="number" min="0" step="0.01" value={editData.amount_paid_cash} onChange={(event) => setEditData({ ...editData, amount_paid_cash: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Recebido em Pix (R$)<input type="number" min="0" step="0.01" value={editData.amount_paid_pix} onChange={(event) => setEditData({ ...editData, amount_paid_pix: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Outro meio / pagamento antigo sem classificação (R$)<input type="number" min="0" step="0.01" value={editData.amount_paid_other} onChange={(event) => setEditData({ ...editData, amount_paid_other: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Gasto com terceiro (R$)<input type="number" min="0" step="0.01" value={editData.third_party_cost} onChange={(event) => setEditData({ ...editData, third_party_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Gasto com monitor (R$)<input type="number" min="0" step="0.01" value={editData.monitor_cost} onChange={(event) => setEditData({ ...editData, monitor_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
                <label className="text-sm font-bold text-slate-700">Outros gastos (R$)<input type="number" min="0" step="0.01" value={editData.other_cost} onChange={(event) => setEditData({ ...editData, other_cost: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
              </div>
              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><h3 className="font-black text-slate-800">Etiquetas</h3><p className="mt-1 text-xs text-slate-500">Use mais de uma para separar e localizar esta reserva.</p></div>
                  <Hash size={18} className="text-[#008fc0]" />
                </div>
                {labels.length ? <div className="mt-3 flex flex-wrap gap-2">
                  {labels.map((label) => {
                    const selected = (editData.labelIds || []).includes(label.id);
                    return <button key={label.id} type="button" aria-pressed={selected} onClick={() => setEditData((current) => ({ ...current, labelIds: selected ? current.labelIds.filter((id) => id !== label.id) : [...current.labelIds, label.id] }))} className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-bold transition ${selected ? "border-transparent" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`} style={selected ? { backgroundColor: `${label.color}24`, color: label.color } : undefined}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: label.color }} />{label.name}{selected && <Check size={14} />}
                    </button>;
                  })}
                </div> : <p className="mt-3 text-sm text-slate-500">Nenhuma etiqueta criada. Use “Gerenciar etiquetas” na lista de reservas.</p>}
              </section>
              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-black text-slate-800">Serviços da reserva</h3>
                <div className="mt-3 space-y-3">
                  {editData.services.map((item, index) => (
                    <div key={item.id || `new-${index}`} className="grid items-end gap-3 rounded-xl bg-slate-50 p-3 md:grid-cols-[minmax(0,1fr)_120px_40px]">
                      <label className="text-sm font-bold text-slate-700">Serviço<input value={item.original_name} onChange={(event) => changeService(index, "original_name", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5" /></label>
                      <label className="text-sm font-bold text-slate-700">Quantidade<input type="number" min="1" step="1" value={item.quantity} onChange={(event) => changeService(index, "quantity", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5" /></label>
                      <button type="button" onClick={() => removeService(index)} className="grid h-10 w-10 place-items-center rounded-xl text-rose-600 hover:bg-rose-100" aria-label={`Remover ${item.original_name}`} title="Remover serviço"><Trash2 size={17} /></button>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <select value={productToAdd} onChange={(event) => setProductToAdd(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                    <option value="">Adicionar item do catálogo</option>
                    {catalogProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                  <button type="button" disabled={!productToAdd} onClick={addCatalogService} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#008fc0] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Plus size={16} /> Adicionar serviço</button>
                </div>
              </section>
              {getDerivedStatus(editingReservation) === "confirmed" && (
                <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                  <h3 className="font-black text-rose-800">Cancelar esta reserva</h3>
                  <p className="mt-1 text-sm text-rose-700">O cancelamento exige um motivo e mantém os pagamentos registrados no histórico.</p>
                  <button type="button" disabled={editBusy} onClick={() => { setCancellationReason(""); setPendingAction({ reservation: editingReservation }); }} className="mt-3 rounded-xl border border-rose-300 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-100">Iniciar cancelamento</button>
                </section>
              )}
              <label className="block text-sm font-bold text-slate-700">Observações<textarea rows={4} value={editData.notes} onChange={(event) => setEditData({ ...editData, notes: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" placeholder="Instruções para entrega, retirada ou montagem" /></label>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" disabled={editBusy} onClick={() => { setEditingReservation(null); setEditData(null); }} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">Cancelar</button>
                <button type="submit" disabled={editBusy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{editBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}{editBusy ? "Salvando..." : "Salvar alterações"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {notice && <ActionNotice message={notice} onDismiss={() => setNotice("")} />}
    </AdminWorkspace>
  );
}
