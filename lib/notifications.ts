export function notification(
  brand: string,
  sale: string,
  status: string,
  base: string,
) {
  const [payment, proof, production, delivery] = status.split(" / ");
  const title =
    production === "Cancelled"
      ? "Order cancelled"
      : delivery === "Delivered"
        ? "Order delivered"
        : delivery === "Dispatched"
          ? "Your order is on its way"
          : proof === "Review"
            ? "Review your design proof"
            : production === "Printing"
              ? "Printing has started"
              : "Order update";
  const message =
    proof === "Review" && production === "Pending"
      ? "Open My orders to approve your proof or request a revision."
      : "Open My orders for details and tracking.";
  return {
    subject: brand + " · " + title + " #" + sale.slice(0, 8),
    text: [
      title,
      "Order " + sale.slice(0, 8),
      "Payment · " + payment,
      "Proof · " + proof,
      "Production · " + production,
      "Shipping · " + delivery,
      message,
      new URL("/orders", base).href,
    ].join("\n"),
  };
}
