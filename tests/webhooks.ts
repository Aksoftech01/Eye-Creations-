import { randomUUID, createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { sql, local } from "../lib/db";
import { capture } from "../lib/payment";
import { receive } from "../lib/events";
async function run() {
  assert.ok(local);
  const id = randomUUID(),
    secret = randomUUID(),
    ref = "rfnd_" + id.replaceAll("-", "");
  await sql`insert into orders(id,total,due) values(${id},500,500)`;
  await sql`insert into payments(id,sale,amount,gateway) values(${id},${id},500,${id})`;
  const api = {
    lookup: async (path: string) => {
      assert.equal(path, "refunds/" + ref);
      return {
        id: ref,
        amount: 500,
        currency: "INR",
        status: "processed",
        payment_id: id,
      };
    },
    capture: async (receipt: string, gid: string) => {
      await sql.begin((t) => capture(t, gid, receipt, 500, "INR"));
    },
  };
  async function send(event: string, alter = false) {
    const signed = JSON.stringify({
      event,
      payload: {
        payment: { entity: { id, order_id: id } },
        refund: { entity: { id: ref } },
      },
    });
    const body = signed + (alter ? " " : "");
    const req = new Request("https://example.test/webhook", {
      method: "POST",
      body,
      headers: {
        "content-length": String(body.length),
        "x-razorpay-signature": createHmac("sha256", secret)
          .update(signed)
          .digest("hex"),
      },
    });
    return (await receive(req, secret, api)).status;
  }
  assert.equal(await send("payment.captured", true), 403);
  assert.equal(await send("payment.failed"), 200);
  assert.equal(
    (await sql`select failure from payments where sale=${id}`)[0].failure,
    true,
  );
  for (const kind of ["payment.captured", "refund.processed"]) {
    assert.deepEqual(await Promise.all([send(kind), send(kind)]), [200, 200]);
    assert.equal(await send(kind), 200);
  }
  assert.equal((await sql`select * from invoices where sale=${id}`).length, 1);
  assert.equal(
    (await sql`select * from refunds where payment=${id}`).length,
    1,
  );
  console.log(
    "Signed HTTP fixtures with injected gateway adapter passed tampering, failure, retry and concurrent payment/refund replay checks",
  );
  await sql.end();
}
run();
