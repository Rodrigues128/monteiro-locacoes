import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const roles = new Set(["admin", "attendant", "finance", "operations_manager", "driver_helper"]);
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Método não permitido." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) return json(500, { error: "A função de usuários não está configurada no servidor." });

  const authorization = request.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Entre no painel para continuar." });

  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const serviceClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) return json(401, { error: "Sua sessão expirou. Entre novamente." });

  const { data: actor, error: actorError } = await serviceClient.from("admin_users")
    .select("role, is_active").eq("user_id", user.id).maybeSingle();
  if (actorError || !actor?.is_active || actor.role !== "admin") return json(403, { error: "Somente o ADM pode gerenciar usuários." });

  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return json(400, { error: "Envie os dados do usuário em formato válido." });
  }

  const action = input.action;
  if (action === "list") {
    const { data: profiles, error } = await serviceClient.from("admin_users")
      .select("user_id, display_name, username, role, is_active, created_at, updated_at")
      .order("display_name", { ascending: true });
    if (error) return json(500, { error: "Não foi possível carregar os usuários." });
    return json(200, { users: profiles ?? [] });
  }

  if (action === "create") {
    const displayName = String(input.displayName ?? "").trim();
    const username = String(input.username ?? "").trim().toLowerCase();
    const password = String(input.password ?? "");
    const role = String(input.role ?? "");
    if (!displayName || displayName.length > 100) return json(400, { error: "Informe o nome (até 100 caracteres)." });
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) return json(400, { error: "Use um nome de usuário único com 3 a 32 caracteres: letras, números, ponto, hífen ou sublinhado." });
    if (password.length < 12) return json(400, { error: "A senha temporária precisa ter pelo menos 12 caracteres." });
    if (!roles.has(role)) return json(400, { error: "Selecione um perfil válido." });

    const { data: existing } = await serviceClient.from("admin_users").select("user_id").eq("username", username).maybeSingle();
    if (existing) return json(409, { error: "Este nome de usuário já está em uso." });
    // Supabase Auth still needs an internal email identifier. It is generated here and never shown to staff.
    const internalEmail = `${username}@staff.monteiro.invalid`;
    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, username },
    });
    if (createError || !created.user) return json(400, { error: createError?.message?.includes("already been registered") ? "Este nome de usuário já está em uso." : createError?.message ?? "Não foi possível criar o login." });

    const { error: profileError } = await serviceClient.from("admin_users").insert({
      user_id: created.user.id,
      display_name: displayName,
      username,
      role,
      is_active: true,
    });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(created.user.id);
      return json(500, { error: "Não foi possível salvar o perfil. O login temporário foi cancelado." });
    }
    return json(201, { user: { user_id: created.user.id, display_name: displayName, username, role, is_active: true } });
  }

  if (action === "update") {
    const userId = String(input.userId ?? "");
    const displayName = String(input.displayName ?? "").trim();
    const role = String(input.role ?? "");
    const isActive = input.isActive === true;
    if (!userId || !displayName || displayName.length > 100 || !roles.has(role)) return json(400, { error: "Revise nome e perfil do usuário." });
    if (userId === user.id && (!isActive || role !== "admin")) return json(400, { error: "Você não pode remover ou desativar seu próprio acesso ADM." });

    const { data: target, error: targetError } = await serviceClient.from("admin_users")
      .select("user_id, display_name, role, is_active").eq("user_id", userId).maybeSingle();
    if (targetError || !target) return json(404, { error: "Usuário não encontrado." });
    if (target.role === "admin" && target.is_active && (!isActive || role !== "admin")) {
      const { count, error: countError } = await serviceClient.from("admin_users")
        .select("user_id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true);
      if (countError) return json(500, { error: "Não foi possível validar os administradores ativos." });
      if ((count ?? 0) <= 1) return json(400, { error: "Mantenha pelo menos um ADM ativo." });
    }

    const { error: profileError } = await serviceClient.from("admin_users")
      .update({ display_name: displayName, role, is_active: isActive, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (profileError) return json(500, { error: "Não foi possível atualizar o perfil." });

    const { error: authUpdateError } = await serviceClient.auth.admin.updateUserById(userId, {
      ban_duration: isActive ? "none" : "876000h",
      user_metadata: { display_name: displayName },
    });
    if (authUpdateError) {
      await serviceClient.from("admin_users").update({ display_name: target.display_name, role: target.role, is_active: target.is_active }).eq("user_id", userId);
      return json(500, { error: "O perfil foi atualizado, mas não foi possível alterar o bloqueio da conta." });
    }
    return json(200, { user: { user_id: userId, display_name: displayName, role, is_active: isActive } });
  }

  if (action === "delete") {
    const userId = String(input.userId ?? "");
    if (!userId) return json(400, { error: "Usuário inválido." });
    if (userId === user.id) return json(400, { error: "Você não pode excluir o próprio acesso." });
    const { data: target, error: targetError } = await serviceClient.from("admin_users")
      .select("user_id, role, is_active").eq("user_id", userId).maybeSingle();
    if (targetError || !target) return json(404, { error: "Usuário não encontrado." });
    if (target.role === "admin" && target.is_active) {
      const { count, error: countError } = await serviceClient.from("admin_users")
        .select("user_id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true);
      if (countError) return json(500, { error: "Não foi possível validar os administradores ativos." });
      if ((count ?? 0) <= 1) return json(400, { error: "Mantenha pelo menos um ADM ativo." });
    }
    const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
    if (deleteError) return json(500, { error: "Não foi possível excluir o acesso." });
    return json(200, { deleted: true, userId });
  }

  return json(400, { error: "Ação não reconhecida." });
});
