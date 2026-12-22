import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  ExternalLink,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { EVENT_VENUE_TYPES, normalizeVenueType, reviewIssues } from "@/lib/appointmentMatching";
import { formatPersonName as formatName, normalizeText } from "@/lib/appointmentParser";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import ActionNotice from "@/components/admin/ActionNotice";
import { Link } from "react-router-dom";

/** @typedef {{ name?: string, document_number?: string, phone?: string, phone_numbers?: string[] }} ClientData */
/** @typedef {{ date?: string, start_time?: string, end_time?: string, delivery_date?: string, delivery_time?: string, pickup_date?: string, pickup_time?: string, address?: string, venue_type?: string }} EventData */
/** @typedef {{ client?: ClientData, event?: EventData, total_amount?: number | null, notes?: string | null }} AppointmentDraft */
/** @typedef {{ id: string, original_name: string, normalized_name?: string, product_id: string | null, match_type: string, confidence: number | null, needs_review: boolean, quantity?: number }} MessageItem */
/** @typedef {{ id: string, status: string, original_text: string, extracted_data: AppointmentDraft, appointment_message_items: MessageItem[] }} AppointmentMessage */

type FieldProps = {
  label: string;
  value: string | number | null | undefined;
  onChange: (value: string) => void;
  type?: string;
  min?: number;
  inputMode?: "text" | "numeric" | "tel" | "decimal";
  onBlur?: () => void;
};

function formatMoney(value?: number | null) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

function formatDocument(value?: string) {
  const digits = (value || "").replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function formatPhone(value?: string) {
  let digits = (value || "").replace(/\D/g, "");
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 2) return digits;
  const ddd = digits.slice(0, 2);
  const local = digits.slice(2);
  if (local.length <= 4) return `${ddd} ${local}`;
  const split = digits.length >= 11 ? 7 : 6;
  return `${ddd} ${local.slice(0, split - 2)}-${local.slice(split - 2)}`;
}

