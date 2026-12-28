import { env, local, sql, Tx } from "./db";
import { check } from "./rules";
export const key = env.RAZORPAY_KEY_ID || "";
export const ready =
  !local &&
  !!(env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET) &&
  (key.startsWith("rzp_test_") ||
    (key.startsWith("rzp_live_") && env.LIVE_VERIFIED === "yes"));
export async function gateway(path: string, body?: object) {
  check(ready, "Payments are not configured");
  const res = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(key + ":" + env.RAZORPAY_KEY_SECRET).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(9000),
  });
  check(res.ok, "Gateway unavailable");
  return res.json();
}
export async function capture(
  t: Tx,
  gatewayId: string,
  receipt: string,
  amount: number,
  currency: string,
) {
  const [order] =
    await t`select o.* from orders o join payments p on p.sale=o.id where p.gateway=${gatewayId} for update of o`;
  const [p] =
    await t`select * from payments where gateway=${gatewayId} for update`;
  check(p && p.amount === amount && currency === "INR" && receipt);
  if (p.receipt === receipt) return;
  check(!p.receipt);
  if (order.production === "Cancelled") {
    await t`update payments set receipt=${receipt},status='Captured' where id=${p.id}`;
    await t`update orders set paid=paid+${amount},payment='Refund pending',refund_state='Requested',refund_reason='Late capture' where id=${p.sale}`;
    await t`insert into audit(event,target) values('late capture',${p.sale})`;
    return;
  }
  const [o] =
    await t`update orders set paid=paid+${amount},payment=case when paid+${amount}=total then 'Paid' else 'Deposit' end where id=${p.sale} and production!='Cancelled' and ${amount}=case when paid=0 then due else total-paid end returning *`;
  check(o);
  await t`update payments set receipt=${receipt},status='Captured' where gateway=${gatewayId}`;
  if (o.paid === o.total) await t`insert into invoices(sale) values(${p.sale})`;
  await t`insert into audit(event,target) values('capture',${p.sale})`;
}
export async function reconcile(receipt: string, gid: string) {
  check(/^pay_\w+$/.test(receipt));
  const p = await gateway("payments/" + receipt);
  check(p.id === receipt && p.order_id === gid && p.status === "captured");
  await sql.begin((t) => capture(t, gid, receipt, p.amount, p.currency));
}

// Call with the order row locked. Only release after checking for in-flight charges.
export async function release(t: Tx, id: string, expired = false) {
  const [o] = await t`select * from orders where id=${id} for update`;
  check(o?.production === "Pending" && (!expired || !o.paid));
  for (const p of await t`select * from payments where sale=${id} and status='Created' for update`) {
    check(ready);
    const remote = await gateway("orders/" + p.gateway);
    const attempts = await gateway("orders/" + p.gateway + "/payments");
    check(
      remote.id === p.gateway &&
        remote.currency === "INR" &&
        remote.amount === p.amount &&
        remote.amount_paid === 0 &&
        ["created", "attempted"].includes(remote.status) &&
        Array.isArray(attempts.items) &&
        attempts.items.every((v: { status: string }) => v.status === "failed"),
      "Payment reconciliation required",
    );
    await t`update payments set status='Expired' where id=${p.id}`;
  }
  await t`update orders set production='Cancelled',payment=case when paid>0 then 'Refund pending' else 'Voided' end,refund_state=case when paid>0 then 'Requested' end,refund_reason=${expired ? "Reservation expired" : "Cancelled"} where id=${id}`;
  for (const l of await t`select * from order_items where sale=${id} order by variant`) {
    await t`update variants set stock=stock+${l.qty} where id=${l.variant}`;
    await t`insert into movements(variant,delta,sale) values(${l.variant},${l.qty},${id})`;
  }
  await t`insert into audit(event,target) values(${expired ? "expired" : "released"},${id})`;
}
type Refund = {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
};
export async function recordRefund(t: Tx, r: Refund) {
  const [info] =
    await t`select sale from payments where receipt=${r.payment_id}`;
  check(info);
  await t`select id from orders where id=${info.sale} for update`;
  const [p] =
    await t`select * from payments where receipt=${r.payment_id} for update`;
  check(
    p.amount === r.amount &&
      r.currency === "INR" &&
      r.id &&
      ["processed", "pending", "failed"].includes(r.status),
  );
  if (
    p.status === "Refunded" ||
    (p.refund_id === r.id && p.refund_status === r.status)
  )
    return;
  if (
    p.refund_id === r.id &&
    p.refund_status === "failed" &&
    r.status === "pending"
  )
    return;
  check(!p.refund_id || p.refund_id === r.id || p.refund_status === "failed");
  await t`update payments set refund_id=${r.id},refund_status=${r.status} where id=${p.id}`;
  await t`update orders set payment='Refund pending',refund_state=coalesce(refund_state,'Review') where id=${p.sale}`;
  if (r.status === "processed") {
    await t`insert into refunds(payment,amount,reference) values(${p.id},${p.amount},${r.id}) on conflict(payment) do nothing`;
    await t`update payments set status='Refunded' where id=${p.id}`;
    await t`update orders set payment='Refunded',refund_state='Refunded' where id=${p.sale} and not exists(select from payments where sale=${p.sale} and status='Captured')`;
  } else if (r.status === "failed")
    await t`update orders set refund_state='Failed' where id=${p.sale}`;
  await t`insert into audit(event,target) values(${"refund " + r.status},${p.sale})`;
}
export async function processRefund(id: string) {
  const [p] =
    await sql`select p.* from payments p join orders o on o.id=p.sale where p.id=${id} and p.status='Captured' and o.refund_state='Approved'`;
  if (!p) return;
  if (local)
    return sql.begin((t) =>
      recordRefund(t, {
        id: "local-" + id,
        payment_id: p.receipt,
        amount: p.amount,
        currency: "INR",
        status: "processed",
      }),
    );
  const prior = await gateway("payments/" + p.receipt + "/refunds");
  check(Array.isArray(prior.items));
  const existing = prior.items.find((r: Refund) => r.status !== "failed");
  if (existing) return sql.begin((t) => recordRefund(t, existing));
  // Persist intent before remote I/O. Unknown responses must never cause a blind resubmit.
  const claimed =
    await sql`update payments set refund_status='Submitting',refund_id=null where id=${id} and status='Captured' and (refund_status is null or refund_status='failed') returning id`;
  if (!claimed.length) return;
  const r = await gateway("payments/" + p.receipt + "/refund", {
    amount: p.amount,
    receipt: id,
  });
  check(r.payment_id === p.receipt);
  await sql.begin((t) => recordRefund(t, r));
}
export async function syncPayments() {
  for (const p of await sql`select * from payments where status='Created' or (status='Expired' and sale in(select id from orders where closed>now()-interval '2 days'))`) {
    try {
      const attempts = await gateway("orders/" + p.gateway + "/payments");
      for (const a of attempts.items)
        if (a.status === "captured") await reconcile(a.id, p.gateway);
    } catch {
      console.error("Gateway reconciliation pending");
    }
  }
  for (const o of await sql`select id from orders where expires<now() and paid=0 and production='Pending'`) {
    try {
      await sql.begin((t) => release(t, o.id, true));
    } catch {
      console.error("Reservation held for review");
    }
  }
  for (const p of await sql`select p.id from payments p join orders o on o.id=p.sale where p.status='Captured' and o.refund_state='Approved'`) {
    try {
      await processRefund(p.id);
    } catch {
      console.error("Refund reconciliation pending");
    }
  }
}
