import { request } from "playwright";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:" + (process.env.TEST_PORT || "3000");
const client = await request.newContext({
  baseURL,
  extraHTTPHeaders: { origin: baseURL, referer: baseURL + "/account" },
});
async function submit(action, fields = {}, denied = false) {
  const response = await client.post("/action", {
    form: { action, ...fields },
    maxRedirects: 0,
  });
  assert.equal(response.status(), 303);
  const path = response.headers().location;
  assert.equal(path.includes("error="), denied, path);
  return path;
}
await submit("register", {
  email: Date.now() + "@example.test",
  password: process.env.TEST_PASSWORD,
});
await submit("staff", { role: "manager", id: crypto.randomUUID() }, true);
await submit(
  "variant",
  {
    id: "mugStandard",
    stock: "999",
    price: "1",
    label: "Standard",
    product: "mug",
  },
  true,
);
await submit("address", { address: "Test", pin: "110001" });
await submit(
  "add",
  { variant: "mugStandard", qty: "999", text: "oversold" },
  true,
);
await submit("add", { variant: "mugStandard", qty: "1", text: "check" });
const checkout = await (await client.get("/checkout")).text();
const address = checkout.match(
  /<select[^>]+name="address"[^>]*><option value="([^"]+)"/,
)?.[1];
assert.ok(address);
const id = crypto.randomUUID();
await submit("checkout", { address, total: "1", id }, true);
await submit("checkout", { address, total: "24800", id });
await submit("checkout", { address, total: "24800", id });
await submit("pay", { id });
await submit("cancel", { id });
await submit("cancel", { id }, true);
await submit("pay", { id }, true);
await submit("logout");
await submit("login", {
  email: "manager@example.test",
  password: process.env.TEST_PASSWORD,
});
await submit("start", { id, cost: "1" }, true);
await submit("refund", {
  id,
  payment: id.replaceAll("-", "") + "a",
  reference: "test-" + id,
});
await submit(
  "refund",
  { id, payment: id.replaceAll("-", "") + "a", reference: "test-" + id },
  true,
);
await submit("logout");
await client.dispose();
console.log(
  "Role checks, oversell, price tampering, checkout replay, cancelled production, cancellation and refund passed",
);
