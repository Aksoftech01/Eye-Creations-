import { sql, local } from "../lib/db";
import { capture } from "../lib/payment";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
async function main() {
  assert.ok(local);
  const id = randomUUID();
  const [{ count }] =
    await sql`select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity`;
  assert.equal(+count, 0);
  await sql`insert into orders(id,total,due) values(${id},200,200)`;
  await sql`insert into payments(id,sale,amount,gateway) values(${id},${id},200,${id})`;
  await assert.rejects(sql.begin((t) => capture(t, id, id, 201, "INR")));
  await assert.rejects(sql.begin((t) => capture(t, id, id, 200, "USD")));
  await Promise.all(
    [1, 2, 3].map(() => sql.begin((t) => capture(t, id, id, 200, "INR"))),
  );
  const [order] = await sql`select paid from orders where id=${id}`;
  assert.equal(order.paid, 200);
  assert.equal((await sql`select * from invoices where sale=${id}`).length, 1);
  await sql`delete from invoices where sale=${id}`;
  await sql`delete from payments where sale=${id}`;
  await sql`delete from outbox where sale=${id}`;
  await sql`delete from orders where id=${id}`;
  await sql`delete from audit where target=${id}`;
  console.log(
    "RLS enabled, currency and amount mismatches rejected, concurrent replay produced one capture and invoice",
  );
  await sql.end();
}
main();
