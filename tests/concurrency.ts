import assert from "node:assert/strict";
import { sql, local } from "../lib/db";
import { randomUUID } from "node:crypto";
import { request } from "playwright";
import { release } from "../lib/payment";
async function test() {
  assert.ok(local);
  const baseURL = "http://127.0.0.1:" + process.env.TEST_PORT,
    variant = randomUUID();
  await sql`insert into variants(id,product,label,price,stock) values(${variant},'mug',${variant},100,1)`;
  const buyers = await Promise.all(
    [0, 1].map(async () => {
      const client = await request.newContext({
        baseURL,
        extraHTTPHeaders: { origin: baseURL, referer: baseURL + "/checkout" },
      });
      const submit = async (action: string, form: Record<string, string>) =>
        (
          await client.post("/action", {
            form: { ...form, action },
            maxRedirects: 0,
          })
        ).headers().location;
      const email = randomUUID() + "@example.test";
      await submit("register", { email, password: process.env.TEST_PASSWORD! });
      await submit("address", { address: "Test", pin: "110001" });
      await submit("add", { variant, qty: "1", text: "stock race" });
      const [a] =
        await sql`select a.id from addresses a join customers c on c.id=a.owner where email=${email}`;
      return { submit, address: a.id, id: randomUUID(), client };
    }),
  );
  const result = await Promise.all(
    buyers.map((b) =>
      b.submit("checkout", { address: b.address, total: "5000", id: b.id }),
    ),
  );
  assert.equal(result.filter((r) => r.includes("error=")).length, 1);
  assert.equal(result.filter((r) => r.includes("/orders?")).length, 1);
  const [row] =
    await sql`select sale from order_items where variant=${variant}`;
  const stock = async () =>
    (await sql`select stock from variants where id=${variant}`)[0].stock;
  assert.equal(await stock(), 0);
  await Promise.allSettled(
    [0, 1].map(() => sql.begin((t) => release(t, row.sale))),
  );
  assert.equal(await stock(), 1);
  await sql`update variants set stock=0 where id=${variant}`;
  for (const b of buyers) await b.client.dispose();
  console.log(
    "Two simultaneous checkouts for the last item produced one order and one rejection. Concurrent cancellations restored one unit.",
  );
  await sql.end();
}
test();