function defaultDeliveryTime(startTime?: string) {
  if (!startTime || !/^\d{2}:\d{2}$/.test(startTime)) return "";
  const [hours, minutes] = startTime.split(":").map(Number);
  const totalMinutes = (hours * 60 + minutes - 120 + 1440) % 1440;
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

/** @param {AppointmentDraft | undefined} draft @returns {AppointmentDraft} */
function formatReviewDraft(draft) {
  if (!draft) return {};
  const event = draft.event || {};
  return {
    ...draft,
    event: {
      ...event,
      delivery_date: event.delivery_date || event.date || "",
      delivery_time: event.delivery_time || defaultDeliveryTime(event.start_time),
      pickup_date: event.pickup_date || event.date || "",
      pickup_time: event.pickup_time || event.end_time || "",
      venue_type: normalizeVenueType(event.venue_type),
    },
    client: draft.client
      ? {
          ...draft.client,
          name: draft.client.name ? formatName(draft.client.name) : draft.client.name,
          document_number: draft.client.document_number
            ? formatDocument(draft.client.document_number)
            : draft.client.document_number,
          phone: draft.client.phone ? formatPhone(draft.client.phone) : draft.client.phone,
          phone_numbers: draft.client.phone_numbers?.map(formatPhone),
        }
      : draft.client,
  };
}

function formatAmountInput(value?: number | null) {
  return formatMoney(value);
}

function parseAmount(value: string) {
  const normalized = value.replace(/[^\d,.-]/g, "");
  if (!normalized) return null;
  const comma = normalized.lastIndexOf(",");
  const parsed = comma >= 0
    ? Number(`${normalized.slice(0, comma).replace(/[.]/g, "")}.${normalized.slice(comma + 1)}`)
    : Number(normalized.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function CurrencyField({ value, onChange }: { value?: number | null; onChange: (value: string) => void }) {
  const [text, setText] = useState(formatAmountInput(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(formatAmountInput(value));
  }, [focused, value]);

  return (
    <label className="block text-sm font-bold text-slate-700">
      Valor total
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onFocus={() => {
          setFocused(true);
          setText(value == null ? "" : value.toFixed(2).replace(".", ","));
        }}
        onChange={(event) => {
          setText(event.target.value);
          onChange(String(parseAmount(event.target.value) ?? ""));
        }}
        onBlur={() => {
          setFocused(false);
          onChange(String(parseAmount(text) ?? ""));
        }}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none transition focus:border-[#00BFFF] focus:bg-white"
      />
    </label>
  );
}

function Field({ label, value, onChange, type = "text", min, inputMode, onBlur }: FieldProps) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <input
        type={type}
        min={min}
        inputMode={inputMode}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none transition focus:border-[#00BFFF] focus:bg-white"
      />
    </label>
  );
}

/** @typedef {{ messages: AppointmentMessage[], selectedId?: string, onSelect: (message: AppointmentMessage) => void, onDelete: (message: AppointmentMessage) => void, deletingId?: string }} MessageListProps */
function MessageList(
  /** @type {MessageListProps} */ { messages, selectedId, onSelect, onDelete, deletingId },
) {
  return (
    <aside className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <h2 className="font-black">Fila de revisão</h2>
        <p className="mt-1 text-sm text-slate-500">
          {messages.length} mensagem(ns) aguardando.
        </p>
      </div>
      <div className="max-h-[660px] overflow-auto">
        {messages.length ? (
          messages.map((message) => {
            const data = message.extracted_data || {};
            const ready = message.status === "ready_to_confirm";
            return (
              <div key={message.id} className={`border-b border-slate-100 p-4 transition ${message.id === selectedId ? "bg-cyan-50" : "hover:bg-slate-50"}`}>
                <div className="flex items-start gap-2">
                  <button type="button" onClick={() => onSelect(message)} className="min-w-0 flex-1 text-left">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate font-black">{formatName(data.client?.name) || "Cliente não identificado"}</p>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black ${ready ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{ready ? "PRONTO" : "REVISAR"}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{data.event?.date || "Sem data"} · {data.event?.venue_type || "Local não informado"}</p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">{message.original_text}</p>
                  </button>
                  <button type="button" onClick={() => onDelete(message)} disabled={deletingId === message.id} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50" aria-label={`Excluir revisão de ${formatName(data.client?.name) || "cliente"}`} title="Excluir revisão">
                    {deletingId === message.id ? <LoaderCircle className="animate-spin" size={16} /> : <Trash2 size={17} />}
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <p className="p-8 text-center text-sm text-slate-500">
            Nenhuma mensagem na fila.
          </p>
        )}
      </div>
    </aside>
  );
}

/** @typedef {{ message: AppointmentMessage, onSaved: () => void, onConfirmed: () => void, onDelete: (message: AppointmentMessage) => void, deleting: boolean }} EditorProps */
function Editor(
  /** @type {EditorProps} */ {
    message,
    onSaved,
    onConfirmed,
    onDelete,
    deleting,
  },
) {
  const [draft, setDraft] = useState(
    /** @type {AppointmentDraft} */ formatReviewDraft(message.extracted_data),
  );
  const [items, setItems] = useState(
    /** @type {MessageItem[]} */ message.appointment_message_items || [],
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [newServiceName, setNewServiceName] = useState("");
  const [newServiceQuantity, setNewServiceQuantity] = useState("1");
  const [removedItemIds, setRemovedItemIds] = useState<string[]>([]);
  const [manualScheduleFields, setManualScheduleFields] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDraft(formatReviewDraft(message.extracted_data));
    setItems(message.appointment_message_items || []);
    setNotice("");
    setNewServiceName("");
    setNewServiceQuantity("1");
    setRemovedItemIds([]);
    setManualScheduleFields({});
  }, [message]);

  useEffect(() => {
    supabase
      ?.from("products")
      .select("id, name")
      .eq("active", true)
      .order("name")
      .then(({ data, error }) => {
        if (error) setNotice(`Não foi possível carregar o catálogo: ${error.message}`);
        else setProducts(data || []);
      });
  }, []);

  const issues = useMemo(() => reviewIssues(draft, items), [draft, items]);

  const change = (group, field, value) => {
    if (group === "event") {
      setDraft((current) => {
        const event = { ...(current.event || {}), [field]: value };
        if (field === "date") {
          if (!manualScheduleFields.delivery_date) event.delivery_date = value;
          if (!manualScheduleFields.pickup_date) event.pickup_date = value;
        }
        if (field === "start_time" && !manualScheduleFields.delivery_time) {
          event.delivery_time = defaultDeliveryTime(value);
        }
        if (field === "end_time" && !manualScheduleFields.pickup_time) {
          event.pickup_time = value;
        }
        return { ...current, event };
      });
      if (["delivery_date", "delivery_time", "pickup_date", "pickup_time"].includes(field)) {
        setManualScheduleFields((current) => ({ ...current, [field]: true }));
      }
      return;
    }
    setDraft((current) => ({ ...current, [group]: { ...current[group], [field]: value } }));
  };

  const changeQuantity = (id, value) => {
    const quantity = Math.max(1, Math.floor(Number(value) || 1));
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  const changeService = (id: string, field: string, value: string) => {
    setItems((current) => current.map((item) => {
      if (item.id !== id) return item;
      if (field === "product_id") {
        const product = products.find((entry) => entry.id === value);
        return {
          ...item,
          product_id: product?.id || null,
          original_name: product?.name || item.original_name,
          normalized_name: normalizeText(product?.name || item.original_name),
          match_type: "manual",
          needs_review: false,
        };
      }
      return {
        ...item,
        original_name: value,
        normalized_name: normalizeText(value),
        product_id: null,
        match_type: "manual",
        needs_review: false,
      };
    }));
  };

  const addManualService = () => {
    const name = newServiceName.trim();
    if (!name) return;
    setItems((current) => [...current, {
      id: `new:${crypto.randomUUID()}`,
      original_name: name,
      normalized_name: normalizeText(name),
      product_id: null,
      match_type: "manual",
      confidence: null,
      needs_review: false,
      quantity: Math.max(1, Math.floor(Number(newServiceQuantity) || 1)),
    }]);
    setNewServiceName("");
    setNewServiceQuantity("1");
  };

  const removeService = (id: string) => {
    setItems((current) => current.filter((entry) => entry.id !== id));
    if (!id.startsWith("new:")) setRemovedItemIds((current) => [...current, id]);
  };

  const persistReview = async () => {
    const nextIssues = reviewIssues(draft, items);
    const normalizedDraft = formatReviewDraft({
      ...draft,
      client: { ...draft.client, name: formatName(draft.client?.name) },
    });
    const itemResults = await Promise.all([
      ...items.map((item) => {
        const payload = {
          original_name: item.original_name.trim(),
          normalized_name: normalizeText(item.original_name),
          product_id: item.product_id || null,
          quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
          match_type: item.match_type || (item.product_id ? "manual" : "unidentified"),
          confidence: item.product_id ? 1 : null,
          needs_review: false,
        };
        return item.id.startsWith("new:")
          ? supabase.from("appointment_message_items").insert({ ...payload, message_id: message.id })
          : supabase.from("appointment_message_items").update(payload).eq("id", item.id).eq("message_id", message.id);
      }),
      ...(removedItemIds.length
        ? [supabase.from("appointment_message_items").delete().in("id", removedItemIds).eq("message_id", message.id)]
        : []),
    ]);
    const failedItemResult = itemResults.find((result) => result.error);
    if (failedItemResult?.error) throw failedItemResult.error;

    const status = nextIssues.length ? "pending_review" : "ready_to_confirm";
    const { error } = await supabase
      .from("appointment_messages")
      .update({ extracted_data: normalizedDraft, validation_issues: nextIssues, status })
      .eq("id", message.id);
    if (error) throw error;
    setDraft(normalizedDraft);
    setRemovedItemIds([]);
    return { nextIssues, status };
  };

  const save = async () => {
    setBusy(true);
    setNotice("");
    try {
      const { nextIssues } = await persistReview();
      if (nextIssues.length) {
        setNotice("Revisão salva. Corrija as pendências para criar o agendamento.");
        onSaved();
        return;
      }

      const { data, error } = await supabase.rpc(
        "confirm_appointment_message",
        { p_message_id: message.id },
      );
      if (error) throw error;
      setNotice(`Agendamento criado com sucesso (#${data}).`);
      onConfirmed();
    } catch (error) {
      setNotice(`Não foi possível salvar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex-1">
          <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">
            Revisão manual
          </p>
          <h2 className="mt-2 text-2xl font-black">Dados do agendamento</h2>
        </div>
        <button type="button" onClick={() => onDelete(message)} disabled={deleting || busy} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50">
          {deleting ? <LoaderCircle className="animate-spin" size={16} /> : <Trash2 size={16} />}
          Excluir revisão
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field
          label="Nome do cliente"
          value={draft.client?.name}
          onChange={(value) => change("client", "name", value)}
          onBlur={() => change("client", "name", formatName(draft.client?.name))}
        />
        <Field
          label="CPF/CNPJ"
          value={formatDocument(draft.client?.document_number)}
          inputMode="numeric"
          onChange={(value) => change("client", "document_number", formatDocument(value))}
        />
        <Field
          label="Telefone"
          value={formatPhone(draft.client?.phone)}
          inputMode="tel"
          onChange={(value) => change("client", "phone", formatPhone(value))}
        />
        {(draft.client?.phone_numbers?.length || 0) > 1 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold leading-relaxed text-amber-800 sm:col-span-2">
            A mensagem contém mais de um telefone: {draft.client.phone_numbers.map(formatPhone).join(" · ")}. Confira o telefone principal no campo acima antes de confirmar.
          </p>
        )}
        <div className="sm:col-span-2 mt-2 border-t border-slate-100 pt-4">
          <h3 className="font-black text-slate-900">Dados do evento</h3>
        </div>
        <Field
          label="Data do evento"
          type="date"
          value={draft.event?.date}
          onChange={(value) => change("event", "date", value)}
        />
        <Field
          label="Início do evento"
          type="time"
          value={draft.event?.start_time}
          onChange={(value) => change("event", "start_time", value)}
        />
        <Field
          label="Término do evento"
          type="time"
          value={draft.event?.end_time}
          onChange={(value) => change("event", "end_time", value)}
        />
        <div className="sm:col-span-2 mt-2 border-t border-slate-100 pt-4">
          <h3 className="font-black text-slate-900">Dados da entrega</h3>
          <p className="mt-1 text-xs text-slate-500">Padrão: no dia do evento, 2 horas antes do início.</p>
        </div>
        <Field
          label="Data da entrega"
          type="date"
          value={draft.event?.delivery_date}
          onChange={(value) => change("event", "delivery_date", value)}
        />
        <Field
          label="Hora da entrega"
          type="time"
          value={draft.event?.delivery_time}
          onChange={(value) => change("event", "delivery_time", value)}
        />
        <div className="sm:col-span-2 mt-2 border-t border-slate-100 pt-4">
          <h3 className="font-black text-slate-900">Dados da retirada</h3>
          <p className="mt-1 text-xs text-slate-500">Padrão: no dia do evento, no horário de término.</p>
        </div>
        <Field
          label="Data da retirada"
          type="date"
          value={draft.event?.pickup_date}
          onChange={(value) => change("event", "pickup_date", value)}
        />
        <Field
          label="Hora da retirada"
          type="time"
          value={draft.event?.pickup_time}
          onChange={(value) => change("event", "pickup_time", value)}
        />
        <div className="sm:col-span-2 mt-2 border-t border-slate-100 pt-4">
          <h3 className="font-black text-slate-900">Local do evento</h3>
        </div>
        <div>
          <Field
            label="Endereço"
            value={draft.event?.address}
            onChange={(value) => change("event", "address", value)}
          />
          {draft.event?.address?.trim() && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${draft.event.address} ${draft.event.venue_type || ""}`.trim())}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#008fc0] hover:underline"
            >
              <ExternalLink size={13} /> Localizar no Google Maps
            </a>
          )}
        </div>
        <label className="block text-sm font-bold text-slate-700">
          Tipo de local
          <select
            value={draft.event?.venue_type || ""}
            onChange={(event) => change("event", "venue_type", event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none transition focus:border-[#00BFFF] focus:bg-white"
          >
            <option value="">Selecione o tipo de local</option>
            {EVENT_VENUE_TYPES.map((venue) => <option key={venue} value={venue}>{venue}</option>)}
          </select>
        </label>
        <CurrencyField
          value={draft.total_amount}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              total_amount: value === "" ? null : Number(value),
            }))
          }
        />
        <div className="sm:col-span-2">
          <Field
            label="Observações"
            value={draft.notes || ""}
            onChange={(value) => setDraft((current) => ({ ...current, notes: value || null }))}
          />
        </div>
      </div>

      <div className="mt-8 border-t border-slate-100 pt-6">
        <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">
          Serviços do agendamento
        </p>
        <h3 className="font-black">Itens informados na mensagem</h3>
        <p className="mt-1 text-sm text-slate-500">
          Selecione um item do catálogo ou mantenha o serviço personalizado. Edite nomes e quantidades, adicione ou remova itens.
        </p>
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="grid items-end gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_40px]"
            >
              <Field
                label="Serviço"
                value={item.original_name}
                onChange={(value) => changeService(item.id, "original_name", value)}
              />
              <label className="block text-sm font-bold text-slate-700">
                Vincular ao catálogo
                <select value={item.product_id || ""} onChange={(event) => changeService(item.id, "product_id", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-medium">
                  <option value="">Serviço personalizado</option>
                  {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              </label>
              <Field
                label="Quantidade"
                type="number"
                min={1}
                value={item.quantity || 1}
                onChange={(value) => changeQuantity(item.id, value)}
              />
              <button type="button" onClick={() => removeService(item.id)} className="grid h-10 w-10 place-items-center rounded-xl text-rose-600 hover:bg-rose-100" aria-label={`Remover serviço ${item.original_name}`} title="Remover serviço"><Trash2 size={17} /></button>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 rounded-2xl border border-dashed border-cyan-300 bg-cyan-50/50 p-4 md:grid-cols-[minmax(0,1fr)_130px_auto]">
          <Field label="Adicionar serviço manualmente" value={newServiceName} onChange={setNewServiceName} />
          <Field label="Quantidade" type="number" min={1} value={newServiceQuantity} onChange={setNewServiceQuantity} />
          <button type="button" onClick={addManualService} disabled={!newServiceName.trim()} className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[#008fc0] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"><Plus size={16} /> Adicionar serviço</button>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="mt-6 rounded-2xl border border-amber-100 bg-amber-50 p-4">
          <p className="flex items-center gap-2 font-bold text-amber-800">
            <TriangleAlert size={18} /> Pendências para confirmação
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
            {issues.map((issue, index) => (
              <li key={`${issue.field}-${index}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="mt-6 rounded-2xl bg-slate-50 p-4">
        <summary className="cursor-pointer font-bold text-slate-700">
          Ver mensagem original
        </summary>
        <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-600">
          {message.original_text}
        </pre>
      </details>

      {busy && (
        <div role="status" aria-live="polite" className="mt-6 flex items-center gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 font-semibold text-cyan-900">
          <LoaderCircle className="shrink-0 animate-spin" size={19} />
          <span>{issues.length ? "Salvando a revisão para correção..." : "Revisão autorizada para reserva. Estamos criando o agendamento..."}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          disabled={busy}
          onClick={save}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? (
            <LoaderCircle className="animate-spin" size={17} />
          ) : (
            <Save size={17} />
          )}{" "}
          Salvar como agendamento
        </button>
      </div>
      {notice && <ActionNotice message={notice} onDismiss={() => setNotice("")} />}
    </section>
  );
}

export default function AppointmentReview() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(null);
  const [messages, setMessages] = useState(
    /** @type {AppointmentMessage[]} */ [],
  );
  const [selected, setSelected] = useState(
    /** @type {AppointmentMessage | null} */ null,
  );
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [pendingDeleteMessage, setPendingDeleteMessage] = useState<{
    id: string;
    extracted_data?: { client?: { name?: string } };
  } | null>(null);

  const load = async () => {
    try {
      const messagesResult = await supabase
        .from("appointment_messages")
        .select("*, appointment_message_items(*)")
        .in("status", ["pending_review", "ready_to_confirm"])
        .order("received_at", { ascending: false });
      if (messagesResult.error) throw messagesResult.error;
      const nextMessages =
        /** @type {AppointmentMessage[]} */ messagesResult.data || [];
      setMessages(nextMessages);
      setSelected(
        (current) =>
          nextMessages.find((message) => message.id === current?.id) ||
          nextMessages[0] ||
          null,
      );
    } catch (loadError) {
      setError(`Não foi possível carregar a fila: ${loadError.message}`);
    }
  };

  const deleteMessage = async (message: { id: string; extracted_data?: { client?: { name?: string } } }) => {
    setPendingDeleteMessage(message);
  };

  const confirmDeleteMessage = async () => {
    if (!pendingDeleteMessage) return;
    const message = pendingDeleteMessage;
    setDeletingId(message.id);
    setPendingDeleteMessage(null);
    setError("");
    try {
      const { error: deleteError } = await supabase.from("appointment_messages").delete().eq("id", message.id);
      if (deleteError) throw deleteError;
      await load();
    } catch (deleteError) {
      setError(`Não foi possível excluir a revisão: ${deleteError.message}`);
    } finally {
      setDeletingId("");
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

  if (!isSupabaseConfigured)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        Configure o Supabase para usar a fila.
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
      <div className="mx-auto max-w-7xl">
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/admin/agendamentos"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#008fc0]"
          >
            <ArrowLeft size={16} /> Importar outra mensagem
          </Link>
          <Link
            to="/admin/reservas"
            className="text-sm font-bold text-[#008fc0]"
          >
            Ver reservas confirmadas →
          </Link>
        </div>
        <header className="mt-8">
          <p className="text-xs font-black uppercase tracking-[.2em] text-[#00BFFF]">
            Agendamentos
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-[-.04em]">
            Revisar mensagens
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-slate-500">
            Corrija os dados do agendamento. Ao salvar, os dados completos
            viram um agendamento; revisões com pendências ficam na fila para
            você corrigir.
          </p>
        </header>
        {error ? (
          <p className="mt-8 rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[340px_1fr]">
            <MessageList
              messages={messages}
              selectedId={selected?.id}
              onSelect={setSelected}
              onDelete={deleteMessage}
              deletingId={deletingId}
            />
            {selected ? (
              <Editor
                message={selected}
                onSaved={load}
                onConfirmed={load}
                onDelete={deleteMessage}
                deleting={deletingId === selected.id}
              />
            ) : (
              <section className="grid min-h-80 place-items-center rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <div>
                  <ClipboardList className="mx-auto text-[#00BFFF]" size={32} />
                  <h2 className="mt-4 text-xl font-black">Fila vazia</h2>
                  <p className="mt-2 text-slate-500">
                    Importe uma mensagem para começar a revisão.
                  </p>
                  <Link
                    to="/admin/agendamentos"
                    className="mt-5 inline-flex rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
                  >
                    Importar mensagem
                  </Link>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
      {pendingDeleteMessage && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-review-title" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-700"><Trash2 size={22} /></span>
              <div>
                <h2 id="delete-review-title" className="text-xl font-black text-slate-900">Excluir esta revisão?</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{formatName(pendingDeleteMessage.extracted_data?.client?.name) || "Cliente não identificado"}</p>
              </div>
            </div>
            <p className="mt-5 rounded-2xl bg-rose-50 p-4 text-sm leading-relaxed text-rose-900">A mensagem e os serviços importados serão apagados. Essa ação não pode ser desfeita.</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setPendingDeleteMessage(null)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Voltar</button>
              <button type="button" onClick={confirmDeleteMessage} className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white hover:bg-rose-800"><Trash2 size={16} /> Excluir revisão</button>
            </div>
          </section>
        </div>
      )}
    </AdminWorkspace>
  );
}
