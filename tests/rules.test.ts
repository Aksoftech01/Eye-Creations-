import test from "node:test";
import assert from "node:assert/strict";
import {
  price,
  current,
  canStart,
  authorize,
  available,
  signature,
} from "../lib/rules";
import { createHmac } from "crypto";
test("paise and rounding", () =>
  assert.deepEqual(price(10001, { discount: 1000, tax: 500, shipping: 100 }), {
    subtotal: 10001,
    discount: 1000,
    tax: 450,
    shipping: 100,
    total: 9551,
    due: 9551,
  }));
test("stock", () => {
  assert.equal(available(3, 3), 0);
  assert.throws(() => available(3, 4));
});
test("authorization", () => {
  assert.throws(() => authorize("customer", "proof"));
  assert.throws(() => authorize("operator", "staff"));
  authorize("manager", "staff");
});
test("current proof only", () => assert.throws(() => current("old", "new")));
test("production gate", () => {
  const o = { paid: 50, due: 50, proof: "Approved", production: "Pending" };
  assert.ok(canStart(o));
  assert.ok(!canStart({ ...o, paid: 49 }));
  assert.ok(!canStart({ ...o, proof: "Revision" }));
});
test("bulk quote", () =>
  assert.equal(price(105, { discount: 0, tax: 0, shipping: 0 }, 50).due, 53));
test("raw signature", () => {
  const sig = createHmac("sha256", "secret").update("raw").digest("hex");
  assert.ok(signature("raw", "secret", sig));
  assert.ok(!signature("raw ", "secret", sig));
});
import { unit } from "../lib/pricing";
import { blank, layout } from "../lib/design";
import { notification } from "../lib/notifications";
test("quantity threshold applies to the whole line", () => {
  const v = { price: 999, threshold: 5, reduction: 1000 };
  assert.equal(unit(v, 4), 999);
  assert.equal(unit(v, 5), 899);
});
test("print bounds", () => {
  assert.ok(layout.safeParse(blank).success);
  assert.ok(
    !layout.safeParse({ ...blank, image: { ...blank.image, x: -1 } }).success,
  );
});
test("email proof template", () =>
  assert.match(
    notification(
      "Eye Creations",
      "order",
      "Paid / Review / Pending / Pending",
      "https://example.test",
    ).text,
    /approve/,
  ));
