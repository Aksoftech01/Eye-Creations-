import { gateway, reconcile, recordRefund } from "./payment";
import { hash, sql } from "./db";
import { check, signature } from "./rules";
export async function receive(
  req: Request,
  secret: string,
  api = { lookup: gateway, capture: reconcile },
) {
  if (!secret || Number(req.headers.get("content-length") || Infinity) > 524288)
    return new Response(null, { status: 403 });
  const raw = await req.text();
  if (!signature(raw, secret, req.headers.get("x-razorpay-signature") || ""))
    return new Response(null, { status: 403 });
  try {
    const id = hash(raw);
    if ((await sql`select id from events where id=${id}`).length)
      return new Response("ok");
    const { event, payload } = JSON.parse(raw);
    if (event === "payment.captured" || event === "order.paid") {
      const p = payload.payment.entity;
      await api.capture(p.id, p.order_id);
    } else if (event === "payment.failed") {
      await sql`update payments set failure=true where gateway=${payload.payment.entity.order_id} and status='Created'`;
    } else if (
      ["refund.created", "refund.processed", "refund.failed"].includes(event)
    ) {
      const ref = payload.refund.entity.id;
      check(/^rfnd_\w+$/.test(ref));
      const refund = await api.lookup("refunds/" + ref);
      check(refund.id === ref);
      await sql.begin((t) => recordRefund(t, refund));
    }
    await sql`insert into events(id) values(${id}) on conflict do nothing`;
    return new Response("ok");
  } catch {
    return new Response(null, { status: 409 });
  }
}
