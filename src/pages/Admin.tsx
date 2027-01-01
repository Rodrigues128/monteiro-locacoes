import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgeDollarSign,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Globe2,
  History,
  Images,
  LoaderCircle,
  ListChecks,
  LockKeyhole,
  Plus,
  PackagePlus,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  Wrench,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchAdminGallery, fetchAdminProducts } from "@/lib/adminCatalog";
import {
  getImageUrl,
  isSupabaseConfigured,
  getSessionPersistence,
  setSessionPersistence,
  STORAGE_BUCKET,
  supabase as authSupabase,
} from "@/lib/supabase";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getStaffHome, type StaffRole } from "@/lib/staffPermissions";

const emptyProduct = {
  name: "",
  category: "",
  sku: "",
  subcategory: "",
  stock_quantity: "",
  operational_status: "not_reviewed",
  recommended_age: "Livre",
  size: "Consultar",
  allows_water: false,
  capacity: "Consultar",
  price: "",
  description: "",
  features: "",
  image_path: null,
  active: true,
};
/** @type {Record<string, string>} */
const imageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const maxImageSize = 5 * 1024 * 1024;
function getInitialTab() {
  const tab = new URLSearchParams(window.location.search).get("tab");
  return tab === "products" || tab === "gallery" ? tab : "overview";
}

