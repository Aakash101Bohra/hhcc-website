import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const origins = (Deno.env.get("ALLOWED_ORIGINS") || "http://127.0.0.1:5500,http://localhost:5500")
  .split(",").map(value => value.trim()).filter(Boolean);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Access-Control-Allow-Origin": origins.includes(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };
  const respond = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers });
  if (origin && !origins.includes(origin)) return respond(403, { error: "This website is not allowed." });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return respond(405, { error: "POST required." });
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    console.error("Missing server-side Supabase configuration.");
    return respond(503, { error: "Account administration is not configured." });
  }
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond(401, { error: "Sign in first." });
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  try {
    const identity = await caller.auth.getUser(authorization.slice(7));
    if (identity.error || !identity.data.user) return respond(401, { error: "Your session has expired. Sign in again." });
    const role = await caller.rpc("hopalong_is_admin");
    if (role.error) {
      console.error("Could not verify admin role:", role.error.code);
      return respond(503, { error: "Administrator access could not be verified." });
    }
    if (role.data !== true) return respond(403, { error: "Administrator access required." });
    let input: Record<string, unknown>;
    try { input = await request.json(); }
    catch { return respond(400, { error: "Invalid request body." }); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return respond(400, { error: "Invalid request body." });
    const { action, userId, name, email } = input;
    if (!["invite", "rename", "suspend", "resume", "delete"].includes(String(action))) return respond(400, { error: "Unknown account action." });
    if (["invite", "rename"].includes(String(action)) && (typeof name !== "string" || !name.trim() || name.trim().length > 80)) {
      return respond(400, { error: "Enter a name between 1 and 80 characters." });
    }
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    let target: string;
    if (action === "invite") {
      if (typeof email !== "string" || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return respond(400, { error: "Enter a valid email address." });
      const result = await admin.auth.admin.inviteUserByEmail(email.trim(), { data: { name: String(name).trim() } });
      if (result.error) {
        console.error("Account invitation failed:", result.error.code);
        return respond(400, { error: "Invitation could not be sent. Check the email address, existing accounts, and email delivery settings." });
      }
      target = result.data.user.id;
    } else {
      if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return respond(400, { error: "Choose a valid account." });
      const protectedAccount = await admin.from("hopalong_admins").select("user_id").eq("user_id", userId).maybeSingle();
      if (protectedAccount.error) {
        console.error("Could not check protected account:", protectedAccount.error.code);
        return respond(503, { error: "Account protection could not be verified." });
      }
      if (action !== "rename" && (userId === identity.data.user.id || protectedAccount.data)) {
        return respond(403, { error: "Administrator accounts cannot be suspended or deleted here. Change admin assignments in the Supabase SQL Editor first." });
      }
      let result;
      if (action === "delete") result = await admin.auth.admin.deleteUser(userId);
      else if (action === "rename") result = await admin.auth.admin.updateUserById(userId, { user_metadata: { name: String(name).trim() } });
      else result = await admin.auth.admin.updateUserById(userId, { ban_duration: action === "suspend" ? "876000h" : "none" });
      if (result.error) {
        console.error("Account action failed:", result.error.code);
        return respond(400, { error: "Account action failed. Refresh the user list and try again." });
      }
      target = userId;
    }
    const audit = await admin.from("hopalong_admin_audit").insert({ actor_id: identity.data.user.id, action: `user.${action}`, target });
    if (audit.error) {
      console.error("Account action succeeded but audit failed:", audit.error.code);
      return respond(200, { userId: target, warning: "The account action succeeded, but its audit record could not be saved. Do not repeat the action; contact the project owner." });
    }
    return respond(200, { userId: target });
  } catch (error) {
    console.error("Account administration request failed:", error instanceof Error ? error.message : "Unknown server error");
    return respond(500, { error: "Account administration failed. Refresh the user list before retrying." });
  }
});
