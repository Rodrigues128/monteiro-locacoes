import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  LoaderCircle,
  PackagePlus,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  TriangleAlert,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import { isSupabaseConfigured } from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import { renderQuotePdf } from "@/lib/quotePdf";
import { formatPersonName } from "@/lib/appointmentParser";

export type CrmModuleKey =
  | "customers"
  | "quotes"
  | "finance"
  | "contracts"
  | "receipts"
  | "availability"
  | "statistics"
  | "company";

type Customer = {
  id: string;
  name: string;
  document_number?: string | null;
  phone?: string | null;
  created_at: string;
};
type Appointment = {
  id: string;
  event_date: string;
  start_time?: string | null;
  end_time?: string | null;
  status: string;
  total_amount?: number | null;
  customers?: Customer | Customer[] | null;
  appointment_items?: {
    quantity: number;
    original_name: string;
  }[];
};
type Quote = {
  id: string;
  title: string;
  event_date?: string | null;
  total_amount?: number | null;
  status: string;
  valid_until?: string | null;
  notes?: string | null;
  customers?: Customer | Customer[] | null;
  quote_items?: QuoteItem[];
};
type QuoteItem = {
  id?: string;
  description: string;
  quantity: number;
  unit_amount: number;
  products?: { name?: string } | { name?: string }[] | null;
};
type ProductOption = {
  id: string;
  name: string;
  price?: number | null;
};
type DraftQuoteItem = {
  id: string;
  productId: string;
  description: string;
  quantity: number;
  unitAmount: number;
};
type FinancialEntry = {
  id: string;
  description: string;
  category?: string | null;
  entry_type: "income" | "expense";
  amount: number;
  due_date?: string | null;
  paid_at?: string | null;
  status: "pending" | "paid" | "overdue" | "cancelled";
};
type Contract = {
  id: string;
  title: string;
  status: "draft" | "sent" | "signed" | "cancelled";
  signed_at?: string | null;
  created_at: string;
  customers?: Customer | Customer[] | null;
};
type Receipt = {
  id: string;
  receipt_number: string;
  amount: number;
  issued_at: string;
  customers?: Customer | Customer[] | null;
};
type AvailabilityBlock = {
  id: string;
  title: string;
  start_at: string;
  end_at: string;
  block_type: "unavailable" | "maintenance" | "internal";
};
type Notice = { tone: "success" | "error"; message: string } | null;

const moduleMeta: Record<
  CrmModuleKey,
  { eyebrow: string; title: string; description: string; icon: typeof Users }
> = {
  customers: {
    eyebrow: "Relacionamento",
    title: "Clientes",
    description:
      "Centralize os dados de contato e acompanhe quem já alugou com a Monteiro.",
    icon: Users,
  },
  quotes: {
    eyebrow: "Comercial",
    title: "Orçamentos",
    description:
      "Registre propostas, acompanhe a validade e avance somente as oportunidades aprovadas.",
    icon: FileText,
  },
  finance: {
    eyebrow: "Financeiro",
    title: "Financeiro",
    description:
      "Controle entradas, saídas e contas que ainda precisam de atenção.",
    icon: WalletCards,
  },
  contracts: {
    eyebrow: "Documentos",
    title: "Contratos",
    description: "Organize contratos por cliente e acompanhe cada assinatura.",
    icon: FileCheck2,
  },
  receipts: {
    eyebrow: "Documentos",
    title: "Recibos",
    description:
      "Registre os comprovantes emitidos e mantenha o histórico financeiro organizado.",
    icon: ReceiptText,
  },
  availability: {
    eyebrow: "Planejamento",
    title: "Disponibilidade",
    description:
      "Veja os eventos confirmados e bloqueie períodos para manutenção ou operação interna.",
    icon: CalendarDays,
  },
  statistics: {
    eyebrow: "Inteligência",
    title: "Estatísticas",
    description:
      "Acompanhe os principais números da operação para decidir com mais clareza.",
    icon: BarChart3,
  },
  company: {
    eyebrow: "Configurações",
    title: "Empresa",
    description:
      "Mantenha os dados usados nos documentos e no atendimento sempre atualizados.",
    icon: Building2,
  },
};

function getCustomer(value: Appointment["customers"]) {
  return Array.isArray(value) ? value[0] : value;
}

function formatMoney(value?: number | null) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function formatDate(value?: string | null) {
  if (!value) return "A definir";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Users;
  title: string;
  description: string;
}) {
  return (
    <div className="grid place-items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cyan-50 text-[#00BFFF]">
        <Icon size={27} />
      </span>
      <h2 className="mt-5 text-xl font-black">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        {description}
      </p>
    </div>
  );
}

function ModuleHeader({
  module,
  action,
  children,
}: {
  module: CrmModuleKey;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const meta = moduleMeta[module];
  const Icon = meta.icon;
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/admin"
          className="text-sm font-bold text-slate-500 transition hover:text-[#008fc0]"
        >
          ← Voltar à visão geral
        </Link>
        <div className="flex items-center gap-3">
          {children}
          {action}
        </div>
      </div>
      <header className="mt-9 flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-slate-950 text-cyan-300 shadow-lg">
          <Icon size={26} />
        </span>
        <div>
          <p className="text-xs font-black uppercase tracking-[.2em] text-[#00BFFF]">
            {meta.eyebrow}
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-[-.045em]">
            {meta.title}
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-slate-500">
            {meta.description}
          </p>
        </div>
      </header>
    </>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

function TextInput({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      <span>{label}</span>
      <input
        {...props}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
      />
    </label>
  );
}

function SelectInput({
  label,
  children,
  ...props
}: {
  label: string;
  children: React.ReactNode;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      <span>{label}</span>
      <select
        {...props}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
      >
        {children}
      </select>
    </label>
  );
}

function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      disabled={pending}
      type="submit"
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
    >
      {pending && <LoaderCircle size={17} className="animate-spin" />}
      {children}
    </button>
  );
}

