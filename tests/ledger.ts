import { sql, local } from "../lib/db";
import assert from "node:assert/strict";
async function verify() {
  assert.ok(local);
  const [o] =
    await sql`select o.*,j.waste,j.units from orders o join jobs j on j.sale=o.id where shipment='Delivered' order by created desc limit 1`;
  assert.equal(o.production, "QC passed");
  assert.equal(o.proof, "Approved");
  assert.equal(o.payment, "Refunded");
  assert.equal(o.waste, 500);
  assert.equal(o.units, 1);
  const [refund] =
    await sql`select count(*) n,sum(r.amount) amount from refunds r join payments p on p.id=r.payment where p.sale=${o.id}`;
  assert.equal(+refund.n, 1);
  assert.equal(+refund.amount, o.total);
  const [bulk] =
    await sql`select * from orders where quote is not null order by created desc limit 1`;
  assert.equal(bulk.paid, bulk.total);
  assert.equal(
    (
      await sql`select * from payments where sale=${bulk.id} and status='Captured'`
    ).length,
    2,
  );
  assert.equal(
    (await sql`select * from order_items where sale=${bulk.id}`).length,
    2,
  );
  console.log(
    "Verified delivered order, QC, recorded wastage, full refund exactly once and two-line bulk order paid across two charges",
  );
  await sql.end();
}
verify();
