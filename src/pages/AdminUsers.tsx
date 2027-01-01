import { FormEvent, useCallback, useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, LoaderCircle, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import { isAdminApiConfigured } from "@/lib/adminApi";
import { supabase } from "@/lib/supabase";
import { StaffRole, staffRoleLabels } from "@/lib/staffPermissions";

type StaffUser = { user_id: string; display_name: string; email: string; role: StaffRole; is_active: boolean; created_at?: string };
const roleOptions = Object.entries(staffRoleLabels) as [StaffRole, string][];

async function getInvokeErrorMessage(error: unknown) {
  const context = error && typeof error === "object" && "context" in error
    ? (error as { context?: unknown }).context
    : null;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: unknown; message?: unknown };
      if (typeof body.error === "string") return body.error;
      if (typeof body.message === "string") return body.message;
    } catch { /* Fall back to the SDK message when the response isn't JSON. */ }
  }
  return error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

function getInvokeStatus(error: unknown) {
  const context = error && typeof error === "object" && "context" in error
    ? (error as { context?: unknown }).context
    : null;
  return context instanceof Response ? context.status : null;
}

async function invokeManageStaff(body: Record<string, unknown>) {
  if (!supabase) throw new Error("Supabase não está configurado.");
  let result = await supabase.functions.invoke("manage-staff", { body });
  if (result.error && getInvokeStatus(result.error) === 401) {
    const { data, error: refreshError } = await supabase.auth.refreshSession();
    if (data.session && !refreshError) {
      result = await supabase.functions.invoke("manage-staff", { body });
    } else {
      await supabase.auth.signOut({ scope: "local" });
      window.location.replace("/admin");
      throw new Error("Sua sessão expirou. Entre novamente.");
    }
  }
  if (result.error) throw result.error;
  return result.data;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createdCredential, setCreatedCredential] = useState<{ email: string; password: string } | null>(null);
  const [showCreatedPassword, setShowCreatedPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ displayName: "", email: "", password: "", role: "attendant" as StaffRole });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (!supabase || isAdminApiConfigured) throw new Error("A gestão segura de usuários precisa ser habilitada no backend Supabase para este ambiente.");
      const data = await invokeManageStaff({ action: "list" });
      setUsers(data.users ?? []);
    } catch (error) {
      setNotice(await getInvokeErrorMessage(error));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || isAdminApiConfigured) return;
    setBusy(true); setNotice("");
    setCreatedCredential(null);
    try {
      await invokeManageStaff({ action: "create", ...form });
      setCreatedCredential({ email: form.email, password: form.password });
      setShowCreatedPassword(false);
      setForm({ displayName: "", email: "", password: "", role: "attendant" });
      setShowPassword(false);
      setNotice("Acesso criado. Entregue a senha temporária ao colaborador por um canal seguro.");
      await load();
    } catch (error) { setNotice(await getInvokeErrorMessage(error)); }
    finally { setBusy(false); }
  };

  const updateUser = async (user: StaffUser, changes: Partial<Pick<StaffUser, "role" | "is_active">>) => {
    if (!supabase || isAdminApiConfigured) return;
    setBusy(true); setNotice("");
    try {
      await invokeManageStaff({ action: "update", userId: user.user_id, displayName: user.display_name, role: changes.role ?? user.role, isActive: changes.is_active ?? user.is_active });
      await load();
    } catch (error) { setNotice(await getInvokeErrorMessage(error)); }
    finally { setBusy(false); }
  };

  return <AdminWorkspace>
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.18em] text-cyan-600">Acessos da equipe</p><h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900">Usuários e perfis</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">O ADM cria cada login e define o que a pessoa pode consultar ou alterar.</p></div><div className="inline-flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800"><ShieldCheck size={16}/> Controle por perfil</div></header>
      {notice && <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">{notice}</p>}
      {createdCredential && <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-black text-emerald-900">Senha temporária deste acesso</p><p className="mt-1 text-xs leading-5 text-emerald-800">Compartilhe com o colaborador por um canal seguro. Ela só ficará visível até você fechar ou atualizar esta página.</p><p className="mt-3 text-xs font-bold text-emerald-900">{createdCredential.email}</p></div><button type="button" onClick={() => { setCreatedCredential(null); setShowCreatedPassword(false); }} aria-label="Fechar senha temporária" className="grid h-8 w-8 place-items-center rounded-lg text-emerald-800 transition hover:bg-emerald-100"><X size={17}/></button></div><div className="mt-3 flex max-w-xl gap-2"><div className="relative min-w-0 flex-1"><input aria-label="Senha temporária criada" readOnly type={showCreatedPassword ? "text" : "password"} value={createdCredential.password} className="h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 pr-11 font-mono text-sm text-slate-800"/><button type="button" onClick={() => setShowCreatedPassword((visible) => !visible)} aria-label={showCreatedPassword ? "Ocultar senha criada" : "Mostrar senha criada"} aria-pressed={showCreatedPassword} className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-xl text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">{showCreatedPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><button type="button" onClick={() => void navigator.clipboard.writeText(createdCredential.password).then(() => setNotice("Senha temporária copiada."), () => setNotice("Não foi possível copiar a senha neste navegador."))} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 sm:px-4"><Copy size={15}/><span className="hidden sm:inline">Copiar</span></button></div></section>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><UserPlus size={19}/></span><div><h2 className="font-black text-slate-900">Criar acesso</h2><p className="text-xs text-slate-500">Senha temporária com no mínimo 12 caracteres.</p></div></div>
        {isAdminApiConfigured && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Este ambiente usa o backend administrativo. Publique nele o endpoint protegido de gestão de usuários para habilitar esta função.</p>}
        <form onSubmit={createUser} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><label className="text-xs font-bold text-slate-600 lg:col-span-1">Nome<input required disabled={isAdminApiConfigured} maxLength={100} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium outline-none focus:border-cyan-500 disabled:bg-slate-50" /></label><label className="text-xs font-bold text-slate-600 lg:col-span-1">E-mail<input required disabled={isAdminApiConfigured} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium outline-none focus:border-cyan-500 disabled:bg-slate-50" /></label><label className="text-xs font-bold text-slate-600 lg:col-span-1">Senha temporária<span className="relative mt-1.5 block"><input required disabled={isAdminApiConfigured} minLength={12} type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="h-11 w-full rounded-xl border border-slate-200 py-2 pl-3 pr-11 text-sm font-medium outline-none focus:border-cyan-500 disabled:bg-slate-50" /><button type="button" disabled={isAdminApiConfigured} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Ocultar senha temporária" : "Mostrar senha temporária"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-xl text-slate-400 transition hover:bg-slate-50 hover:text-slate-700 disabled:cursor-not-allowed"><span className="sr-only">{showPassword ? "Ocultar senha" : "Mostrar senha"}</span>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label><label className="text-xs font-bold text-slate-600 lg:col-span-1">Perfil<select disabled={isAdminApiConfigured} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500 disabled:bg-slate-50">{roleOptions.map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select></label><button disabled={busy || isAdminApiConfigured} className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin"/> : <UserPlus size={16}/>}Criar login</button></form>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><Users size={19} className="text-slate-500"/><div><h2 className="font-black text-slate-900">Equipe cadastrada</h2><p className="text-xs text-slate-500">Desative um acesso para bloquear a entrada no painel.</p></div></div>{loading ? <div className="grid min-h-36 place-items-center text-slate-400"><LoaderCircle className="animate-spin"/></div> : users.length === 0 ? <p className="p-6 text-sm text-slate-500">Nenhum usuário cadastrado.</p> : <div className="divide-y divide-slate-100">{users.map((user) => <article key={user.user_id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_13rem_auto] sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-black text-slate-900">{user.display_name || "Usuário"}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div><select disabled={busy || isAdminApiConfigured} aria-label={`Perfil de ${user.display_name}`} value={user.role} onChange={(e) => void updateUser(user, { role: e.target.value as StaffRole })} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 disabled:bg-slate-50">{roleOptions.map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select><button type="button" disabled={busy || isAdminApiConfigured} onClick={() => void updateUser(user, { is_active: !user.is_active })} className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-black transition disabled:opacity-50 ${user.is_active ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-rose-50 text-rose-700 hover:bg-rose-100"}`}>{user.is_active ? <><Check size={14}/>Ativo</> : <><X size={14}/>Inativo</>}</button></article>)}</div>}</section>
    </div>
  </AdminWorkspace>;
}
