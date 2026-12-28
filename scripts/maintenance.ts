import { notification } from "../lib/notifications";
import { removeObject } from "../lib/files";
import { syncPayments } from "../lib/payment";
import { sql, supa, local, env } from "../lib/db";
import { rm } from "node:fs/promises";
import { check } from "../lib/rules";
async function maintain() {
  await syncPayments();
  await sql`delete from rate_limits where until_at<now()`;
  await sql`delete from sessions where expires<now()`;
  await sql`delete from cart where file in (select id from artwork where created<now()-interval '30 days')`;
  const files =
    await sql`select * from artwork a where a.created<now()-interval '1 day' and not exists(select from cart where file=a.id) and not exists(select from orders o where (o.closed is null or o.closed>now()-interval '90 days') and (exists(select from proofs where sale=o.id and file=a.id) or exists(select from order_items where sale=o.id and file=a.id)))`;
  for (const f of files) {
    if (f.original) await removeObject("originals", f.original);
    if (local) await rm(".private/" + f.path, { force: true });
    else
      check(!(await supa(true).storage.from("artwork").remove([f.path])).error);
    await sql.begin(async (t) => {
      await t`update proofs set file=null where file=${f.id}`;
      await t`update order_items set file=null where file=${f.id}`;
      await t`delete from artwork where id=${f.id}`;
    });
  }
  const direct = env.RESEND_API_KEY && env.EMAIL_FROM && env.SITE_URL;
  if (
    !local &&
    (direct ||
      (env.NOTIFICATION_URL?.startsWith("https://") && env.NOTIFICATION_SECRET))
  ) {
    const [settings] = await sql`select brand from settings`;
    const pending =
      await sql`select b.id,b.sale,b.event,c.email from outbox b join orders o on o.id=b.sale join customers c on c.id=o.owner where b.sent is null and b.created>now()-interval '1 day' order by b.id limit 100`;
    for (const event of pending) {
      const response = await fetch(
        direct ? "https://api.resend.com/emails" : env.NOTIFICATION_URL!,
        {
          method: "POST",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              "Bearer " +
              (direct ? env.RESEND_API_KEY : env.NOTIFICATION_SECRET),
            "Idempotency-Key": event.id,
          },
          body: JSON.stringify(
            direct
              ? {
                  from: env.EMAIL_FROM,
                  to: [event.email],
                  ...notification(
                    settings.brand,
                    event.sale,
                    event.event,
                    env.SITE_URL!,
                  ),
                }
              : event,
          ),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (response.ok)
        await sql`update outbox set sent=now() where id=${event.id}`;
    }
  }
}
maintain()
  .catch(() => {
    console.error("Maintenance failed");
    process.exitCode = 1;
  })
  .finally(() => sql.end());
