import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { serveAi } from "./handler.js";

const env = Object.fromEntries(
  ["GROQ_API_KEY", "GROQ_MODELS", "DAILY_LIMIT", "ALLOWED_ORIGINS"]
    .map((k) => [k, Deno.env.get(k) ?? ""]),
);
// Only the published site may call this. Set ALLOWED_ORIGINS to use another address.
env.ALLOWED_ORIGINS ||= "https://aj-mushi.github.io";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const must = <T>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data; };

Deno.serve((req) => serveAi(req, {
  env, fetch,
  log: (...x: unknown[]) => console.error(...x),
  user: async (token: string) => token ? (await admin.auth.getUser(token)).data.user?.id ?? null : null,
  takeTurn: async (user: string, limit: number) => must(await admin.rpc("take_ai_turn", { p_user: user, p_limit: limit })),
  giveBack: async (user: string) => { must(await admin.rpc("give_back_ai_turn", { p_user: user })); },
  // Read again after 120 days, because accounts change.
  known: async (rows: { p: string; h: string }[]) => {
    const since = new Date(Date.now() - 120 * 864e5).toISOString();
    const { data } = await admin.from("known_accounts").select("platform,handle,topics,name,about").in("handle", rows.map((r) => r.h.toLowerCase())).gt("read_at", since);
    return new Map((data ?? []).map((k) => [k.platform + ":" + k.handle, k]));
  },
  report: async (user: string, p: string, h: string) => must(await admin.rpc("report_missing", { p_user: user, p_platform: p, p_handle: h })),
  missing: async (p: string, handles: string[]) => (must(await admin.rpc("missing_accounts", { p_platform: p, p_handles: handles })) ?? []) as string[],
  remember: async (list: object[]) => { must(await admin.from("known_accounts").upsert(list.map((x) => ({ ...x, read_at: new Date().toISOString() })))); },
}));
