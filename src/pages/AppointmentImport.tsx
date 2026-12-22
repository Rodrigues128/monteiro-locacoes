import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";
import {
  hashAppointmentMessage,
  normalizeText,
  parseAppointmentMessage,
} from "@/lib/appointmentParser";
import { reviewIssues } from "@/lib/appointmentMatching";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import ActionNotice from "@/components/admin/ActionNotice";
import { Link } from "react-router-dom";

const example = `🎡 *_DADOS PARA AGENDAMENTO_* 🎡

NOME: Cliente de exemplo
CPF / CNPJ : 000.000.000-00
TELEFONE: 67 90000-0000
DATA: 08/12/2026
ENDEREÇO: Rua de exemplo, 100
LOCAL (espaço, casa, etc..): Salão de festas
HORÁRIO ENTREGA: 8h
HORÁRIO INICIO: 10h
HORÁRIO TERMINO: 17h
HORÁRIO RETIRADA: 18h

━━━━━━━━━━━━━━━

SERVIÇO:
• Pula-pula exemplo
• Monitor exemplo

VALOR: R$ 250,00
━━━━━━━━━━━━━━━
🎡 MONTEIRO LOCAÇÕES 🎡`;

function findCatalogProduct(products, service) {
  const exactMatch = products.find((product) => normalizeText(product.name) === service.normalized_name);
  if (exactMatch) return exactMatch;

  const isTableAndChairSet = /^(?:kit\s+)?mesas?\s*(?:&|e)\s*cadeiras?$/.test(service.normalized_name)
    || /^(?:jogos?|jogos?\s+de\s+mesas?(?:\s+e\s+cadeiras?)?)$/.test(service.normalized_name);
  const isSinuca = /^(?:mesa\s+de\s+)?sinuca$/.test(service.normalized_name);
  if (isSinuca) {
    return products.find((product) => normalizeText(product.name).includes("sinuca")) || null;
  }
  if (!isTableAndChairSet) return null;

  const equivalentProducts = products.filter((product) => {
    const name = normalizeText(product.name);
    return name.includes("mesa") && name.includes("cadeira");
  });
  return equivalentProducts.find((product) => normalizeText(product.name).includes("jogo"))
    || equivalentProducts.find((product) => normalizeText(product.name).startsWith("kit "))
    || equivalentProducts[0]
    || null;
}

