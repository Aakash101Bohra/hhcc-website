type Handler = (request: Request) => Promise<Response>;
let captured: Handler | undefined;
const originalServe = Deno.serve;
Object.defineProperty(Deno, "serve", { value: (handler: Handler) => { captured = handler; }, configurable: true });
Deno.env.set("SUPABASE_URL", "https://hhcc-test.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "public-test-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "server-test-key");
Deno.env.set("ALLOWED_ORIGINS", "http://127.0.0.1:5500");
await import("./index.ts");
Object.defineProperty(Deno, "serve", { value: originalServe, configurable: true });
if (!captured) throw new Error("The function did not register a request handler.");
const handler = captured;

Deno.test("account administration enforces server identity, role, and protected accounts", async test => {
  const originalFetch = globalThis.fetch;
  const actor = "00000000-0000-4000-8000-000000000001";
  const target = "00000000-0000-4000-8000-000000000002";
  let allowed = true;
  let protectedAccount = false;
  let auditFails = false;
  let privilegedWrites = 0;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if (url.pathname === "/auth/v1/user") {
      if (headers.get("Authorization") !== "Bearer valid-session") return json({ message: "Invalid token" }, 401);
      return json({ id: actor, email: "admin@example.test", user_metadata: { role: "admin" } });
    }
    if (url.pathname === "/rest/v1/rpc/hopalong_is_admin") return json(allowed);
    if (url.pathname === "/rest/v1/hopalong_admins") return json(protectedAccount ? [{ user_id: target }] : []);
    if (url.pathname === `/auth/v1/admin/users/${target}`) {
      privilegedWrites++;
      return json({ id: target, email: "customer@example.test" });
    }
    if (url.pathname === "/rest/v1/hopalong_admin_audit") return auditFails ? json({ code: "TEST", message: "Audit unavailable" }, 503) : new Response(null, { status: 201 });
    throw new Error(`Unexpected outbound request: ${url.pathname}`);
  };
  const request = (body: unknown, token = "valid-session", origin = "http://127.0.0.1:5500") => handler(new Request("https://function.example.test", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  }));
  const expectStatus = async (response: Response, status: number) => {
    const body = await response.text();
    if (response.status !== status) throw new Error(`Expected ${status}, received ${response.status}: ${body}`);
    return JSON.parse(body);
  };
  try {
    await test.step("missing or invalid sessions cannot invoke account actions", async () => {
      await expectStatus(await request({ action: "delete", userId: target }, ""), 401);
      await expectStatus(await request({ action: "delete", userId: target }, "invalid-session"), 401);
      if (privilegedWrites) throw new Error("An unauthenticated request reached account mutation.");
    });
    await test.step("user metadata cannot replace the database admin assignment", async () => {
      allowed = false;
      await expectStatus(await request({ action: "delete", userId: target }), 403);
      if (privilegedWrites) throw new Error("A customer reached account mutation.");
      allowed = true;
    });
    await test.step("unexpected origins and malformed actions are rejected", async () => {
      await expectStatus(await request({ action: "delete", userId: target }, "valid-session", "https://other.example.test"), 403);
      await expectStatus(await request({ action: "promote", userId: target }), 400);
      await expectStatus(await request({ action: "rename", userId: target, name: " " }), 400);
      if (privilegedWrites) throw new Error("An invalid request reached account mutation.");
    });
    await test.step("administrators cannot suspend or delete protected admin accounts", async () => {
      protectedAccount = true;
      await expectStatus(await request({ action: "suspend", userId: target }), 403);
      await expectStatus(await request({ action: "delete", userId: actor }), 403);
      if (privilegedWrites) throw new Error("A protected admin account was mutated.");
      protectedAccount = false;
    });
    await test.step("a verified admin can rename a customer account", async () => {
      const body = await expectStatus(await request({ action: "rename", userId: target, name: "Updated Customer" }), 200);
      if (body.userId !== target || privilegedWrites !== 1) throw new Error("The verified account action was not recorded.");
    });
    await test.step("audit failure explicitly reports that the account action already succeeded", async () => {
      auditFails = true;
      const body = await expectStatus(await request({ action: "resume", userId: target }), 200);
      if (!body.warning?.includes("succeeded") || privilegedWrites !== 2) throw new Error("An audit failure was hidden or the mutation was repeated.");
    });
  } finally { globalThis.fetch = originalFetch; }
});
