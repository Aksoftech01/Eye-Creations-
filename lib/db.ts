import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID, scryptSync } from "node:crypto";
export const env = process.env;
export const local =
  env.LOCAL_TEST === "yes" &&
  !env.SUPABASE_URL &&
  !env.DATABASE_URL &&
  !!env.PG_SOCKET;
if (
  !local &&
  env.DATABASE_URL &&
  !/^eye_runtime(\.[a-z0-9]+)?$/.test(new URL(env.DATABASE_URL).username)
)
  throw Error("Configure the restricted eye_runtime database login");
export const sql = local
  ? postgres({
      path: env.PG_SOCKET + "/.s.PGSQL.5432",
      user: env.PG_APP === "yes" ? "eye_runtime" : "postgres",
      database: "postgres",
    })
  : postgres(env.DATABASE_URL || "postgres://localhost/unconfigured", {
      ssl: "verify-full",
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
export type Tx = postgres.TransactionSql;
export const supa = (service = false) =>
  createClient(
    env.SUPABASE_URL!,
    service ? env.SUPABASE_SERVICE_ROLE_KEY! : env.SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const password = (s: string, salt = randomUUID() as string) =>
  salt + ":" + scryptSync(s, salt, 64).toString("hex");
export async function user(token: string) {
  return (
    await sql`select id,email,role from customers join sessions on customer=id where token=${hash(token)} and expires>now()`
  )[0];
}
export async function allowed(bucket: string, max: number) {
  const [r] =
    await sql`insert into rate_limits values(${hash(bucket)},1,now()+interval '5 minutes') on conflict(bucket) do update set hits=case when rate_limits.until_at<now() then 1 else rate_limits.hits+1 end,until_at=case when rate_limits.until_at<now() then excluded.until_at else rate_limits.until_at end returning hits`;
  return r.hits <= max;
}
