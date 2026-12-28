export function unit(
  v: { price: number; threshold?: number; reduction?: number },
  qty: number,
) {
  return v.threshold && qty >= v.threshold
    ? Math.max(1, Math.round((v.price * (10000 - (v.reduction || 0))) / 10000))
    : v.price;
}
export function asset(id: string) {
  return id.startsWith("media-") ? "/media/" + id : "/" + id + ".webp";
}
