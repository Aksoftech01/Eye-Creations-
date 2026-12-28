import { sql, user } from "../../lib/db";
import { NextRequest } from "next/server";
export async function GET(req: NextRequest) {
  const u = await user(req.cookies.get("ec")?.value || "");
  if (u?.role !== "manager") return new Response(null, { status: 403 });
  const rows =
    await sql`select id,created,subtotal,tax,discount,shipping,total,paid,payment,refund_state,proof,production,shipment from orders order by created desc`;
  const keys = [
    "id",
    "created",
    "subtotal",
    "tax",
    "discount",
    "shipping",
    "total",
    "paid",
    "payment",
    "refund_state",
    "proof",
    "production",
    "shipment",
  ];
  const csv = [
    keys.join(","),
    ...rows.map((r) =>
      keys
        .map((k) => '"' + String(r[k] ?? "").replaceAll('"', '""') + '"')
        .join(","),
    ),
  ].join("\r\n");
  await sql`insert into audit(actor,event) values(${u.id},'export')`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=orders-paise.csv",
      "Cache-Control": "no-store",
    },
  });
}