function FormActions({
  pending,
  onCancel,
  children,
}: {
  pending: boolean;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
      <button
        type="button"
        disabled={pending}
        onClick={onCancel}
        className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
      >
        Cancelar
      </button>
      <SubmitButton pending={pending}>{children}</SubmitButton>
    </div>
  );
}

function NoticeBanner({ notice }: { notice: Notice }) {
  const [visibleNotice, setVisibleNotice] = useState<Notice>(notice);

  useEffect(() => {
    setVisibleNotice(notice);
  }, [notice]);

  useEffect(() => {
    if (notice?.tone !== "success") return undefined;
    const timeout = window.setTimeout(() => setVisibleNotice(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  if (!visibleNotice) return null;
  const successful = visibleNotice.tone === "success";
  return (
    <div
      role={successful ? "status" : "alert"}
      className={`mt-6 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${successful ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-rose-100 bg-rose-50 text-rose-800"}`}
    >
      {successful ? <CheckCircle2 className="mt-0.5 shrink-0" size={18} /> : <TriangleAlert className="mt-0.5 shrink-0" size={18} />}
      <p className="flex-1 leading-relaxed">{visibleNotice.message}</p>
      <button
        type="button"
        onClick={() => setVisibleNotice(null)}
        className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg transition hover:bg-black/5"
        aria-label="Fechar mensagem"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function CustomersModule() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [pending, setPending] = useState(false);
  const [pendingDeleteCustomer, setPendingDeleteCustomer] = useState<Customer | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const load = async () => {
    const { data, error } = await supabase!
      .from("customers")
      .select("id, name, document_number, phone, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setCustomers((data || []) as Customer[]);
  };

  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar os clientes: ${getErrorMessage(error)}`,
      }),
    );
  }, []);
  const visible = useMemo(() => {
    const value = query.trim().toLocaleLowerCase("pt-BR");
    return customers.filter(
      (customer) =>
        !value ||
        [customer.name, customer.document_number, customer.phone]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(value),
    );
  }, [customers, query]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setNotice(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const customerData = {
        name: formatPersonName(String(data.get("name") || "")),
        document_number:
          String(data.get("document_number") || "").replace(/\D/g, "") ||
          null,
        phone: String(data.get("phone") || "").replace(/\D/g, "") || null,
      };
      const { error } = editingCustomer
        ? await supabase!
            .from("customers")
            .update(customerData)
            .eq("id", editingCustomer.id)
        : await supabase!.from("customers").insert(customerData);
      if (error) throw error;
      form.reset();
      setOpenForm(false);
      setEditingCustomer(null);
      setNotice({
        tone: "success",
        message: editingCustomer
          ? "Cadastro do cliente atualizado com sucesso."
          : "Cliente cadastrado com sucesso.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível cadastrar o cliente: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };

  const deleteCustomer = async () => {
    if (!pendingDeleteCustomer) return;
    setDeleteBusy(true);
    setNotice(null);
    try {
      const { data: appointments, error: appointmentsError } = await supabase!
        .from("appointments")
        .select("id")
        .eq("customer_id", pendingDeleteCustomer.id)
        .limit(1);
      if (appointmentsError) throw appointmentsError;
      if (appointments?.length) {
        setNotice({
          tone: "error",
          message: "Este cliente tem reservas vinculadas e não pode ser excluído. Exclua as reservas de teste primeiro ou mantenha o cadastro para preservar o histórico.",
        });
        setPendingDeleteCustomer(null);
        return;
      }

      const { error } = await supabase!
        .from("customers")
        .delete()
        .eq("id", pendingDeleteCustomer.id);
      if (error) throw error;
      setCustomers((current) => current.filter((customer) => customer.id !== pendingDeleteCustomer.id));
      setPendingDeleteCustomer(null);
      setNotice({
        tone: "success",
        message: "Cadastro do cliente excluído. Orçamentos, contratos e recibos relacionados permanecem salvos sem vínculo com este cliente.",
      });
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível excluir o cliente: ${getErrorMessage(error)}`,
      });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <ModuleHeader
        module="customers"
        action={
          <button
            onClick={() => {
              if (openForm) {
                setOpenForm(false);
                setEditingCustomer(null);
              } else {
                setEditingCustomer(null);
                setOpenForm(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar cadastro" : "Novo cliente"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      {openForm && (
        <Panel className="mt-6">
          <form
            key={editingCustomer?.id || "new-customer"}
            onSubmit={save}
            className="grid gap-4 md:grid-cols-3"
          >
            <TextInput
              label="Nome do cliente"
              name="name"
              required
              defaultValue={editingCustomer?.name || ""}
              placeholder="Nome completo"
            />
            <TextInput
              label="CPF/CNPJ"
              name="document_number"
              inputMode="numeric"
              defaultValue={editingCustomer?.document_number || ""}
              placeholder="Somente números"
            />
            <TextInput
              label="Telefone"
              name="phone"
              inputMode="tel"
              defaultValue={editingCustomer?.phone || ""}
              placeholder="(67) 99999-9999"
            />
            <div className="md:col-span-3">
              <FormActions pending={pending} onCancel={() => {
                setOpenForm(false);
                setEditingCustomer(null);
              }}>
                {editingCustomer ? "Salvar alterações" : "Salvar cliente"}
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <Panel className="mt-7">
        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            size={18}
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome, CPF/CNPJ ou telefone"
            className="w-full rounded-2xl bg-slate-50 py-3 pl-11 pr-4 font-medium outline-none focus:ring-2 focus:ring-cyan-100"
          />
        </label>
        <div className="mt-5 overflow-x-auto">
          {visible.length ? (
            <table className="w-full min-w-[620px] text-left">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">Telefone</th>
                  <th className="px-3 py-3">CPF/CNPJ</th>
                  <th className="px-3 py-3">Cadastro</th>
                  <th className="px-3 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((customer) => (
                  <tr key={customer.id} className="text-sm">
                    <td className="px-3 py-4 font-black">{customer.name}</td>
                    <td className="px-3 py-4 text-slate-600">
                      {customer.phone || "—"}
                    </td>
                    <td className="px-3 py-4 text-slate-600">
                      {customer.document_number || "—"}
                    </td>
                    <td className="px-3 py-4 text-slate-500">
                      {formatDate(customer.created_at)}
                    </td>
                    <td className="px-3 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCustomer(customer);
                          setOpenForm(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                      >
                        <Pencil size={14} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteCustomer(customer)}
                        className="ml-2 inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                        aria-label={`Excluir cadastro de ${customer.name}`}
                        title="Excluir cliente"
                      >
                        <Trash2 size={14} /> Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState
              icon={Users}
              title="Nenhum cliente encontrado"
              description="Cadastre o primeiro cliente ou ajuste a busca acima."
            />
          )}
        </div>
      </Panel>
      {pendingDeleteCustomer && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/50 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-700"><Trash2 size={22} /></span>
              <div>
                <h2 id="delete-customer-title" className="text-xl font-black text-slate-900">Excluir este cliente?</h2>
                <p className="mt-1 text-sm text-slate-500">{pendingDeleteCustomer.name}</p>
              </div>
            </div>
            <p className="mt-5 rounded-2xl bg-rose-50 p-4 text-sm leading-relaxed text-rose-800">
              O cadastro será removido. Orçamentos, contratos e recibos existentes serão mantidos, mas ficarão sem vínculo com o cliente. Clientes com reservas vinculadas não podem ser excluídos para preservar o histórico.
            </p>
            <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <button type="button" disabled={deleteBusy} onClick={() => setPendingDeleteCustomer(null)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60">Voltar</button>
              <button type="button" disabled={deleteBusy} onClick={deleteCustomer} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 py-3 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-60">
                {deleteBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
                {deleteBusy ? "Excluindo..." : "Excluir cliente"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function QuotesModule({ customers }: { customers: Customer[] }) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [draftItems, setDraftItems] = useState<DraftQuoteItem[]>([]);
  const load = async () => {
    const { data, error } = await supabase!
      .from("quotes")
      .select(
        "id, title, event_date, total_amount, status, valid_until, notes, customers(name, phone, document_number), quote_items(id, description, quantity, unit_amount, products(name))",
      )
      .order("created_at", { ascending: false });
    if (error) throw error;
    setQuotes((data || []) as Quote[]);
  };
  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar os orçamentos: ${getErrorMessage(error)}`,
      }),
    );
    supabase!
      .from("products")
      .select("id, name, price")
      .eq("active", true)
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          setNotice({
            tone: "error",
            message: `Não foi possível carregar o catálogo: ${getErrorMessage(error)}`,
          });
          return;
        }
        setProducts((data || []) as ProductOption[]);
      });
  }, []);

  const quoteTotal = useMemo(
    () =>
      draftItems.reduce(
        (total, item) => total + item.quantity * item.unitAmount,
        0,
      ),
    [draftItems],
  );

  const closeForm = () => {
    setOpenForm(false);
    setSelectedProductId("");
    setDraftItems([]);
  };

  const addProduct = () => {
    const product = products.find((item) => item.id === selectedProductId);
    if (!product) {
      setNotice({ tone: "error", message: "Escolha um produto do catálogo." });
      return;
    }
    const existing = draftItems.find((item) => item.productId === product.id);
    if (existing) {
      setDraftItems((items) =>
        items.map((item) =>
          item.id === existing.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        ),
      );
    } else {
      setDraftItems((items) => [
        ...items,
        {
          id: crypto.randomUUID(),
          productId: product.id,
          description: product.name,
          quantity: 1,
          unitAmount: Number(product.price || 0),
        },
      ]);
    }
    setSelectedProductId("");
  };

  const updateItem = (
    id: string,
    field: "quantity" | "unitAmount",
    value: number,
  ) => {
    setDraftItems((items) =>
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]:
                field === "quantity"
                  ? Math.max(1, Math.trunc(value || 1))
                  : Math.max(0, value || 0),
            }
          : item,
      ),
    );
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setNotice(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    let quoteId: string | null = null;
    try {
      if (!draftItems.length)
        throw new Error("Adicione pelo menos um produto ao orçamento.");
      const { data: savedQuote, error } = await supabase!
        .from("quotes")
        .insert({
          title: String(data.get("title") || "").trim(),
          customer_id: String(data.get("customer_id") || "") || null,
          event_date: String(data.get("event_date") || "") || null,
          valid_until: String(data.get("valid_until") || "") || null,
          notes: String(data.get("notes") || "").trim() || null,
          total_amount: quoteTotal,
          status: "draft",
        })
        .select("id")
        .single();
      if (error) throw error;
      quoteId = savedQuote.id;
      const { error: itemsError } = await supabase!
        .from("quote_items")
        .insert(
          draftItems.map((item) => ({
            quote_id: quoteId,
            product_id: item.productId,
            description: item.description,
            quantity: item.quantity,
            unit_amount: item.unitAmount,
          })),
        );
      if (itemsError) throw itemsError;
      form.reset();
      closeForm();
      setNotice({ tone: "success", message: "Orçamento salvo como rascunho." });
      await load();
    } catch (error) {
      if (quoteId) await supabase!.from("quotes").delete().eq("id", quoteId);
      setNotice({
        tone: "error",
        message: `Não foi possível salvar o orçamento: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };

  const createPdf = async (quote: Quote) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setNotice({
        tone: "error",
        message: "Permita a abertura de uma nova aba para gerar o PDF.",
      });
      return;
    }
    setGeneratingId(quote.id);
    printWindow.document.write("<title>Gerando orçamento...</title>");
    try {
      const { data: company, error } = await supabase!
        .from("company_profiles")
        .select(
          "trade_name, document_number, phone, whatsapp, email, address, city, state",
        )
        .maybeSingle();
      if (error) throw error;
      const customer = getCustomer(quote.customers);
      const items = (quote.quote_items || []).map((item) => ({
        description:
          (Array.isArray(item.products) ? item.products[0] : item.products)
            ?.name || item.description,
        quantity: Number(item.quantity || 1),
        unitAmount: Number(item.unit_amount || 0),
      }));
      renderQuotePdf(
        printWindow,
        {
          title: quote.title,
          eventDate: quote.event_date,
          validUntil: quote.valid_until,
          totalAmount: Number(quote.total_amount || 0),
          notes: quote.notes,
          customer: customer
            ? {
                name: customer.name,
                phone: customer.phone,
                documentNumber: customer.document_number,
              }
            : null,
          items,
        },
        {
          tradeName: company?.trade_name,
          documentNumber: company?.document_number,
          phone: company?.phone,
          whatsapp: company?.whatsapp,
          email: company?.email,
          address: company?.address,
          city: company?.city,
          state: company?.state,
        },
      );
      setNotice({
        tone: "success",
        message: "Documento aberto. Use “Salvar / imprimir PDF” na nova aba.",
      });
    } catch (error) {
      printWindow.close();
      setNotice({
        tone: "error",
        message: `Não foi possível gerar o PDF: ${getErrorMessage(error)}`,
      });
    } finally {
      setGeneratingId(null);
    }
  };

  const styles: Record<string, string> = {
    draft: "bg-slate-100 text-slate-600",
    sent: "bg-cyan-100 text-cyan-800",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-rose-100 text-rose-800",
    expired: "bg-amber-100 text-amber-800",
  };
  return (
    <>
      <ModuleHeader
        module="quotes"
        action={
          <button
            onClick={() => (openForm ? closeForm() : setOpenForm(true))}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar formulário" : "Novo orçamento"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      {openForm && (
        <Panel className="mt-6">
          <form
            onSubmit={save}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            <TextInput
              label="Título"
              name="title"
              required
              placeholder="Ex.: Festa da Maria"
            />
            <SelectInput label="Cliente" name="customer_id">
              <option value="">Cliente ainda não cadastrado</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </SelectInput>
            <TextInput label="Data do evento" name="event_date" type="date" />
            <TextInput label="Válido até" name="valid_until" type="date" />
            <label className="block text-sm font-bold text-slate-700 md:col-span-2 lg:col-span-3">
              Observações
              <textarea
                name="notes"
                rows={3}
                placeholder="Condições, prazo de montagem, frete ou outra informação importante."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
              />
            </label>
            <div className="rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/50 p-4 md:col-span-2 lg:col-span-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <SelectInput
                    label="Produtos da proposta"
                    value={selectedProductId}
                    onChange={(event) => setSelectedProductId(event.target.value)}
                  >
                    <option value="">Escolha um produto do catálogo</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                        {product.price !== null && product.price !== undefined
                          ? ` · ${formatMoney(product.price)}`
                          : " · valor a definir"}
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <button
                  type="button"
                  onClick={addProduct}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-white px-4 py-3 text-sm font-bold text-cyan-800 transition hover:bg-cyan-100"
                >
                  <PackagePlus size={17} /> Adicionar produto
                </button>
              </div>
              {draftItems.length ? (
                <div className="mt-4 space-y-2">
                  {draftItems.map((item) => (
                    <div
                      key={item.id}
                      className="grid gap-3 rounded-xl bg-white p-3 sm:grid-cols-[1fr_100px_140px_auto] sm:items-end"
                    >
                      <p className="truncate text-sm font-black text-slate-800">
                        {item.description}
                      </p>
                      <TextInput
                        label="Qtd."
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(item.id, "quantity", Number(event.target.value))
                        }
                      />
                      <TextInput
                        label="Valor unit."
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitAmount}
                        onChange={(event) =>
                          updateItem(item.id, "unitAmount", Number(event.target.value))
                        }
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((items) =>
                            items.filter((draftItem) => draftItem.id !== item.id),
                          )
                        }
                        className="grid h-11 w-11 place-items-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                        aria-label={`Remover ${item.description}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-cyan-100 pt-3">
                    <p className="text-sm font-bold text-slate-500">Valor estimado</p>
                    <p className="text-xl font-black text-slate-900">{formatMoney(quoteTotal)}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm font-medium text-slate-500">
                  Adicione os produtos que farão parte deste orçamento.
                </p>
              )}
            </div>
            <div className="flex items-end md:col-span-2 lg:col-span-3">
              <FormActions pending={pending} onCancel={closeForm}>
                Criar orçamento
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <div className="mt-7 grid gap-4 xl:grid-cols-2">
        {quotes.length ? (
          quotes.map((quote) => (
            <Panel key={quote.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black">{quote.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {getCustomer(quote.customers)?.name || "Cliente a definir"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-black ${styles[quote.status] || styles.draft}`}
                >
                  {quote.status === "draft" ? "Rascunho" : quote.status}
                </span>
              </div>
              <div className="mt-5 flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-500">
                  Evento:{" "}
                  <strong className="text-slate-700">
                    {formatDate(quote.event_date)}
                  </strong>
                  <br />
                  Validade:{" "}
                  <strong className="text-slate-700">
                    {formatDate(quote.valid_until)}
                  </strong>
                </p>
                <p className="text-xl font-black">
                  {formatMoney(quote.total_amount)}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-slate-400">
                  {(quote.quote_items || []).length} item(ns) na proposta
                </p>
                <button
                  type="button"
                  disabled={generatingId === quote.id}
                  onClick={() => createPdf(quote)}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 transition hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60"
                >
                  {generatingId === quote.id ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Download size={15} />
                  )}
                  Gerar PDF
                </button>
              </div>
            </Panel>
          ))
        ) : (
          <div className="xl:col-span-2">
            <EmptyState
              icon={FileText}
              title="Nenhum orçamento cadastrado"
              description="Crie uma proposta para acompanhar seus atendimentos antes de confirmar uma reserva."
            />
          </div>
        )}
      </div>
    </>
  );
}

function FinanceModule() {
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const load = async () => {
    const { data, error } = await supabase!
      .from("financial_entries")
      .select(
        "id, description, category, entry_type, amount, due_date, paid_at, status",
      )
      .order("due_date", { ascending: true });
    if (error) throw error;
    setEntries((data || []) as FinancialEntry[]);
  };
  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar o financeiro: ${getErrorMessage(error)}`,
      }),
    );
  }, []);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const { error } = await supabase!
        .from("financial_entries")
        .insert({
          description: String(data.get("description") || "").trim(),
          category: String(data.get("category") || "").trim() || null,
          entry_type: String(data.get("entry_type")),
          amount: Number(data.get("amount") || 0),
          due_date: String(data.get("due_date") || "") || null,
          status: String(data.get("status")),
        });
      if (error) throw error;
      form.reset();
      setOpenForm(false);
      setNotice({
        tone: "success",
        message: "Lançamento financeiro adicionado.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível adicionar o lançamento: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };
  const totals = entries.reduce(
    (total, entry) => ({
      income:
        total.income +
        (entry.entry_type === "income" ? Number(entry.amount) : 0),
      expense:
        total.expense +
        (entry.entry_type === "expense" ? Number(entry.amount) : 0),
    }),
    { income: 0, expense: 0 },
  );
  return (
    <>
      <ModuleHeader
        module="finance"
        action={
          <button
            onClick={() => setOpenForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar formulário" : "Novo lançamento"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <Panel>
          <p className="text-sm font-bold text-slate-500">Entradas</p>
          <p className="mt-2 text-3xl font-black text-emerald-600">
            {formatMoney(totals.income)}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm font-bold text-slate-500">Saídas</p>
          <p className="mt-2 text-3xl font-black text-rose-600">
            {formatMoney(totals.expense)}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm font-bold text-slate-500">Resultado</p>
          <p className="mt-2 text-3xl font-black">
            {formatMoney(totals.income - totals.expense)}
          </p>
        </Panel>
      </div>
      {openForm && (
        <Panel className="mt-6">
          <form
            onSubmit={save}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            <TextInput
              label="Descrição"
              name="description"
              required
              placeholder="Ex.: Sinal da festa"
            />
            <TextInput
              label="Categoria"
              name="category"
              placeholder="Ex.: Locação"
            />
            <SelectInput label="Tipo" name="entry_type" defaultValue="income">
              <option value="income">Entrada</option>
              <option value="expense">Saída</option>
            </SelectInput>
            <TextInput
              label="Valor"
              name="amount"
              type="number"
              min="0"
              step="0.01"
              required
            />
            <TextInput label="Vencimento" name="due_date" type="date" />
            <SelectInput label="Situação" name="status" defaultValue="pending">
              <option value="pending">Pendente</option>
              <option value="paid">Pago</option>
              <option value="overdue">Em atraso</option>
            </SelectInput>
            <div className="md:col-span-2 lg:col-span-3">
              <FormActions pending={pending} onCancel={() => setOpenForm(false)}>
                Salvar lançamento
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <Panel className="mt-7">
        {entries.length ? (
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <article
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="font-black">{entry.description}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {entry.category || "Sem categoria"} · Vencimento:{" "}
                    {formatDate(entry.due_date)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`font-black ${entry.entry_type === "income" ? "text-emerald-600" : "text-rose-600"}`}
                  >
                    {entry.entry_type === "income" ? "+" : "−"}{" "}
                    {formatMoney(entry.amount)}
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase text-slate-400">
                    {entry.status === "paid"
                      ? "Pago"
                      : entry.status === "overdue"
                        ? "Em atraso"
                        : "Pendente"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={WalletCards}
            title="Seu financeiro começa aqui"
            description="Adicione entradas e saídas para acompanhar o resultado da operação."
          />
        )}
      </Panel>
    </>
  );
}

function ContractsModule({ customers }: { customers: Customer[] }) {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const load = async () => {
    const { data, error } = await supabase!
      .from("contracts")
      .select("id, title, status, signed_at, created_at, customers(name)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setContracts((data || []) as Contract[]);
  };
  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar os contratos: ${getErrorMessage(error)}`,
      }),
    );
  }, []);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const { error } = await supabase!
        .from("contracts")
        .insert({
          title: String(data.get("title") || "").trim(),
          customer_id: String(data.get("customer_id") || "") || null,
          content: String(data.get("content") || ""),
          status: "draft",
        });
      if (error) throw error;
      form.reset();
      setOpenForm(false);
      setNotice({ tone: "success", message: "Contrato criado como rascunho." });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível criar o contrato: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <ModuleHeader
        module="contracts"
        action={
          <button
            onClick={() => setOpenForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar formulário" : "Novo contrato"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      {openForm && (
        <Panel className="mt-6">
          <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Título"
              name="title"
              required
              placeholder="Contrato de locação"
            />
            <SelectInput label="Cliente" name="customer_id">
              <option value="">Selecione depois</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </SelectInput>
            <label className="md:col-span-2 block text-sm font-bold text-slate-700">
              Conteúdo do contrato
              <textarea
                name="content"
                rows={6}
                placeholder="Escreva ou cole aqui o texto-base do contrato."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
              />
            </label>
            <div className="md:col-span-2">
              <FormActions pending={pending} onCancel={() => setOpenForm(false)}>
                Salvar contrato
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <div className="mt-7 grid gap-4 xl:grid-cols-2">
        {contracts.length ? (
          contracts.map((contract) => (
            <Panel key={contract.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black">{contract.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {getCustomer(contract.customers)?.name ||
                      "Cliente a definir"}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
                  {contract.status === "draft"
                    ? "Rascunho"
                    : contract.status === "signed"
                      ? "Assinado"
                      : contract.status}
                </span>
              </div>
              <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
                Criado em {formatDate(contract.created_at)}
                {contract.signed_at
                  ? ` · Assinado em ${formatDate(contract.signed_at)}`
                  : ""}
              </p>
            </Panel>
          ))
        ) : (
          <div className="xl:col-span-2">
            <EmptyState
              icon={FileCheck2}
              title="Nenhum contrato criado"
              description="Crie um rascunho para registrar a documentação de cada locação."
            />
          </div>
        )}
      </div>
    </>
  );
}

function ReceiptsModule({ customers }: { customers: Customer[] }) {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const load = async () => {
    const { data, error } = await supabase!
      .from("receipts")
      .select("id, receipt_number, amount, issued_at, customers(name)")
      .order("issued_at", { ascending: false });
    if (error) throw error;
    setReceipts((data || []) as Receipt[]);
  };
  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar os recibos: ${getErrorMessage(error)}`,
      }),
    );
  }, []);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const { error } = await supabase!
        .from("receipts")
        .insert({
          receipt_number: String(data.get("receipt_number") || "").trim(),
          customer_id: String(data.get("customer_id") || "") || null,
          amount: Number(data.get("amount") || 0),
          issued_at:
            String(data.get("issued_at") || "") ||
            new Date().toISOString().slice(0, 10),
          notes: String(data.get("notes") || "").trim() || null,
        });
      if (error) throw error;
      form.reset();
      setOpenForm(false);
      setNotice({ tone: "success", message: "Recibo registrado com sucesso." });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível registrar o recibo: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <ModuleHeader
        module="receipts"
        action={
          <button
            onClick={() => setOpenForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar formulário" : "Novo recibo"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      {openForm && (
        <Panel className="mt-6">
          <form
            onSubmit={save}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            <TextInput
              label="Número do recibo"
              name="receipt_number"
              required
              placeholder="REC-2026-001"
            />
            <SelectInput label="Cliente" name="customer_id">
              <option value="">Cliente a definir</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </SelectInput>
            <TextInput
              label="Valor"
              name="amount"
              type="number"
              min="0"
              step="0.01"
              required
            />
            <TextInput
              label="Emissão"
              name="issued_at"
              type="date"
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
            <label className="md:col-span-2 lg:col-span-4 block text-sm font-bold text-slate-700">
              Observação
              <input
                name="notes"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
              />
            </label>
            <div className="md:col-span-2 lg:col-span-4">
              <FormActions pending={pending} onCancel={() => setOpenForm(false)}>
                Salvar recibo
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <Panel className="mt-7">
        {receipts.length ? (
          <div className="divide-y divide-slate-100">
            {receipts.map((receipt) => (
              <article
                key={receipt.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="font-black">{receipt.receipt_number}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {getCustomer(receipt.customers)?.name ||
                      "Cliente a definir"}{" "}
                    · Emitido em {formatDate(receipt.issued_at)}
                  </p>
                </div>
                <p className="text-xl font-black">
                  {formatMoney(receipt.amount)}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={ReceiptText}
            title="Nenhum recibo emitido"
            description="Registre os recibos para manter os comprovantes centralizados."
          />
        )}
      </Panel>
    </>
  );
}

function AvailabilityModule() {
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const load = async () => {
    const [blocksResult, appointmentsResult] = await Promise.all([
      supabase!
        .from("availability_blocks")
        .select("id, title, start_at, end_at, block_type")
        .order("start_at", { ascending: true }),
      supabase!
        .from("appointments")
        .select("id, event_date, start_time, end_time, status, customers(name)")
        .in("status", ["confirmed", "draft"])
        .order("event_date", { ascending: true }),
    ]);
    if (blocksResult.error) throw blocksResult.error;
    if (appointmentsResult.error) throw appointmentsResult.error;
    setBlocks((blocksResult.data || []) as AvailabilityBlock[]);
    setAppointments((appointmentsResult.data || []) as Appointment[]);
  };
  useEffect(() => {
    load().catch((error) =>
      setNotice({
        tone: "error",
        message: `Não foi possível carregar a disponibilidade: ${getErrorMessage(error)}`,
      }),
    );
  }, []);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const start = String(data.get("start_at") || "");
      const end = String(data.get("end_at") || "");
      if (!start || !end || end <= start)
        throw new Error("Informe um período válido para o bloqueio.");
      const { error } = await supabase!
        .from("availability_blocks")
        .insert({
          title: String(data.get("title") || "").trim(),
          block_type: String(data.get("block_type")),
          start_at: new Date(start).toISOString(),
          end_at: new Date(end).toISOString(),
        });
      if (error) throw error;
      form.reset();
      setOpenForm(false);
      setNotice({
        tone: "success",
        message: "Período bloqueado na disponibilidade.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível bloquear o período: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <ModuleHeader
        module="availability"
        action={
          <button
            onClick={() => setOpenForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
          >
            {openForm ? <X size={17} /> : <Plus size={17} />}
            {openForm ? "Fechar formulário" : "Bloquear período"}
          </button>
        }
      />
      <NoticeBanner notice={notice} />
      {openForm && (
        <Panel className="mt-6">
          <form
            onSubmit={save}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            <TextInput
              label="Motivo"
              name="title"
              required
              placeholder="Manutenção dos brinquedos"
            />
            <SelectInput label="Tipo" name="block_type">
              <option value="unavailable">Indisponível</option>
              <option value="maintenance">Manutenção</option>
              <option value="internal">Uso interno</option>
            </SelectInput>
            <TextInput
              label="Início"
              name="start_at"
              type="datetime-local"
              required
            />
            <TextInput
              label="Fim"
              name="end_at"
              type="datetime-local"
              required
            />
            <div className="md:col-span-2 lg:col-span-4">
              <FormActions pending={pending} onCancel={() => setOpenForm(false)}>
                Bloquear agenda
              </FormActions>
            </div>
          </form>
        </Panel>
      )}
      <div className="mt-7 grid gap-6 xl:grid-cols-2">
        <Panel>
          <div className="flex items-center gap-3">
            <CalendarDays className="text-[#00BFFF]" size={20} />
            <div>
              <h2 className="font-black">Reservas na agenda</h2>
              <p className="mt-1 text-sm text-slate-500">
                Eventos confirmados e rascunhos.
              </p>
            </div>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {appointments.length ? (
              appointments.slice(0, 12).map((appointment) => (
                <article key={appointment.id} className="py-4">
                  <p className="font-black">
                    {formatDate(appointment.event_date)} ·{" "}
                    {appointment.start_time?.slice(0, 5) || "Horário a definir"}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {getCustomer(appointment.customers)?.name ||
                      "Cliente a definir"}
                  </p>
                </article>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                Nenhuma reserva agendada.
              </p>
            )}
          </div>
        </Panel>
        <Panel>
          <div className="flex items-center gap-3">
            <ClipboardList className="text-amber-500" size={20} />
            <div>
              <h2 className="font-black">Bloqueios manuais</h2>
              <p className="mt-1 text-sm text-slate-500">
                Períodos sem disponibilidade.
              </p>
            </div>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {blocks.length ? (
              blocks.map((block) => (
                <article key={block.id} className="py-4">
                  <p className="font-black">{block.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {new Intl.DateTimeFormat("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(new Date(block.start_at))}{" "}
                    até{" "}
                    {new Intl.DateTimeFormat("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(new Date(block.end_at))}
                  </p>
                </article>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                Nenhum bloqueio cadastrado.
              </p>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

function StatisticsModule() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  useEffect(() => {
    supabase!
      .from("appointments")
      .select(
        "id, event_date, total_amount, status, customers(id), appointment_items(quantity, original_name)",
      )
      .order("event_date", { ascending: false })
      .then(({ data, error }) => {
        if (error)
          setNotice({
            tone: "error",
            message: `Não foi possível carregar as estatísticas: ${error.message}`,
          });
        else setAppointments((data || []) as Appointment[]);
        setLoading(false);
      });
  }, []);
  const confirmed = appointments.filter(
    (appointment) =>
      appointment.status === "confirmed" || appointment.status === "completed",
  );
  const revenue = confirmed.reduce(
    (total, appointment) => total + Number(appointment.total_amount || 0),
    0,
  );
  const average = confirmed.length ? revenue / confirmed.length : 0;
  const serviceCount = new Map<string, number>();
  confirmed.forEach((appointment) =>
    appointment.appointment_items?.forEach((item) => {
      const name = item.original_name || "Serviço sem nome";
      serviceCount.set(
        name,
        (serviceCount.get(name) || 0) + Number(item.quantity || 1),
      );
    }),
  );
  const topServices = [...serviceCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  return (
    <>
      <ModuleHeader module="statistics" />
      <NoticeBanner notice={notice} />
      {loading ? (
        <div className="grid min-h-64 place-items-center">
          <LoaderCircle className="animate-spin text-[#00BFFF]" size={28} />
        </div>
      ) : (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Panel>
              <p className="text-sm font-bold text-slate-500">
                Reservas registradas
              </p>
              <p className="mt-2 text-4xl font-black">{appointments.length}</p>
            </Panel>
            <Panel>
              <p className="text-sm font-bold text-slate-500">
                Eventos concluídos ou confirmados
              </p>
              <p className="mt-2 text-4xl font-black text-emerald-600">
                {confirmed.length}
              </p>
            </Panel>
            <Panel>
              <p className="text-sm font-bold text-slate-500">
                Receita dos eventos
              </p>
              <p className="mt-2 text-3xl font-black">{formatMoney(revenue)}</p>
            </Panel>
            <Panel>
              <p className="text-sm font-bold text-slate-500">Ticket médio</p>
              <p className="mt-2 text-3xl font-black">{formatMoney(average)}</p>
            </Panel>
          </div>
          <Panel className="mt-7">
            <h2 className="font-black">Serviços mais reservados</h2>
            <p className="mt-1 text-sm text-slate-500">
              Ranking calculado com base nos itens das reservas confirmadas e
              concluídas.
            </p>
            {topServices.length ? (
              <ol className="mt-6 divide-y divide-slate-100">
                {topServices.map(([name, quantity], index) => (
                  <li
                    key={name}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="flex items-center gap-4">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-50 text-sm font-black text-[#008fc0]">
                        {index + 1}
                      </span>
                      <p className="font-black">{name}</p>
                    </div>
                    <p className="font-black">
                      {quantity} {quantity === 1 ? "unidade" : "unidades"}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={BarChart3}
                title="Ainda não há dados suficientes"
                description="As estatísticas aparecerão assim que houver reservas confirmadas."
              />
            )}
          </Panel>
        </>
      )}
    </>
  );
}

function CompanyModule() {
  const [company, setCompany] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  useEffect(() => {
    supabase!
      .from("company_profiles")
      .select("*")
      .eq("id", true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error)
          setNotice({
            tone: "error",
            message: `Não foi possível carregar os dados da empresa: ${error.message}`,
          });
        else if (data) setCompany(data as Record<string, string>);
      });
  }, []);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const data = new FormData(event.currentTarget);
    const payload: Record<string, string | null> = {};
    data.forEach((value, key) => {
      payload[key] = String(value).trim() || null;
    });
    try {
      const { error } = await supabase!
        .from("company_profiles")
        .upsert({ id: true, ...payload });
      if (error) throw error;
      setNotice({ tone: "success", message: "Dados da empresa atualizados." });
    } catch (error) {
      setNotice({
        tone: "error",
        message: `Não foi possível salvar os dados: ${getErrorMessage(error)}`,
      });
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <ModuleHeader module="company" />
      <NoticeBanner notice={notice} />
      <Panel className="mt-7">
        <form
          key={company.updated_at || "new-company"}
          onSubmit={save}
          className="grid gap-4 md:grid-cols-2"
        >
          <TextInput
            label="Nome fantasia"
            name="trade_name"
            required
            defaultValue={company.trade_name || "Monteiro Locações"}
          />
          <TextInput
            label="Razão social"
            name="legal_name"
            defaultValue={company.legal_name || ""}
          />
          <TextInput
            label="CNPJ"
            name="document_number"
            defaultValue={company.document_number || ""}
          />
          <TextInput
            label="E-mail"
            name="email"
            type="email"
            defaultValue={company.email || ""}
          />
          <TextInput
            label="Telefone"
            name="phone"
            defaultValue={company.phone || ""}
          />
          <TextInput
            label="WhatsApp"
            name="whatsapp"
            defaultValue={company.whatsapp || ""}
          />
          <TextInput
            label="Endereço"
            name="address"
            defaultValue={company.address || ""}
          />
          <TextInput
            label="Cidade"
            name="city"
            defaultValue={company.city || ""}
          />
          <TextInput
            label="Estado"
            name="state"
            defaultValue={company.state || ""}
          />
          <TextInput
            label="CEP"
            name="postal_code"
            defaultValue={company.postal_code || ""}
          />
          <div className="md:col-span-2 mt-2">
            <SubmitButton pending={pending}>
              Salvar dados da empresa
            </SubmitButton>
          </div>
        </form>
      </Panel>
    </>
  );
}

function useAdminAccess() {
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!supabase) {
      setAllowed(false);
      setReady(true);
      return undefined;
    }
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        if (active) {
          setAllowed(false);
          setReady(true);
        }
        return;
      }
      const { data: admin } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", data.session.user.id)
        .maybeSingle();
      if (active) {
        setAllowed(Boolean(admin));
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  return { ready, allowed };
}

export default function CrmModule({ module }: { module: CrmModuleKey }) {
  const { ready, allowed } = useAdminAccess();
  const [customers, setCustomers] = useState<Customer[]>([]);
  useEffect(() => {
    if (!supabase || !["quotes", "contracts", "receipts"].includes(module))
      return;
    supabase
      .from("customers")
      .select("id, name, document_number, phone, created_at")
      .order("name")
      .then(({ data }) => setCustomers((data || []) as Customer[]));
  }, [module]);
  if (!isSupabaseConfigured)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        Configure o Supabase para usar este módulo.
      </main>
    );
  if (!ready)
    return (
      <main className="grid min-h-screen place-items-center">
        <LoaderCircle className="animate-spin text-[#00BFFF]" size={28} />
      </main>
    );
  if (!allowed)
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <Link
          to="/admin"
          className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white"
        >
          Acesse o painel como administrador
        </Link>
      </main>
    );
  return (
    <AdminWorkspace>
      <div className="mx-auto max-w-7xl">
        {module === "customers" && <CustomersModule />}
        {module === "quotes" && <QuotesModule customers={customers} />}
        {module === "finance" && <FinanceModule />}
        {module === "contracts" && <ContractsModule customers={customers} />}
        {module === "receipts" && <ReceiptsModule customers={customers} />}
        {module === "availability" && <AvailabilityModule />}
        {module === "statistics" && <StatisticsModule />}
        {module === "company" && <CompanyModule />}
      </div>
    </AdminWorkspace>
  );
}
