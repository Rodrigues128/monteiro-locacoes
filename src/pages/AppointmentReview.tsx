import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarCheck2,
  ClipboardList,
  ExternalLink,
  LoaderCircle,
  Save,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { reviewIssues, suggestProduct } from "@/lib/appointmentMatching";
import { normalizeText } from "@/lib/appointmentParser";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import { Link } from "react-router-dom";

/** @typedef {{ id: string, name: string, active: boolean }} Product */
/** @typedef {{ product_id: string, normalized_alias: string }} ProductAlias */
/** @typedef {{ name?: string, document_number?: string, phone?: string, phone_numbers?: string[] }} ClientData */
/** @typedef {{ date?: string, start_time?: string, end_time?: string, delivery_time?: string, pickup_time?: string, address?: string, venue_type?: string }} EventData */
/** @typedef {{ client?: ClientData, event?: EventData, total_amount?: number | null }} AppointmentDraft */
/** @typedef {{ id: string, original_name: string, product_id: string | null, match_type: string, confidence: number | null, needs_review: boolean, quantity?: number }} MessageItem */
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

type ConfirmationModalProps = {
  open: boolean;
  busy: boolean;
  customerName: string;
  eventDate?: string;
  totalAmount?: number | null;
  items: Array<{ name: string; quantity: number }>;
  onCancel: () => void;
  onConfirm: () => void;
};

function formatMoney(value?: number | null) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