function Summary({ result, products, selections, onSelectionChange, readyToReserve }) {
  const data = [
    ["Cliente", result.client.name],
    ["Telefone", result.client.phone],
    ["Data do evento", result.event.date],
    ["Data da entrega", result.event.delivery_date],
    ["Horário de entrega", result.event.delivery_time],
    ["Início do evento", result.event.start_time],
    ["Término do evento", result.event.end_time],
    ["Data da retirada", result.event.pickup_date],
    ["Horário da retirada", result.event.pickup_time],
    ["Endereço", result.event.address],
    ["Local", result.event.venue_type],
    [
      "Valor",
      result.total_amount === null
        ? null
        : `R$ ${result.total_amount.toFixed(2).replace(".", ",")}`,
    ],
  ];
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-[#00BFFF]">
          <FileText size={20} />
        </span>
        <div>
          <h2 className="font-black">Dados identificados</h2>
          <p className="text-sm text-slate-500">
            {readyToReserve ? "Dados completos: ao salvar, a reserva será criada diretamente." : "Confira os dados; se faltar informação, a mensagem seguirá para revisão."}
          </p>
        </div>
      </div>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        {data.map(([name, value]) => (
          <div key={name}>
            <dt className="text-xs font-black uppercase tracking-wide text-slate-400">
              {name}
            </dt>
            <dd className="mt-1 font-semibold text-slate-800">
              {value || "Não informado"}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 border-t border-slate-100 pt-5">
        <p className="text-xs font-black uppercase tracking-wide text-slate-400">
          Serviços extraídos
        </p>
        {result.services.length ? (
          <ul className="mt-3 space-y-3">
            {result.services.map((service, index) => (
              <li key={`${service.normalized_name}-${index}`} className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-[minmax(0,1fr)_130px]">
                <label className="text-xs font-bold text-slate-500">
                  Item do catálogo
                  <select value={selections[index]?.product_id || ""} onChange={(event) => onSelectionChange(index, "product_id", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800">
                    <option value="">Escolha um item cadastrado</option>
                    {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                  {!selections[index]?.product_id && <span className="mt-1 block font-medium text-amber-700">“{service.original_name}” não está no catálogo; poderá ser adicionado na revisão.</span>}
                </label>
                <label className="text-xs font-bold text-slate-500">
                  Quantidade
                  <input type="number" min="1" step="1" value={selections[index]?.quantity ?? service.quantity ?? 1} onChange={(event) => onSelectionChange(index, "quantity", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800" />
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-500">
            Nenhum serviço identificado.
          </p>
        )}
      </div>
      {result.issues.length > 0 && (
        <div className="mt-6 rounded-2xl border border-amber-100 bg-amber-50 p-4">
          <p className="flex items-center gap-2 font-bold text-amber-800">
            <TriangleAlert size={18} /> Revisão necessária
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
            {result.issues.map((issue) => (
              <li key={issue.field}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function AppointmentImport() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(null);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [products, setProducts] = useState([]);
  const [serviceSelections, setServiceSelections] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!supabase) return;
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
    if (!isAdmin || !supabase) return;
    supabase
      .from("products")
      .select("id, name")
      .eq("active", true)
      .order("name")
      .then(({ data, error }) => {
        if (error) setNotice(`Não foi possível carregar o catálogo: ${error.message}`);
        else setProducts(data || []);
      });
  }, [isAdmin]);
  const process = () => {
    if (!message.trim())
      return setNotice("Cole uma mensagem de agendamento para continuar.");
    setNotice("");
    const parsed = parseAppointmentMessage(message);
    setResult(parsed);
    setServiceSelections(parsed.services.map((service) => ({
      product_id: findCatalogProduct(products, service)?.id || "",
      quantity: service.quantity || 1,
    })));
  };
  const changeServiceSelection = (index, field, value) => {
    setServiceSelections((current) => current.map((selection, itemIndex) => itemIndex === index
      ? { ...selection, [field]: field === "quantity" ? Math.max(1, Math.floor(Number(value) || 1)) : value }
      : selection));
  };
  const selectedServices = result?.services.flatMap((service, index) => {
    const selection = serviceSelections[index] || {};
    const product = products.find((item) => item.id === selection.product_id);
    return product ? [{ original_name: product.name, quantity: Number(selection.quantity ?? service.quantity ?? 1) }] : [];
  }) || [];
  const missingCatalogItems = Boolean(result && (
    result.services.length === 0
    || serviceSelections.length !== result.services.length
    || selectedServices.length !== result.services.length
  ));
  const automaticReservationIssues = result
    ? [
      ...result.issues,
      ...reviewIssues(result, selectedServices),
      ...(!result.client.phone ? [{ message: "Informe um telefone de contato." }] : []),
      ...(result.total_amount === null || result.total_amount === undefined ? [{ message: "Informe o valor total." }] : []),
      ...(missingCatalogItems ? [{ message: "Associe todos os serviços a itens cadastrados no catálogo." }] : []),
    ]
    : [];
  const readyToReserve = Boolean(result && automaticReservationIssues.length === 0);
  const save = async () => {
    if (!supabase || !result) return;
    setBusy(true);
    setNotice("");
    try {
      const contentHash = await hashAppointmentMessage(message);
      const { data: existing, error: duplicateError } = await supabase
        .from("appointment_messages")
        .select("id, status")
        .eq("source", "manual")
        .eq("content_hash", contentHash)
        .limit(1);
      if (duplicateError) throw duplicateError;
      if (existing?.length) {
        const existingStatus = existing[0].status;
        if (["pending_review", "ready_to_confirm"].includes(existingStatus)) {
          setNotice("Esta mensagem já está na fila de revisão.");
        } else if (["confirmed", "completed"].includes(existingStatus)) {
          setNotice("Esta mensagem já foi convertida em reserva. Confira na tela Reservas.");
        } else if (existingStatus === "cancelled") {
          setNotice("Esta mensagem já foi importada, mas a reserva foi cancelada.");
        } else {
          setNotice("Esta mensagem já foi importada anteriormente.");
        }
        return;
      }
      const shouldCreateReservation = readyToReserve;
      const { data: saved, error } = await supabase
        .from("appointment_messages")
        .insert({
          source: "manual",
          content_hash: contentHash,
          original_text: message.trim(),
          status: "pending_review",
          extracted_data: result,
          validation_issues: automaticReservationIssues,
          processed_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (error) throw error;
      const items = result.services.flatMap((service, index) => {
        const selection = serviceSelections[index] || {};
        const product = products.find((item) => item.id === selection.product_id);
        if (!product) return [];
        const itemName = product.name;
        return {
          message_id: saved.id,
          original_name: itemName,
          normalized_name: normalizeText(itemName),
          quantity: Math.max(1, Math.floor(Number(selection.quantity ?? service.quantity) || 1)),
          product_id: product.id,
          match_type: "manual",
          confidence: 1,
          needs_review: false,
        };
      });
      if (items.length) {
        const { error: itemsError } = await supabase
          .from("appointment_message_items")
          .insert(items);
        if (itemsError) throw itemsError;
      }
      if (shouldCreateReservation) {
        const { error: readyError } = await supabase
          .from("appointment_messages")
          .update({ status: "ready_to_confirm" })
          .eq("id", saved.id);
        if (readyError) throw readyError;
        const { data: appointmentId, error: confirmError } = await supabase.rpc(
          "confirm_appointment_message",
          { p_message_id: saved.id },
        );
        if (confirmError) {
          await supabase.from("appointment_messages").update({
            status: "pending_review",
            validation_issues: [{ message: confirmError.message }],
          }).eq("id", saved.id);
          throw confirmError;
        }
        setNotice("Reserva criada com sucesso e adicionada à lista de reservas.");
      } else {
        setNotice("Mensagem enviada para a fila de revisão. Complete os dados e os serviços para criar a reserva.");
      }
      setMessage("");
      setResult(null);
      setServiceSelections([]);
    } catch (error) {
      setNotice(`Não foi possível salvar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };
  if (!isSupabaseConfigured)
    return (
      <main className="grid min-h-screen place-items-center p-5 text-center">
        Configure o Supabase para usar a importação.
      </main>
    );
  if (!session)
    return (
      <main className="grid min-h-screen place-items-center p-5 text-center">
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
      <main className="grid min-h-screen place-items-center p-5 text-center">
        Acesso restrito a administradores.
      </main>
    );
  return (
    <AdminWorkspace>
      <div className="mx-auto max-w-6xl">
        <Link
          to="/admin"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#008fc0]"
        >
          <ArrowLeft size={16} /> Voltar ao painel
        </Link>
        <header className="mt-8 max-w-2xl">
          <p className="text-xs font-black uppercase tracking-[.2em] text-[#00BFFF]">
            Agendamentos
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-[-.04em]">
            Importar mensagem
          </h1>
          <p className="mt-3 leading-relaxed text-slate-500">
            Cole a mensagem enviada ao grupo interno. Com os dados obrigatórios válidos, telefone, valor e serviços associados ao catálogo, o sistema cria a reserva diretamente; mensagens com pendências vão para revisão.
          </p>
          <Link
            to="/admin/agendamentos/revisar"
            className="mt-4 inline-flex text-sm font-bold text-[#008fc0]"
          >
            Ver fila de revisão →
          </Link>
        </header>
        <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-slate-950 px-3 py-1.5 text-white">
            1. Importar mensagem
          </span>
          <span className="rounded-full bg-white px-3 py-1.5 text-slate-500">
            2. Conferir dados e serviços
          </span>
          <span className="rounded-full bg-white px-3 py-1.5 text-slate-500">
            3. Criar ou revisar reserva
          </span>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-black">Mensagem original</h2>
              <button
                onClick={() => {
                setMessage(example);
                  setResult(null);
                setServiceSelections([]);
                }}
                className="text-sm font-bold text-[#008fc0]"
              >
                Usar exemplo
              </button>
            </div>
            <textarea
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setResult(null);
                setServiceSelections([]);
              }}
              placeholder="Cole aqui a mensagem de agendamento..."
              className="mt-4 min-h-[420px] w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-relaxed outline-none focus:border-[#00BFFF] focus:bg-white"
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={process}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
              >
                <ClipboardPaste size={17} /> Processar mensagem
              </button>
              {result && (
                <button
                  disabled={busy}
                  onClick={save}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
                >
                  {busy ? (
                    <LoaderCircle className="animate-spin" size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}{" "}
                  {readyToReserve ? "Criar reserva" : "Enviar para revisão"}
                </button>
              )}
            </div>
          </section>
          {result ? (
            <Summary result={result} products={products} selections={serviceSelections} onSelectionChange={changeServiceSelection} readyToReserve={readyToReserve} />
          ) : (
            <section className="grid place-items-center rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              <div>
                <ClipboardPaste className="mx-auto text-[#00BFFF]" size={32} />
                <h2 className="mt-4 text-lg font-black text-slate-800">
                  Aguardando uma mensagem
                </h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed">
                  Após processar, você verá os dados extraídos e os campos que
                  exigem revisão.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
      {notice && <ActionNotice message={notice} onDismiss={() => setNotice("")} />}
    </AdminWorkspace>
  );
}
