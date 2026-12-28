import { createHmac, timingSafeEqual } from "node:crypto";
export class InputError extends Error {}
export function check(
  value: unknown,
  msg = "Action unavailable or information missing",
): asserts value {
  if (!value) throw new InputError(msg);
}
export function price(
  subtotal: number,
  s: { tax: number; shipping: number; discount: number },
  deposit = 100,
) {
  const discount = Math.round((subtotal * s.discount) / 10000),
    tax = Math.round(((subtotal - discount) * s.tax) / 10000),
    total = subtotal - discount + tax + s.shipping;
  check(Number.isSafeInteger(total) && total > 0 && total <= 2147483647);
  return {
    subtotal,
    discount,
    tax,
    shipping: s.shipping,
    total,
    due: Math.max(1, Math.ceil((total * deposit) / 100)),
  };
}
export const manager = [
  "settings",
  "staff",
  "product",
  "variant",
  "refund",
  "reject",
  "suspend",
  "deleteimage",
  "brand",
  "supplier",
];
export function authorize(role: string, action: string) {
  check(
    role === "manager" || (role === "operator" && !manager.includes(action)),
    "Access denied",
  );
}
export function signature(body: string, key: string, sig: string) {
  const expected = createHmac("sha256", key).update(body).digest("hex");
  return (
    sig.length === 64 &&
    /^[a-f0-9]+$/.test(sig) &&
    timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  );
}
export function canStart(o: {
  paid: number;
  due: number;
  proof: string;
  production: string;
}) {
  return (
    o.paid >= o.due &&
    o.due > 0 &&
    o.proof === "Approved" &&
    o.production === "Pending"
  );
}
export function available(stock: number, n: number) {
  check(Number.isInteger(n) && n > 0 && n <= stock, "Insufficient stock");
  return stock - n;
}
export function current(version: string, id: string) {
  check(version === id, "This proof is out of date");
}