function formatName(value?: string) {
  return (value || "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .replace(/(^|\s|[-'])\p{L}/gu, (letter) => letter.toLocaleUpperCase("pt-BR"));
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

/** @param {AppointmentDraft | undefined} draft @returns {AppointmentDraft} */
function formatReviewDraft(draft) {
  if (!draft) return {};
  return {
    ...draft,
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

function ConfirmationModal({
  open,
  busy,
  customerName,
  eventDate,
  totalAmount,
  items,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-5 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-reservation-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl"
      >
        <div className="bg-gradient-to-br from-[#00BFFF] to-[#008fc0] px-6 py-7 text-white sm:px-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
            <CalendarCheck2 size={24} />
          </span>
          <p className="mt-5 text-xs font-black uppercase tracking-[.18em] text-white/75">
            Confirmação de reserva
          </p>
          <h2
            id="confirm-reservation-title"
            className="mt-2 text-3xl font-black tracking-[-.04em]"
          >
            Tudo pronto para confirmar?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/85">
            A reserva será registrada na agenda e ficará disponível para sua
            equipe acompanhar.
          </p>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-black uppercase tracking-wide text-slate-400">
              Cliente
            </p>
            <p className="mt-1 font-black text-slate-900">
              {customerName || "Cliente não identificado"}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-500">
              {eventDate || "Data a definir"} · {items.length}{" "}
              {items.length === 1 ? "produto" : "produtos"}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-black text-slate-800">
                Itens da reserva
              </p>
              <p className="text-lg font-black text-slate-900">
                {formatMoney(totalAmount)}
              </p>
            </div>
            <div className="mt-3 max-h-36 space-y-2 overflow-y-auto pr-1">
              {items.map((item, index) => (
                <div
                  key={`${item.name}-${index}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 px-3 py-2.5"
                >
                  <span className="truncate text-sm font-bold text-slate-700">
                    {item.name}
                  </span>
                  <span className="shrink-0 rounded-lg bg-cyan-50 px-2 py-1 text-xs font-black text-cyan-800">
                    {item.quantity}×
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Continuar revisando
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <CalendarCheck2 size={17} />
              )}
              {busy ? "Confirmando..." : "Confirmar reserva"}
            </button>
          </div>
        </div>
      </section>
    </div>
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

/** @typedef {{ messages: AppointmentMessage[], selectedId?: string, onSelect: (message: AppointmentMessage) => void }} MessageListProps */
function MessageList(
  /** @type {MessageListProps} */ { messages, selectedId, onSelect },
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
              <button
                key={message.id}
                onClick={() => onSelect(message)}
                className={`block w-full border-b border-slate-100 p-5 text-left transition ${
                  message.id === selectedId ? "bg-cyan-50" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate font-black">
                    {formatName(data.client?.name) || "Cliente não identificado"}
                  </p>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-black ${ready ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
                  >
                    {ready ? "PRONTO" : "REVISAR"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {data.event?.date || "Sem data"} ·{" "}
                  {data.event?.venue_type || "Local não informado"}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {message.original_text}
                </p>
              </button>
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

/** @typedef {{ message: AppointmentMessage, products: Product[], aliases: ProductAlias[], onSaved: () => void, onConfirmed: () => void }} EditorProps */
function Editor(
  /** @type {EditorProps} */ {
    message,
    products,
    aliases,
    onSaved,
    onConfirmed,
  },
) {
  const [draft, setDraft] = useState(
    /** @type {AppointmentDraft} */ formatReviewDraft(message.extracted_data),
  );
  const [items, setItems] = useState(
    /** @type {MessageItem[]} */ message.appointment_message_items || [],
  );
  const [productToAdd, setProductToAdd] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setDraft(formatReviewDraft(message.extracted_data));
    setItems(message.appointment_message_items || []);
    setProductToAdd("");
    setNotice("");
    setConfirming(false);
  }, [message]);

  const issues = useMemo(() => reviewIssues(draft, items), [draft, items]);

  const change = (group, field, value) => {
    setDraft((current) => ({
      ...current,
      [group]: { ...current[group], [field]: value },
    }));
  };

  const changeItem = (id, productId) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              product_id: productId || null,
              match_type: productId ? "manual" : "unidentified",
              confidence: productId ? 1 : null,
              needs_review: !productId,
            }
          : item,
      ),
    );
  };

  const changeQuantity = (id, value) => {
    const quantity = Math.max(1, Math.floor(Number(value) || 1));
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  const suggest = () => {
    setItems((current) =>
      current.map((item) => {
        if (item.product_id) return item;
        const suggestion = suggestProduct(
          item.original_name,
          products,
          aliases,
        );
        return { ...item, ...suggestion, needs_review: !suggestion.product_id };
      }),
    );
  };

  const addProduct = async () => {
    const product = products.find((item) => item.id === productToAdd);
    if (!product) {
      setNotice("Escolha um produto do catalogo para adicionar.");
      return;
    }

    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase
        .from("appointment_message_items")
        .insert({
          message_id: message.id,
          original_name: product.name,
          normalized_name: normalizeText(product.name),
          product_id: product.id,
          quantity: 1,
          match_type: "manual",
          confidence: 1,
          needs_review: false,
        })
        .select("*")
        .single();
      if (error) throw error;
      setItems((current) => [...current, data]);
      setProductToAdd("");
      setNotice("Produto adicionado a reserva.");
    } catch (error) {
      setNotice(`Nao foi possivel adicionar o produto: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const persistReview = async () => {
    const nextIssues = reviewIssues(draft, items);
    const status = nextIssues.length ? "pending_review" : "ready_to_confirm";
    const { error } = await supabase
      .from("appointment_messages")
      .update({ extracted_data: draft, validation_issues: nextIssues, status })
      .eq("id", message.id);
    if (error) throw error;

    const updates = await Promise.all(
      items.map((item) =>
        supabase
          .from("appointment_message_items")
          .update({
            product_id: item.product_id,
            quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
            match_type: item.match_type,
            confidence: item.confidence,
            needs_review: !item.product_id,
          })
          .eq("id", item.id),
      ),
    );
    const failedUpdate = updates.find((result) => result.error);
    if (failedUpdate?.error) throw failedUpdate.error;
    return { nextIssues, status };
  };

  const save = async () => {
    setBusy(true);
    setNotice("");
    try {
      const { status } = await persistReview();
      setNotice(
        status === "ready_to_confirm"
          ? "Revisão salva. A reserva está pronta para confirmação."
          : "Revisão salva. Complete os campos pendentes para prosseguir.",
      );
      onSaved();
    } catch (error) {
      setNotice(`Não foi possível salvar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setNotice("");
    try {
      const { nextIssues } = await persistReview();
      if (nextIssues.length) {
        setNotice("Corrija as pendências antes de confirmar a reserva.");
        return;
      }
      const { data, error } = await supabase.rpc(
        "confirm_appointment_message",
        {
          p_message_id: message.id,
        },
      );
      if (error) throw error;
      setNotice(`Reserva confirmada com sucesso (#${data}).`);
      onConfirmed();
    } catch (error) {
      setNotice(`Não foi possível confirmar: ${error.message}`);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">
            Revisão manual
          </p>
          <h2 className="mt-2 text-2xl font-black">Dados do agendamento</h2>
        </div>
        <button
          onClick={suggest}
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-bold text-[#008fc0]"
        >
          <Sparkles size={16} /> Sugerir vínculos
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
        <Field
          label="Data do evento"
          type="date"
          value={draft.event?.date}
          onChange={(value) => change("event", "date", value)}
        />
        <Field
          label="Horário de entrega"
          type="time"
          value={draft.event?.delivery_time}
          onChange={(value) => change("event", "delivery_time", value)}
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
        <Field
          label="Horário de retirada"
          type="time"
          value={draft.event?.pickup_time}
          onChange={(value) => change("event", "pickup_time", value)}
        />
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
        <Field
          label="Local do evento"
          value={draft.event?.venue_type}
          onChange={(value) => change("event", "venue_type", value)}
        />
        <CurrencyField
          value={draft.total_amount}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              total_amount: value === "" ? null : Number(value),
            }))
          }
        />
      </div>

      <div className="mt-8 border-t border-slate-100 pt-6">
        <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">
          Produtos do catalogo
        </p>
        <h3 className="font-black">Produtos da reserva</h3>
        <p className="mt-1 text-sm text-slate-500">
          Vincule cada produto identificado na mensagem e informe a quantidade.
        </p>
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-[1fr_110px_1.2fr]"
            >
              <div>
                <p className="font-bold text-slate-800">{item.original_name}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                  {item.match_type === "alias"
                    ? "Apelido reconhecido"
                    : item.match_type === "normalized"
                      ? "Nome reconhecido"
                      : "Revisão manual"}
                </p>
              </div>
              <Field
                label="Quantidade"
                type="number"
                min={1}
                value={item.quantity || 1}
                onChange={(value) => changeQuantity(item.id, value)}
              />
              <label className="block text-sm font-bold text-slate-700">
                Produto
                <select
                  value={item.product_id || ""}
                  onChange={(event) => changeItem(item.id, event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#00BFFF]"
                >
                  <option value="">Escolha um produto</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                      {product.active ? "" : " (inativo)"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4">
        <label className="min-w-60 flex-1 text-sm font-bold text-slate-700">
          Adicionar produto a reserva
          <select
            value={productToAdd}
            onChange={(event) => setProductToAdd(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#00BFFF]"
          >
            <option value="">Escolha um produto do catalogo</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
                {product.active ? "" : " (inativo)"}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={busy || !productToAdd}
          onClick={addProduct}
          className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-bold text-[#008fc0] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Adicionar produto
        </button>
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
          Salvar revisão
        </button>
        <button
          disabled={busy || issues.length > 0}
          onClick={() => setConfirming(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CalendarCheck2 size={17} /> Confirmar reserva
        </button>
        {notice && (
          <p className="text-sm font-semibold text-slate-600">{notice}</p>
        )}
      </div>
      <ConfirmationModal
        open={confirming}
        busy={busy}
        customerName={draft.client?.name || ""}
        eventDate={draft.event?.date}
        totalAmount={draft.total_amount}
        items={items.map((item) => ({
          name:
            products.find((product) => product.id === item.product_id)?.name ||
            item.original_name,
          quantity: item.quantity || 1,
        }))}
        onCancel={() => setConfirming(false)}
        onConfirm={confirm}
      />
    </section>
  );
}

export default function AppointmentReview() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(null);
  const [messages, setMessages] = useState(
    /** @type {AppointmentMessage[]} */ [],
  );
  const [products, setProducts] = useState(/** @type {Product[]} */ []);
  const [aliases, setAliases] = useState(/** @type {ProductAlias[]} */ []);
  const [selected, setSelected] = useState(
    /** @type {AppointmentMessage | null} */ null,
  );
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [messagesResult, productsResult, aliasesResult] = await Promise.all(
        [
          supabase
            .from("appointment_messages")
            .select("*, appointment_message_items(*)")
            .in("status", ["pending_review", "ready_to_confirm"])
            .order("received_at", { ascending: false }),
          supabase.from("products").select("id, name, active").order("name"),
          supabase
            .from("product_aliases")
            .select("product_id, normalized_alias"),
        ],
      );
      if (messagesResult.error) throw messagesResult.error;
      if (productsResult.error) throw productsResult.error;
      if (aliasesResult.error) throw aliasesResult.error;
      const nextMessages =
        /** @type {AppointmentMessage[]} */ messagesResult.data || [];
      setMessages(nextMessages);
      setProducts(/** @type {Product[]} */ productsResult.data || []);
      setAliases(/** @type {ProductAlias[]} */ aliasesResult.data || []);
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
            Corrija os dados, vincule os produtos e confirme apenas quando a
            reserva estiver pronta.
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
            />
            {selected ? (
              <Editor
                message={selected}
                products={products}
                aliases={aliases}
                onSaved={load}
                onConfirmed={load}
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
    </AdminWorkspace>
  );
}
