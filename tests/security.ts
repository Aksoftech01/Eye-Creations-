import { sql, local } from "../lib/db";
import { syncPayments, recordRefund, capture, release } from "../lib/payment";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
async function test() {
  assert.ok(local);
  const [r] =
    await sql`select current_user as name,rolsuper,rolbypassrls from pg_roles where rolname=current_user`;
  assert.equal(r.name, "eye_runtime");
  assert.ok(!r.rolsuper && !r.rolbypassrls);
  await assert.rejects(sql`delete from audit where false`);
  await assert.rejects(sql`create table public.must_fail(id int)`);
  const [permissions] =
    await sql`select count(*) n from pg_tables where schemaname='public' and (not rowsecurity or has_table_privilege('anon','public.'||tablename,'select') or has_table_privilege('authenticated','public.'||tablename,'update'))`;
  assert.equal(+permissions.n, 0);
  console.log("Non-owner RLS, DDL, audit protection and API grants passed");
  const id = randomUUID();
  await sql`insert into orders(id,total,due,expires) values(${id},100,100,now()-interval '1 minute')`;
  await sql`insert into payments(id,sale,amount,gateway) values(${id},${id},100,${id})`;
  await assert.rejects(sql.begin((t) => release(t, id, true)));
  await sql`update payments set status='Expired' where sale=${id}`;
  await sql.begin((t) => release(t, id, true));
  await Promise.all(
    [1, 2].map(() => sql.begin((t) => capture(t, id, id, 100, "INR"))),
  );
  const [o] = await sql`select * from orders where id=${id}`;
  assert.equal(o.paid, 100);
  assert.equal(o.production, "Cancelled");
  assert.equal(o.refund_state, "Requested");
  await sql`update orders set refund_state='Approved' where id=${id}`;
  await Promise.all([syncPayments(), syncPayments()]);
  assert.equal(
    (await sql`select * from refunds where payment=${id}`).length,
    1,
  );
  const [after] = await sql`select * from orders where id=${id}`;
  assert.equal(after.payment, "Refunded");
  await assert.rejects(
    sql.begin((t) =>
      recordRefund(t, {
        amount: 200,
        currency: "INR",
        payment_id: id,
        id,
        status: "processed",
      }),
    ),
  );
  console.log(
    "Unreconciled hold, expiry, late capture, repeated refund processing and amount verification passed",
  );
  await sql.end();
}
test();