/** @param {File} file @param {"products" | "gallery"} folder */
async function uploadImage(file, folder) {
  if (!supabase) throw new Error("Supabase não configurado.");
  const extension = imageExtensions[file.type];
  if (!extension) throw new Error("Envie apenas imagens JPG, PNG ou WEBP.");
  if (file.size > maxImageSize)
    throw new Error("Cada imagem pode ter no máximo 5 MB.");
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** @param {string | null} path */
async function removeImage(path) {
  if (path && supabase)
    await supabase.storage.from(STORAGE_BUCKET).remove([path]);
}

/** @typedef {{ message: string }} NoticeProps */

function Notice(/** @type {NoticeProps} */ { message }) {
  return message ? (
    <p className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white shadow-xl">
      {message}
    </p>
  ) : null;
}

function DeleteConfirmation({ target, busy, onCancel, onConfirm }) {
  if (!target) return null;
  const product = target.type === "product";
  const title = product
    ? `Excluir “${target.item.name}”?`
    : "Excluir esta foto da galeria?";
  const description = product
    ? "A atração será removida do catálogo e não aparecerá mais para seus clientes."
    : "A imagem será removida da galeria pública e do armazenamento do projeto.";

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-5 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl"
      >
        <header className="bg-gradient-to-br from-rose-500 to-rose-700 px-6 py-7 text-white sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
              <Trash2 size={23} />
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
            Ação permanente
          </p>
          <h2
            id="delete-title"
            className="mt-2 text-3xl font-black tracking-[-.04em]"
          >
            {title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/85">
            {description}
          </p>
        </header>
        <div className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm leading-relaxed text-rose-800">
            Esta ação não pode ser desfeita. Confira o item antes de continuar.
          </div>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Trash2 size={17} />
              )}
              {busy ? "Excluindo..." : "Excluir definitivamente"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** @typedef {{ onLogin: () => void }} LoginProps */

function Login(/** @type {LoginProps} */ { onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(getSessionPersistence);
  const submit = async (event) => {
    event.preventDefault();
    if (!authSupabase) return;
    setLoading(true);
    setError("");
    setSessionPersistence(keepSignedIn);
    let loginError = null;
    const { data: loginData, error: requestError } = await authSupabase.functions.invoke("staff-login", {
      body: { username: username.trim(), password },
    });
    if (requestError || !loginData?.access_token || !loginData?.refresh_token) {
      loginError = requestError ?? new Error("Usuário ou senha inválidos.");
    } else {
      const { error } = await authSupabase.auth.setSession({
        access_token: loginData.access_token,
        refresh_token: loginData.refresh_token,
      });
      loginError = error;
    }
    setPassword("");
    setLoading(false);
    if (loginError) setError("Usuário ou senha inválidos.");
    else onLogin();
  };
  return (
    <main className="min-h-screen bg-[#f2f8fb] p-4 text-slate-900 sm:p-7">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_80px_rgba(15,51,70,0.15)] lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col">
          <img
            src="/images/hero-toboga.png"
            alt="Brinquedo inflável da Monteiro Locações"
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#003d59]/90 via-[#081d35]/80 to-[#08111f]/95" />
          <div className="relative flex items-center gap-3">
            <img
              src="/images/logo.jpg"
              alt="Monteiro Locações"
              className="h-12 w-12 rounded-2xl border border-white/30 object-cover"
            />
            <div>
              <p className="font-black tracking-tight">MONTEIRO</p>
              <p className="text-xs font-bold tracking-[.22em] text-cyan-200">
                LOCAÇÕES
              </p>
            </div>
          </div>
          <div className="relative my-auto max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/30 bg-cyan-300/10 px-3 py-1.5 text-xs font-bold text-cyan-100">
              <ShieldCheck size={15} /> ACESSO RESTRITO
            </span>
            <h1 className="mt-6 text-5xl font-black leading-[.95] tracking-[-.05em]">
              Seu catálogo, sempre sob controle.
            </h1>
            <p className="mt-6 max-w-sm text-base leading-relaxed text-slate-200">
              Atualize atrações, preços e fotos da galeria em um único lugar,
              com segurança.
            </p>
          </div>
          <p className="relative text-sm text-slate-300">
            Monteiro Locações · Campo Grande, MS
          </p>
        </section>
        <section className="relative flex items-center justify-center px-6 py-10 sm:px-12 lg:px-16">
          <a
            href="/"
            className="absolute left-6 top-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#008fc0] sm:left-10 sm:top-10"
          >
            <ArrowLeft size={16} /> Voltar ao site
          </a>
          <form onSubmit={submit} className="w-full max-w-md pt-12 lg:pt-0">
            <div className="lg:hidden">
              <div className="flex items-center gap-3">
                <img
                  src="/images/logo.jpg"
                  alt="Monteiro Locações"
                  className="h-12 w-12 rounded-2xl object-cover"
                />
                <div>
                  <p className="font-black tracking-tight">MONTEIRO</p>
                  <p className="text-xs font-bold tracking-[.22em] text-[#00BFFF]">
                    LOCAÇÕES
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-10 text-xs font-black uppercase tracking-[.2em] text-[#00BFFF] lg:mt-0">
              Área administrativa
            </p>
            <h2 className="mt-3 text-4xl font-black tracking-[-.045em] text-slate-900">
              Bem-vindo de volta
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Entre com seu nome de usuário e senha para acessar o painel.
            </p>
            {error && (
              <p className="mt-6 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            <div className="mt-8 space-y-5">
              <label className="block text-sm font-bold text-slate-700">
                Nome de usuário
                <div className="relative mt-2">
                  <UserRound
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    size={19}
                  />
                  <input
                    required
                    autoComplete="username"
                    type="text"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="Digite seu nome de usuário"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#00BFFF] focus:bg-white focus:ring-4 focus:ring-[#00BFFF]/10"
                  />
                </div>
              </label>
              <label className="block text-sm font-bold text-slate-700">
                Senha
                <div className="relative mt-2">
                  <LockKeyhole
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    size={19}
                  />
                  <input
                    required
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-12 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#00BFFF] focus:bg-white focus:ring-4 focus:ring-[#00BFFF]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={
                      showPassword ? "Ocultar senha" : "Mostrar senha"
                    }
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50/40">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(event) => setKeepSignedIn(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#00BFFF] focus:ring-[#00BFFF]"
                />
                <span>
                  <strong className="block text-slate-800">
                    Manter conectado neste dispositivo
                  </strong>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                    Desmarque em computadores compartilhados. Nesse caso, a sessão é encerrada ao fechar o navegador.
                  </span>
                </span>
              </label>
            </div>
            <button
              disabled={loading}
              className="mt-8 flex w-full items-center justify-center rounded-2xl bg-[#00BFFF] py-4 font-black text-white shadow-[0_12px_25px_rgba(0,191,255,0.25)] transition hover:bg-[#00a9dc] hover:shadow-[0_15px_30px_rgba(0,191,255,0.32)] disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? "Entrando..." : "Acessar painel"}
            </button>
            <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
              Acesso exclusivo para administradores autorizados.
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}

/** @typedef {{
 *   product: import("@/lib/catalog").Product | null,
 *   onSaved: (message: string, failed?: boolean) => void,
 *   onCancel: () => void
 * }} ProductFormProps */

function ProductForm(
  /** @type {ProductFormProps} */ { product, onSaved, onCancel },
) {
  const [form, setForm] = useState(() =>
    product
      ? {
          ...product,
          sku: product.sku || "",
          subcategory: product.subcategory || "",
          stock_quantity: product.stockQuantity ?? "",
          operational_status: product.operationalStatus || "not_reviewed",
          recommended_age: product.age || "",
          allows_water: Boolean(product.wet),
          image_path: product.imagePath || null,
          features: product.features.join("\n"),
          price: product.price ?? "",
        }
      : emptyProduct,
  );
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [formTab, setFormTab] = useState("general");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [maintenanceRows, setMaintenanceRows] = useState([]);
  const [historyRows, setHistoryRows] = useState([]);
  const [performance, setPerformance] = useState({ bookings: 0, units: 0, revenue: 0 });
  const [maintenanceTitle, setMaintenanceTitle] = useState("");
  const [maintenanceQuantity, setMaintenanceQuantity] = useState("1");
  const [maintenanceStart, setMaintenanceStart] = useState("");
  const [maintenanceEnd, setMaintenanceEnd] = useState("");
  const [maintenanceStatus, setMaintenanceStatus] = useState("scheduled");
  const [maintenanceNotes, setMaintenanceNotes] = useState("");
  const [maintenanceAffected, setMaintenanceAffected] = useState([]);
  const [maintenanceReviewed, setMaintenanceReviewed] = useState(false);
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);
  const [maintenanceNotice, setMaintenanceNotice] = useState("");
  const [availabilityDate, setAvailabilityDate] = useState("");
  const [availabilityEndDate, setAvailabilityEndDate] = useState("");
  const [availabilityQuantity, setAvailabilityQuantity] = useState("1");
  const [availabilityResult, setAvailabilityResult] = useState(null);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [closePrompt, setClosePrompt] = useState(false);
  const formRef = useRef(null);
  const sectionContentRef = useRef(null);
  const formSections = [
    { value: "general", label: "Informações gerais", icon: ListChecks, description: "Identificação do produto e categoria." },
    { value: "price", label: "Preços", icon: BadgeDollarSign, description: "Valor de locação e condições comerciais." },
    { value: "details", label: "Ficha técnica", icon: ClipboardList, description: "Características, descrição e itens inclusos." },
    { value: "operations", label: "Estoque", icon: Boxes, description: "Quantidade física, situação e disponibilidade." },
    { value: "photos", label: "Fotos e mídias", icon: Images, description: "Imagem principal exibida no catálogo." },
    { value: "publication", label: "Publicação", icon: Globe2, description: "Visibilidade do produto para os clientes." },
    ...(product?.id ? [
      { value: "maintenance", label: "Manutenção", icon: Wrench, description: "Conservação e períodos fora de circulação." },
      { value: "history", label: "Histórico", icon: History, description: "Atividade e desempenho deste produto." },
    ] : []),
  ];
  const activeSectionIndex = Math.max(0, formSections.findIndex((section) => section.value === formTab));
  const activeSection = formSections[activeSectionIndex];
  const sectionProgress = (section) => {
    if (section.value === "general") return form.name.trim() && form.category.trim() ? "complete" : "required";
    if (section.value === "details") return form.description.trim() ? "complete" : "required";
    if (section.value === "photos") return file || form.image_path ? "complete" : "optional";
    return "optional";
  };
  const selectFormSection = (value) => {
    setFormTab(value);
    sectionContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const field = (key, value) => {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
  };
  const requestClose = () => {
    if (dirty) { setClosePrompt(true); return; }
    onCancel();
  };
  useEffect(() => {
    supabase
      ?.from("product_categories")
      .select("name")
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          setCategoryError(`Não foi possível carregar categorias: ${error.message}`);
          return;
        }
        setCategoryOptions(data?.map((item) => item.name) || []);
      });
  }, []);
  useEffect(() => {
    if (!product?.id || !supabase) return;
    Promise.all([
      supabase.from("product_maintenance").select("*").eq("product_id", product.id).order("start_date", { ascending: false }),
      supabase.from("product_history_events").select("id, event_type, summary, details, created_at").eq("product_id", product.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("appointment_items").select("quantity, unit_amount, appointments!inner(id, status)").eq("product_id", product.id).in("appointments.status", ["confirmed", "completed"]),
    ]).then(([maintenance, history, booked]) => {
      if (!maintenance.error) setMaintenanceRows(maintenance.data || []);
      if (!history.error) setHistoryRows(history.data || []);
      if (!booked.error) setPerformance({ bookings: new Set((booked.data || []).map((item) => item.appointments.id)).size, units: (booked.data || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0), revenue: (booked.data || []).reduce((sum, item) => sum + Number(item.unit_amount || 0) * Number(item.quantity || 0), 0) });
    });
  }, [product?.id]);
  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name) return;
    const existing = categoryOptions.find((item) => item.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"));
    if (existing) {
      field("category", existing);
      setNewCategory("");
      setShowCategoryForm(false);
      return;
    }
    setCategoryBusy(true);
    setCategoryError("");
    try {
      const { data, error } = await supabase
        .from("product_categories")
        .insert({ name })
        .select("name")
        .single();
      if (error) throw error;
      setCategoryOptions((current) => [...current, data.name].sort((a, b) => a.localeCompare(b, "pt-BR")));
      field("category", data.name);
      setNewCategory("");
      setShowCategoryForm(false);
    } catch (error) {
      setCategoryError(`Não foi possível adicionar a categoria: ${error.message}`);
    } finally {
      setCategoryBusy(false);
    }
  };
  const checkAvailability = async () => {
    if (!product?.id || !availabilityDate || !availabilityEndDate || !supabase) return;
    setAvailabilityBusy(true);
    setAvailabilityResult(null);
    try {
      const { data, error } = await supabase.rpc("check_product_inventory", {
        p_product_id: product.id,
        p_start_date: availabilityDate,
        p_end_date: availabilityEndDate,
        p_quantity: Number(availabilityQuantity) || 1,
        p_ignore_appointment_id: null,
      });
      if (error) throw error;
      setAvailabilityResult(Array.isArray(data) ? data[0] : data);
    } catch (error) {
      onSaved(`Não foi possível conferir a disponibilidade: ${error.message}`, true);
    } finally {
      setAvailabilityBusy(false);
    }
  };
  const saveMaintenance = async (event) => {
    event?.preventDefault?.();
    if (!product?.id || !supabase) {
      setMaintenanceNotice("Salve o produto antes de registrar uma manutenção.");
      return;
    }
    if (!maintenanceTitle.trim() || !maintenanceStart || (maintenanceEnd && maintenanceEnd < maintenanceStart)) {
      setMaintenanceNotice("Preencha o motivo e informe um período válido.");
      return;
    }
    setMaintenanceBusy(true);
    setMaintenanceNotice("");
    try {
      const endDate = maintenanceEnd || "9999-12-31";
      const { data: impacts, error: impactError } = await supabase
        .from("appointment_items")
        .select("quantity, appointments!inner(id, event_date, delivery_date, pickup_date, status, customers(name))")
        .eq("product_id", product.id)
        .eq("appointments.status", "confirmed")
        .lte("appointments.delivery_date", endDate)
        .gte("appointments.pickup_date", maintenanceStart);
      if (impactError) throw impactError;
      const affected = (impacts || []).map((item) => ({
        id: item.appointments.id,
        name: Array.isArray(item.appointments.customers) ? item.appointments.customers[0]?.name : item.appointments.customers?.name,
        quantity: item.quantity,
      }));
      setMaintenanceAffected(affected);
      if (affected.length && !maintenanceReviewed) {
        setMaintenanceNotice("Há reservas confirmadas neste período. Revise a lista e marque a confirmação antes de salvar.");
        setMaintenanceBusy(false);
        return;
      }
      const { data, error } = await supabase.from("product_maintenance").insert({
        product_id: product.id,
        title: maintenanceTitle.trim(),
        quantity: Math.max(1, Math.floor(Number(maintenanceQuantity) || 1)),
        start_date: maintenanceStart,
        end_date: maintenanceEnd || null,
        status: maintenanceStatus,
        notes: maintenanceNotes.trim(),
      }).select("*").single();
      if (error) throw error;
      setMaintenanceRows((rows) => [data, ...rows]);
      setMaintenanceTitle(""); setMaintenanceQuantity("1"); setMaintenanceStart(""); setMaintenanceEnd(""); setMaintenanceNotes(""); setMaintenanceAffected([]); setMaintenanceReviewed(false);
      setMaintenanceNotice("Manutenção registrada. A disponibilidade do período já considera esta quantidade.");
      const { data: refreshedHistory } = await supabase.from("product_history_events").select("id, event_type, summary, details, created_at").eq("product_id", product.id).order("created_at", { ascending: false }).limit(50);
      if (refreshedHistory) setHistoryRows(refreshedHistory);
    } catch (error) {
      setMaintenanceNotice(`Não foi possível salvar a manutenção: ${error.message}`);
    } finally {
      setMaintenanceBusy(false);
    }
  };
  const updateMaintenanceStatus = async (entry, status) => {
    const { data, error } = await supabase.from("product_maintenance").update({ status }).eq("id", entry.id).select("*").single();
    if (error) { setMaintenanceNotice(`Não foi possível atualizar: ${error.message}`); return; }
    setMaintenanceRows((rows) => rows.map((row) => row.id === entry.id ? data : row));
    setMaintenanceNotice("Status da manutenção atualizado.");
    const { data: refreshedHistory } = await supabase.from("product_history_events").select("id, event_type, summary, details, created_at").eq("product_id", product.id).order("created_at", { ascending: false }).limit(50);
    if (refreshedHistory) setHistoryRows(refreshedHistory);
  };
  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.category.trim()) {
      setFormTab("general");
      onSaved("Informe o nome e a categoria do produto.", true);
      return;
    }
    if (!form.description.trim()) {
      setFormTab("details");
      onSaved("Informe a descrição do produto.", true);
      return;
    }
    setBusy(true);
    try {
      let imagePath = form.image_path;
      if (file) {
        const uploaded = await uploadImage(file, "products");
        imagePath = uploaded;
      }
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        recommended_age: form.recommended_age.trim(),
        size: form.size.trim(),
        allows_water: form.allows_water,
        capacity: form.capacity.trim(),
        description: form.description.trim(),
        active: form.active,
        sku: form.sku.trim() || null,
        subcategory: form.subcategory.trim() || null,
        stock_quantity: form.stock_quantity === "" ? null : Number(form.stock_quantity),
        operational_status: form.operational_status,
        image_path: imagePath,
        price: form.price === "" ? null : Number(form.price),
        features: form.features
          .split("\n")
          .map((feature) => feature.trim())
          .filter(Boolean),
      };
      const query = product
        ? supabase.from("products").update(payload).eq("id", product.id)
        : supabase.from("products").insert(payload);
      const { error } = await query;
      if (error) throw error;
      if (file && product?.image_path) await removeImage(product.image_path);
      onSaved("Produto salvo com sucesso.");
    } catch (error) {
      onSaved(`Erro ao salvar: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:p-4"
      onClick={requestClose}
    >
      <form
        ref={formRef}
        onSubmit={save}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="flex h-dvh w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[90vh] sm:max-h-[900px] sm:max-w-6xl sm:rounded-3xl"
      >
        <header className="flex flex-none items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan-50 text-[#008fc0]"><PackagePlus size={22}/></span>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-[.16em] text-[#008fc0]">Catálogo · Produto</p>
              <h2 id="product-form-title" className="mt-0.5 truncate text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                {product ? "Editar produto" : "Novo produto"}
              </h2>
              <p className="mt-0.5 hidden text-sm text-slate-500 sm:block">
                {product ? `Atualize as informações de ${product.name}.` : "Cadastre um produto ou serviço no catálogo."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
            aria-label="Fechar"
          >
            <X size={19}/>
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav aria-label="Seções do produto" className="flex flex-none gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50/70 p-3 md:w-64 md:flex-col md:gap-1 md:overflow-y-auto md:border-b-0 md:border-r md:p-4">
          {formSections.map((section) => {
            const SectionIcon = section.icon;
            const status = sectionProgress(section);
            const selected = formTab === section.value;
            return <button key={section.value} type="button" onClick={() => selectFormSection(section.value)} aria-current={selected ? "step" : undefined} className={`flex min-w-[174px] items-center gap-3 rounded-xl px-3 py-3 text-left transition md:min-w-0 ${selected ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/80 hover:text-slate-900"}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${selected ? "bg-cyan-50 text-[#008fc0]" : "bg-white text-slate-400 md:bg-transparent"}`}><SectionIcon size={17}/></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold md:text-sm">{section.label}</span><span className="mt-0.5 hidden text-[11px] font-medium text-slate-400 md:block">{status === "complete" ? "Concluída" : status === "required" ? "Obrigatória" : "Opcional"}</span></span>
              {status === "complete" ? <Check size={16} className="shrink-0 text-emerald-600"/> : status === "required" ? <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500"/> : null}
            </button>;
          })}
        </nav>
          <main ref={sectionContentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div key={formTab} className="animate-in fade-in duration-200 p-5 sm:p-7 lg:p-8">
              <div className="mb-6 border-b border-slate-100 pb-5">
                <p className="text-xs font-black uppercase tracking-[.14em] text-[#008fc0]">Etapa {activeSectionIndex + 1} de {formSections.length}</p>
                <h3 className="mt-1 text-xl font-black tracking-tight text-slate-900">{activeSection.label}</h3>
                <p className="mt-1 text-sm text-slate-500">{activeSection.description}</p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
          {(formTab === "general" ? [["name", "Nome do produto"], ["category", "Categoria"]] : formTab === "details" ? [["recommended_age", "Idade recomendada (opcional)"], ["size", "Tamanho / medidas"], ["capacity", "Capacidade"]] : []).map(([key, label]) => key === "category" ? (
            <div key={key} className="text-sm font-bold text-slate-700">
              <label htmlFor="product-category" className="block">{label}</label>
              <select id="product-category" required value={form.category} onChange={(event) => field("category", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-[#00BFFF] focus:bg-white">
                <option value="">Selecione uma categoria</option>
                {categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
              <button type="button" onClick={() => { setShowCategoryForm((open) => !open); setCategoryError(""); }} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-[#008fc0] transition hover:bg-cyan-50"><Plus size={14}/>{showCategoryForm ? "Cancelar nova categoria" : "Criar nova categoria"}</button>
              {showCategoryForm && <div className="mt-2 flex gap-2">
                <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Nova categoria" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium" />
                <button type="button" disabled={categoryBusy || !newCategory.trim()} onClick={addCategory} className="shrink-0 rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{categoryBusy ? "Adicionando..." : "Adicionar"}</button>
              </div>}
              {categoryError && <span className="mt-1 block text-xs font-semibold text-rose-600">{categoryError}</span>}
            </div>
          ) : (
            <label key={key} className="text-sm font-bold text-slate-700">
              {label}
              <input
                required={key !== "recommended_age"}
                value={form[key]}
                onChange={(event) => field(key, event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-[#00BFFF] focus:bg-white"
              />
            </label>
          ))}
          {formTab === "price" && <>
          <label className="text-sm font-bold text-slate-700">
            Preço (deixe vazio para consulta)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(event) => field("price", event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-[#00BFFF] focus:bg-white"
            />
          </label>
          <p className="rounded-xl bg-cyan-50 p-4 text-sm text-cyan-900">O preço público não altera valores já registrados em reservas existentes.</p>
          </>}
          {formTab === "details" && <>
          <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700">
            <input
              type="checkbox"
              checked={form.allows_water}
              onChange={(event) => field("allows_water", event.target.checked)}
              className="h-4 w-4 accent-[#00BFFF]"
            />{" "}
            Permite uso com água
          </label>
          <label className="md:col-span-2 text-sm font-bold text-slate-700">
            Descrição
            <textarea
              required
              value={form.description}
              onChange={(event) => field("description", event.target.value)}
              placeholder="Descreva a atração para o cliente"
              className="mt-2 min-h-28 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-[#00BFFF] focus:bg-white"
            />
          </label>
          <label className="md:col-span-2 text-sm font-bold text-slate-700">
            Recursos inclusos{" "}
            <span className="font-medium text-slate-400">(um por linha)</span>
            <textarea
              value={form.features}
              onChange={(event) => field("features", event.target.value)}
              placeholder="Ex.: Montagem inclusa"
              className="mt-2 min-h-28 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-[#00BFFF] focus:bg-white"
            />
          </label>
          </>}
          {formTab === "photos" && <>
          <label className="text-sm font-bold text-slate-700">
            Foto principal
            <input
              type="file"
              accept="image/*"
              onChange={(event) => { setFile(event.target.files?.[0] || null); setDirty(true); }}
              className="mt-2 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm font-medium text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-[#00BFFF] file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white"
            />
          </label>
          <div className="flex items-center gap-3">
            {form.image_path && (
              <img
                src={getImageUrl(form.image_path)}
                alt="Prévia do produto"
                className="h-16 w-20 rounded-xl object-cover"
              />
            )}
            {file && <span className="text-xs font-semibold text-slate-500">Nova foto: {file.name}</span>}
          </div>
          <p className="md:col-span-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Esta foto é a imagem principal do produto. A galeria do site é administrada em outra página.</p>
          </>}
          {formTab === "operations" && <>
            <label className="text-sm font-bold text-slate-700">SKU (opcional)<input value={form.sku} onChange={(event) => field("sku", event.target.value)} placeholder="Ex.: INF-001" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"/></label>
            <label className="text-sm font-bold text-slate-700">Subcategoria<input value={form.subcategory} onChange={(event) => field("subcategory", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"/></label>
            <label className="text-sm font-bold text-slate-700">Quantidade física<input type="number" min="0" step="1" value={form.stock_quantity} onChange={(event) => field("stock_quantity", event.target.value)} placeholder="Deixe vazio se não foi conferido" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"/><span className="mt-1 block text-xs font-medium text-slate-500">Vazio = desconhecido; zero = sem unidades.</span></label>
            <label className="text-sm font-bold text-slate-700">Situação operacional<select value={form.operational_status} onChange={(event) => field("operational_status", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><option value="not_reviewed">Não avaliado</option><option value="available">Disponível</option><option value="partially_maintained">Manutenção parcial</option><option value="maintenance">Em manutenção</option><option value="unavailable">Indisponível</option></select></label>
            <section className="md:col-span-2 rounded-2xl border border-slate-200 p-4"><h3 className="font-black">Disponibilidade por período</h3><p className="mt-1 text-sm text-slate-500">Considera as reservas confirmadas entre entrega e retirada e as manutenções registradas.</p>{!product?.id ? <p className="mt-3 text-sm text-amber-800">Salve o produto para conferir períodos.</p> : <><div className="mt-3 grid gap-3 sm:grid-cols-4"><label className="text-xs font-bold">Entrega<input type="date" value={availabilityDate} onChange={(event) => setAvailabilityDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2"/></label><label className="text-xs font-bold">Retirada<input type="date" value={availabilityEndDate} onChange={(event) => setAvailabilityEndDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2"/></label><label className="text-xs font-bold">Quantidade<input type="number" min="1" value={availabilityQuantity} onChange={(event) => setAvailabilityQuantity(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2"/></label><button type="button" disabled={!availabilityDate || !availabilityEndDate || availabilityBusy} onClick={checkAvailability} className="self-end rounded-lg bg-slate-950 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{availabilityBusy ? "Conferindo..." : "Conferir"}</button></div>{availabilityResult && <p role="status" className={`mt-3 rounded-xl p-3 text-sm font-bold ${availabilityResult.can_fulfill ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>{!availabilityResult.inventory_known ? "Estoque não informado; informe a quantidade física para calcular." : `${availabilityResult.available_quantity} livre(s), ${availabilityResult.reserved_quantity} reservado(s), ${availabilityResult.maintenance_quantity} em manutenção.${availabilityResult.can_fulfill ? " A quantidade solicitada cabe no estoque." : " Estoque insuficiente para a quantidade solicitada."}`}</p>}</>}</section>
          </>}
          {formTab === "maintenance" && <section className="md:col-span-2 space-y-4"><div><h3 className="font-black">Manutenção do produto</h3><p className="mt-1 text-sm text-slate-500">Registre unidades fora de circulação e o período.</p></div>{!product?.id ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Salve o produto antes de registrar manutenção.</p> : <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"><label className="text-xs font-bold sm:col-span-2">Motivo<input value={maintenanceTitle} onChange={(event) => { setMaintenanceTitle(event.target.value); setMaintenanceReviewed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><label className="text-xs font-bold">Unidades<input type="number" min="1" value={maintenanceQuantity} onChange={(event) => { setMaintenanceQuantity(event.target.value); setMaintenanceReviewed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><label className="text-xs font-bold">Situação<select value={maintenanceStatus} onChange={(event) => { setMaintenanceStatus(event.target.value); setMaintenanceReviewed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="scheduled">Programada</option><option value="in_progress">Em andamento</option></select></label><label className="text-xs font-bold">Início<input type="date" value={maintenanceStart} onChange={(event) => { setMaintenanceStart(event.target.value); setMaintenanceReviewed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><label className="text-xs font-bold">Fim (opcional)<input type="date" value={maintenanceEnd} onChange={(event) => { setMaintenanceEnd(event.target.value); setMaintenanceReviewed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/><span className="mt-1 block font-medium">Sem data = até encerrar manualmente.</span></label><label className="text-xs font-bold sm:col-span-2">Observações<textarea value={maintenanceNotes} onChange={(event) => setMaintenanceNotes(event.target.value)} className="mt-1 min-h-16 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label>{maintenanceAffected.length > 0 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm sm:col-span-2"><p className="font-black">Reservas confirmadas no período ({maintenanceAffected.length})</p><ul className="mt-2">{maintenanceAffected.map((item, index) => <li key={`${item.id}-${index}`}>{item.name || "Cliente"} · {item.quantity} unidade(s)</li>)}</ul><label className="mt-2 flex gap-2 font-semibold"><input type="checkbox" checked={maintenanceReviewed} onChange={(event) => setMaintenanceReviewed(event.target.checked)}/>Revisei as reservas afetadas.</label></div>}<button type="button" disabled={maintenanceBusy} onClick={saveMaintenance} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{maintenanceBusy ? "Salvando..." : "Registrar manutenção"}</button></div>}{maintenanceNotice && <p role="status" className="rounded-xl bg-cyan-50 p-3 text-sm font-semibold">{maintenanceNotice}</p>}<div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[600px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Período</th><th className="p-3">Motivo</th><th className="p-3">Unidades</th><th className="p-3">Situação</th></tr></thead><tbody>{maintenanceRows.map((entry) => <tr key={entry.id} className="border-t border-slate-100"><td className="p-3">{entry.start_date} – {entry.end_date || "até encerrar"}</td><td className="p-3">{entry.title}</td><td className="p-3">{entry.quantity}</td><td className="p-3"><select value={entry.status} onChange={(event) => updateMaintenanceStatus(entry, event.target.value)} className="rounded-lg border border-slate-200 px-2 py-1"><option value="scheduled">Programada</option><option value="in_progress">Em andamento</option><option value="completed">Concluída</option><option value="cancelled">Cancelada</option></select></td></tr>)}{!maintenanceRows.length && <tr><td colSpan={4} className="p-4 text-center text-slate-500">Nenhuma manutenção registrada.</td></tr>}</tbody></table></div></section>}
          {formTab === "history" && <section className="md:col-span-2"><h3 className="font-black">Histórico e desempenho</h3><p className="mt-1 text-sm text-slate-500">Indicadores derivados de itens ligados a reservas e alterações registradas automaticamente.</p>{!product?.id ? <p className="mt-3 text-sm text-amber-800">Histórico e desempenho aparecem depois de salvar o produto.</p> : <><div className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500">Reservas</p><p className="mt-1 text-xl font-black">{performance.bookings}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500">Unidades alugadas</p><p className="mt-1 text-xl font-black">{performance.units}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500">Receita dos itens</p><p className="mt-1 text-xl font-black">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(performance.revenue)}</p></div></div><ol className="mt-4 space-y-2">{historyRows.map((entry) => <li key={entry.id} className="rounded-xl border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-400">{new Date(entry.created_at).toLocaleString("pt-BR")}</p><p className="mt-1 text-sm font-bold">{entry.summary}</p></li>)}{!historyRows.length && <li className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Nenhum evento de histórico.</li>}</ol></>}</section>}
          {formTab === "publication" && <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5"><div><p className="font-black text-slate-900">Visibilidade no catálogo público</p><p className="mt-1 text-sm text-slate-500">Ocultar o produto não apaga nem altera dados de reservas existentes.</p></div><label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700"><input type="checkbox" checked={form.active} onChange={(event) => field("active", event.target.checked)} className="h-4 w-4 accent-[#00BFFF]"/>{form.active ? "Publicado" : "Oculto"}</label></div>}
        </div>
            </div>
          </main>
        </div>
        <footer className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5 sm:px-7">
          <span className="hidden text-xs font-semibold text-slate-400 sm:block">Seção {activeSectionIndex + 1} de {formSections.length}</span>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={requestClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
          >
            Cancelar
          </button>
          {activeSectionIndex > 0 && <button type="button" onClick={() => selectFormSection(formSections[activeSectionIndex - 1].value)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"><ChevronLeft size={16}/>Voltar</button>}
          {activeSectionIndex < formSections.length - 1 && <button type="button" onClick={() => selectFormSection(formSections[activeSectionIndex + 1].value)} className="inline-flex items-center gap-1 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800">Continuar<ChevronRight size={16}/></button>}
          <button
            disabled={busy}
            className="rounded-xl bg-[#00BFFF] px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(0,191,255,0.22)] transition hover:bg-[#00a9dc] disabled:opacity-60"
          >
            {busy ? "Salvando..." : "Salvar produto"}
          </button>
          </div>
        </footer>
      </form>
      {closePrompt && <div className="absolute inset-0 z-10 grid place-items-center bg-slate-950/45 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><h3 id="unsaved-title" className="text-lg font-black">Descartar alterações?</h3><p className="mt-2 text-sm text-slate-600">Há mudanças neste produto que ainda não foram salvas.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setClosePrompt(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold">Continuar editando</button><button type="button" onClick={onCancel} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white">Descartar</button></div></section></div>}
    </div>
  );
}

export default function Admin() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [products, setProducts] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [dashboardData, setDashboardData] = useState({
    financialEntries: [],
    contracts: [],
    quotes: [],
  });
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState(getInitialTab);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(/** @type {boolean | null} */ null);
  const [staffRole, setStaffRole] = useState(/** @type {StaffRole | null} */ null);
  const reload = async () => {
    setDashboardLoading(true);
    setDashboardError("");
    try {
      const [
        loadedProducts,
        loadedGallery,
        loadedReservations,
        pendingMessages,
        financialEntries,
        contracts,
        quotes,
      ] = await Promise.all([
        fetchAdminProducts(),
        fetchAdminGallery(),
        supabase
          .from("appointments")
          .select(
            "id, event_date, start_time, end_time, delivery_date, delivery_time, pickup_date, pickup_time, address, venue_type, total_amount, amount_paid, delivered, picked_up, status, customers(id, name, phone), appointment_items(id, product_id, quantity, original_name)",
          )
          .in("status", ["confirmed", "completed"])
          .order("event_date", { ascending: true }),
        supabase
          .from("appointment_messages")
          .select("id", { count: "exact", head: true })
          .in("status", ["pending_review", "ready_to_confirm"]),
        supabase
          .from("financial_entries")
          .select("id, entry_type, amount, due_date, status")
          .eq("entry_type", "income")
          .in("status", ["pending", "overdue"]),
        supabase.from("contracts").select("id, status").eq("status", "sent"),
        supabase.from("quotes").select("id, event_date, total_amount, status").eq("status", "sent"),
      ]);
      const queryError = [
        loadedReservations.error,
        pendingMessages.error,
        financialEntries.error,
        contracts.error,
        quotes.error,
      ].find(Boolean);
      if (queryError) throw queryError;
      setProducts(loadedProducts);
      setGallery(loadedGallery);
      setReservations(loadedReservations.data || []);
      setPendingReviewCount(pendingMessages.count || 0);
      setDashboardData({
        financialEntries: financialEntries.data || [],
        contracts: contracts.data || [],
        quotes: quotes.data || [],
      });
    } catch (error) {
      setDashboardError(error.message || "Não foi possível carregar os dados da visão geral.");
      throw error;
    } finally {
      setDashboardLoading(false);
    }
  };
  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    const nextTab = new URLSearchParams(search).get("tab");
    setTab(
      nextTab === "products" || nextTab === "gallery" ? nextTab : "overview",
    );
  }, [search]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const restoreSession = async () => {
      if (new URLSearchParams(search).get("logout") === "1") {
        await supabase.auth.signOut();
        if (active) {
          setSession(null);
          setLoading(false);
          navigate("/admin", { replace: true });
        }
        return;
      }

      const {
        data: { session: storedSession },
      } = await supabase.auth.getSession();

      if (!storedSession) {
        if (active) {
          setSession(null);
          setLoading(false);
        }
        return;
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;
      const hasInvalidSession = error?.status === 401 || error?.status === 403;
      if (hasInvalidSession || (!error && !user)) {
        await supabase.auth.signOut({ scope: "local" });
        setSession(null);
      } else {
        setSession({ ...storedSession, user });
      }
      setLoading(false);
    };

    restoreSession();
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (event === "INITIAL_SESSION") return;
        setSession(nextSession);
        setLoading(false);
      },
    );
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session || !supabase) {
      setIsAdmin(null);
      return;
    }
    setIsAdmin(null);
    supabase
      .from("admin_users")
      .select("role, is_active")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error)
          setNotice(
            `Não foi possível confirmar sua permissão: ${error.message}`,
          );
        const role = data?.is_active ? data.role : null;
        setStaffRole(role);
        setIsAdmin(role === "admin" && !error);
      });
  }, [session]);
  useEffect(() => {
    if (session && isAdmin === false && staffRole) navigate(getStaffHome(staffRole), { replace: true });
  }, [session, isAdmin, staffRole, navigate]);
  useEffect(() => {
    if (session && isAdmin)
      reload().catch((error) =>
        setNotice(`Erro ao carregar dados: ${error.message}`),
      );
  }, [session, isAdmin]);
  const notify = (message, failed = false) => {
    setNotice(message);
    if (!failed) {
      setEditing(null);
      reload().catch(() => {});
    }
  };
  const removeProduct = async (product) => {
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);
    if (error) return notify(`Erro ao excluir: ${error.message}`, true);
    await removeImage(product.image_path);
    notify("Produto excluído.");
  };
  const toggleProduct = async (product) => {
    const nextStatus = !product.active;
    const { error } = await supabase
      .from("products")
      .update({ active: nextStatus })
      .eq("id", product.id);
    notify(
      error
        ? `Erro: ${error.message}`
        : `“${product.name}” está ${nextStatus ? "ativa" : "inativa"}.`,
      Boolean(error),
    );
  };
  const bulkToggleProducts = async (ids, active) => {
    if (!ids.length) return;
    const { error } = await supabase.from("products").update({ active }).in("id", ids);
    notify(error ? `Erro ao atualizar produtos: ${error.message}` : `${ids.length} produto(s) ${active ? "publicado(s)" : "ocultado(s)"}.`, Boolean(error));
  };
  const uploadGallery = async (event) => {
    const files = [...(event.target.files || [])];
    if (!files.length) return;
    try {
      await Promise.all(
        files.map(async (file, index) => {
          const imagePath = await uploadImage(file, "gallery");
          const { error } = await supabase.from("gallery_images").insert({
            image_path: imagePath,
            alt_text: file.name.replace(/\.[^.]+$/, ""),
            sort_order: gallery.length + index + 1,
          });
          if (error) throw error;
        }),
      );
      notify("Fotos adicionadas.");
    } catch (error) {
      notify(`Erro no upload: ${error.message}`, true);
    } finally {
      event.target.value = "";
    }
  };
  const updateGallery = async (image, values) => {
    const { error } = await supabase
      .from("gallery_images")
      .update(values)
      .eq("id", image.id);
    notify(
      error ? `Erro: ${error.message}` : "Foto atualizada.",
      Boolean(error),
    );
  };
  const removeGallery = async (image) => {
    const { error } = await supabase
      .from("gallery_images")
      .delete()
      .eq("id", image.id);
    if (error) return notify(`Erro ao excluir: ${error.message}`, true);
    await removeImage(image.image_path);
    notify("Foto excluída.");
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === "product")
        await removeProduct(deleteTarget.item);
      else await removeGallery(deleteTarget.item);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };
  if (!isSupabaseConfigured)
    return (
      <main className="grid min-h-screen place-items-center p-5 text-center">
        <div>
          <h1 className="text-2xl font-black">Supabase não configurado</h1>
          <p className="mt-2 text-gray-500">
            Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no arquivo
            `.env`.
          </p>
        </div>
      </main>
    );
  if (loading)
    return (
      <main className="grid min-h-screen place-items-center">
        Carregando painel...
      </main>
    );
  if (!session) return <Login onLogin={() => {}} />;
  if (isAdmin === null)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50">
        Verificando permissões...
      </main>
    );
  if (isAdmin === false && staffRole)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-5 text-center">Verificando seu perfil...</main>
    );
  if (isAdmin === false)
    return <main className="grid min-h-screen place-items-center bg-slate-50 p-5 text-center"><section className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl"><p className="text-xs font-black uppercase tracking-widest text-rose-600">Acesso indisponível</p><h1 className="mt-3 text-2xl font-black text-slate-900">Peça ao ADM para liberar seu perfil</h1><p className="mt-3 text-sm leading-6 text-slate-500">Esta conta não tem um perfil ativo para acessar o painel.</p><button onClick={() => supabase.auth.signOut()} className="mt-6 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Sair</button></section></main>;
  return (
    <>
      <AdminDashboard
        products={products}
        gallery={gallery}
        reservations={reservations}
        pendingReviewCount={pendingReviewCount}
        dashboardData={dashboardData}
        dashboardLoading={dashboardLoading}
        dashboardError={dashboardError}
        tab={tab}
        setEditing={setEditing}
        productForm={
          editing && (
            <ProductForm
              product={editing.id ? editing : null}
              onSaved={notify}
              onCancel={() => setEditing(null)}
            />
          )
        }
        onSignOut={() => supabase.auth.signOut()}
        onToggleProduct={toggleProduct}
        onBulkToggleProducts={bulkToggleProducts}
        onRemoveProduct={(product) =>
          setDeleteTarget({ type: "product", item: product })
        }
        onUploadGallery={uploadGallery}
        onUpdateGallery={updateGallery}
        onRemoveGallery={(image) =>
          setDeleteTarget({ type: "gallery", item: image })
        }
      />
      <DeleteConfirmation
        target={deleteTarget}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <Notice message={notice} />
    </>
  );
}
