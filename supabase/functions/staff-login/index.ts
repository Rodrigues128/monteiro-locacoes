import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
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
  if (!url || !anonKey || !serviceRoleKey) return json(500, { error: "O login por usuário não está configurado no servidor." });

  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return json(400, { error: "Informe usuário e senha." }); }
  const identifier = String(input.username ?? "").trim();
  const password = String(input.password ?? "");
  if (!identifier || !password) return json(400, { error: "Informe usuário e senha." });

  const serviceClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let email = identifier.toLowerCase();
  if (!identifier.includes("@")) {
    const username = identifier.toLowerCase();
    const { data: profile, error: profileError } = await serviceClient.from("admin_users")
      .select("user_id, is_active").eq("username", username).maybeSingle();
    if (profileError || !profile?.is_active) return json(401, { error: "Usuário ou senha inválidos." });
    const { data: authResult, error: authLookupError } = await serviceClient.auth.admin.getUserById(profile.user_id);
    if (authLookupError || !authResult.user?.email) return json(401, { error: "Usuário ou senha inválidos." });
    email = authResult.user.email;
  }

  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) return json(401, { error: "Usuário ou senha inválidos." });

  if (identifier.includes("@")) {
    const { data: profile } = await serviceClient.from("admin_users").select("is_active").eq("user_id", data.user.id).maybeSingle();
    if (!profile?.is_active) return json(401, { error: "Usuário ou senha inválidos." });
  }
  return json(200, {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in: data.session.expires_in,
    token_type: data.session.token_type,
  });
});
