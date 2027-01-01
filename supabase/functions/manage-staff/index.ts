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
      .select("user_id, display_name, role, is_active, created_at, updated_at")
      .order("display_name", { ascending: true });
    if (error) return json(500, { error: "Não foi possível carregar os usuários." });

    const authUsers = [];
    for (let page = 1; page <= 10; page += 1) {
      const { data, error: listError } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (listError) return json(500, { error: "Não foi possível carregar os e-mails dos usuários." });
      authUsers.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const emailById = new Map(authUsers.map((authUser) => [authUser.id, authUser.email ?? ""]));
    return json(200, { users: (profiles ?? []).map((profile) => ({ ...profile, email: emailById.get(profile.user_id) ?? "" })) });
  }

  if (action === "create") {
    const displayName = String(input.displayName ?? "").trim();
    const email = String(input.email ?? "").trim().toLowerCase();
    const password = String(input.password ?? "");
    const role = String(input.role ?? "");
    if (!displayName || displayName.length > 100) return json(400, { error: "Informe o nome (até 100 caracteres)." });
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) return json(400, { error: "Informe um e-mail válido." });
    if (password.length < 12) return json(400, { error: "A senha temporária precisa ter pelo menos 12 caracteres." });
    if (!roles.has(role)) return json(400, { error: "Selecione um perfil válido." });

    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (createError || !created.user) return json(400, { error: createError?.message ?? "Não foi possível criar o login." });

    const { error: profileError } = await serviceClient.from("admin_users").insert({
      user_id: created.user.id,
      display_name: displayName,
      role,
      is_active: true,
    });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(created.user.id);
      return json(500, { error: "Não foi possível salvar o perfil. O login temporário foi cancelado." });
    }
    return json(201, { user: { user_id: created.user.id, display_name: displayName, email, role, is_active: true } });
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

  return json(400, { error: "Ação não reconhecida." });
});
