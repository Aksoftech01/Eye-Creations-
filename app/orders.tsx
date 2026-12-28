import { Mockup } from "./mockup";
import { QuoteLines } from "./custom";
import { sql, local } from "../lib/db";
import { key, ready } from "../lib/payment";
import { canStart } from "../lib/rules";
import { Form, fields, money, options } from "./ui";
import { Pay } from "./custom";
import type { Row } from "postgres";
export const file = (id: string) =>
  id ? (
    <a className="pink underline" href={"/file?id=" + id} target="_blank">
      View image ↗
    </a>
  ) : null;
export async function Orders({
  u,
  admin = false,
  s,
}: {
  u: Row;
  admin?: boolean;
  s: Row;
}) {
  const rows =
    await sql`select o.*,i.number,i.issued,j.cost,j.waste,j.units,s.name supplier,h.carrier,h.tracking from orders o left join invoices i on o.id=i.sale left join jobs j on j.sale=o.id left join suppliers s on s.id=j.supplier left join shipments h on h.sale=o.id where o.owner=${u.id} or ${admin} order by o.created desc`;
  const ids = rows.map((o) => o.id);
  const [items, versions, charges, suppliers] = await Promise.all([
    sql`select * from order_items where sale=any(${ids}::uuid[])`,
    sql`select p.*,a.decision,a.note from proofs p left join approvals a on a.proof=p.id where p.sale=any(${ids}::uuid[]) order by version desc`,
    sql`select * from payments where sale=any(${ids}::uuid[])`,
    admin ? sql`select * from suppliers` : Promise.resolve([]),
  ]);
  return (
    <>
      <h1>{admin ? "Order management" : "My orders"}</h1>
      {!rows.length && "No orders yet."}
      {await Promise.all(
        rows.map(async (o) => {
          const lines = items.filter((x) => x.sale === o.id),
            proofs = versions.filter((x) => x.sale === o.id),
            payments = charges.filter((x) => x.sale === o.id);
          const open = payments.find((p) => p.status === "Created"),
            pending = o.production === "Pending";
          return (
            <article className="panel stack" key={o.id}>
              <div className="between">
                <h3>Order #{o.id.slice(0, 8)}</h3>
                {o.created.toLocaleDateString("en-IN")}
              </div>
              <div className="row">
                {["payment", "proof", "production", "shipment"].map((k) => (
                  <span className="tag" key={k}>
                    {k} · {o[k]}
                  </span>
                ))}
              </div>
              <p>
                {o.address} {o.carrier} {o.tracking}
              </p>
              {lines.map((l) => (
                <div className="orderline" key={l.id}>
                  {l.layout && (
                    <Mockup
                      d={l.layout}
                      src={l.file ? "/file?id=" + l.file : ""}
                    />
                  )}
                  <b>
                    {l.qty} × {l.name}
                  </b>{" "}
                  · {money(l.price)} each · {l.design} {file(l.file)}
                  {admin && l.layout && (
                    <details>
                      <summary>Print specifications</summary>
                      <p>
                        {l.layout.view} · {l.layout.font} · {l.layout.ink}
                      </p>
                      {["image", "text"].map((k) => (
                        <p key={k}>
                          {k} · centre {l.layout[k].x}%, {l.layout[k].y}% · size{" "}
                          {l.layout[k].size}% of area width · rotation{" "}
                          {l.layout[k].angle}°
                        </p>
                      ))}
                    </details>
                  )}
                  {l.file && (
                    <a
                      className="pink"
                      href={"/file?id=" + l.file + "&original=1"}
                    >
                      Download original
                    </a>
                  )}
                </div>
              ))}
              <p>
                Subtotal {money(o.subtotal)} · Discount −{money(o.discount)} ·
                Tax {money(o.tax)} · Shipping {money(o.shipping)}
              </p>
              <b>
                Total {money(o.total)} · Received {money(o.paid)}
              </b>
              {o.number && (
                <details>
                  <summary>Invoice #{o.number}</summary>
                  <a className="pink" href={"/invoice/" + o.id}>
                    Printable invoice →
                  </a>
                  <p>
                    Eye Creations · {o.issued.toLocaleDateString("en-IN")} ·{" "}
                    {o.payment}
                  </p>
                  {lines.map((l) => (
                    <p key={l.id}>
                      {l.name} × {l.qty} — {money(l.price * l.qty)}
                    </p>
                  ))}
                  <p>
                    Tax {money(o.tax)} · Shipping {money(o.shipping)} · Discount{" "}
                    {money(o.discount)} · Total {money(o.total)}
                  </p>
                </details>
              )}
              {admin &&
                payments.map((p) => (
                  <div key={p.id}>
                    {p.status} · {money(p.amount)} · {p.receipt || p.gateway}
                    {p.refund_status && " · Refund " + p.refund_status}
                  </div>
                ))}
              {open?.failure && (
                <p role="alert">Payment attempt failed. You can retry below.</p>
              )}
              {pending && !o.paid && o.expires && (
                <p>
                  Reservation deadline ·{" "}
                  {o.expires.toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </p>
              )}
              {o.refund_state && (
                <p>
                  Refund · {o.refund_state} · {o.refund_reason}
                </p>
              )}
              {admin &&
                u.role === "manager" &&
                ["Requested", "Failed"].includes(o.refund_state) && (
                  <div className="row">
                    <Form
                      a="refund"
                      id={o.id}
                      label={"Approve full refund " + money(o.paid)}
                    />
                    {o.production !== "Cancelled" &&
                      o.refund_state === "Requested" && (
                        <Form a="reject" id={o.id} label="Decline refund" />
                      )}
                  </div>
                )}
              {!admin && o.shipment === "Delivered" && !o.refund_state && (
                <Form a="requestrefund" id={o.id} label="Request full refund">
                  {fields("reason")}
                </Form>
              )}
              {!admin &&
                (!o.expires || o.paid > 0 || o.expires > new Date()) &&
                o.production !== "Cancelled" &&
                o.total > o.paid &&
                (open && ready ? (
                  <Pay gateway={open.gateway} amount={open.amount} api={key} />
                ) : local || ready ? (
                  <Form
                    a="pay"
                    id={o.id}
                    label={
                      (local ? "Simulate payment " : "Proceed to payment ") +
                      money(o.paid ? o.total - o.paid : o.due)
                    }
                  >
                    <input
                      type="hidden"
                      name="stage"
                      value={o.paid ? "balance" : "initial"}
                    />
                  </Form>
                ) : (
                  <p>Payments are unavailable until configured.</p>
                ))}
              {proofs.map((p) => (
                <p key={p.id}>
                  Proof v{p.version} {file(p.file)} {p.decision} {p.note}
                </p>
              ))}
              {pending && o.proof === "Review" && !admin && (
                <>
                  <Form a="decide" id={o.id} label="Approve current proof">
                    <input type="hidden" name="proof" value={proofs[0].id} />
                    <input type="hidden" name="decision" value="Approved" />
                  </Form>
                  <Form a="decide" id={o.id} label="Request revision">
                    <input type="hidden" name="proof" value={proofs[0].id} />
                    <input type="hidden" name="decision" value="Revision" />
                    {fields("note")}
                  </Form>
                </>
              )}
              {admin && (
                <>
                  {pending &&
                    !o.refund_state &&
                    o.paid >= o.due &&
                    ["Waiting", "Revision"].includes(o.proof) && (
                      <Form a="proof" id={o.id} label="Send proof">
                        <input
                          required
                          type="file"
                          name="file"
                          accept="image/png,image/jpeg"
                        />
                      </Form>
                    )}
                  {!o.refund_state &&
                    canStart(o as Parameters<typeof canStart>[0]) && (
                      <Form a="start" id={o.id} label="Start production">
                        <label>
                          Supplier
                          <select name="supplier">
                            <option value="">In-house</option>
                            {suppliers.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        {fields("cost")}
                      </Form>
                    )}
                  {o.cost != null && (
                    <p>
                      {o.supplier || "In-house"} · Cost {money(o.cost)} · Waste{" "}
                      {o.units} units / {money(o.waste)}
                    </p>
                  )}
                  {o.production === "Printing" && (
                    <>
                      <Form a="waste" id={o.id} label="Save wastage">
                        {fields("units waste", o)}
                      </Form>
                      <Form a="qc" id={o.id} label="Confirm QC passed" />
                    </>
                  )}
                  {o.production === "QC passed" &&
                    o.payment === "Paid" &&
                    o.shipment === "Pending" && (
                      <Form a="ship" id={o.id} label="Dispatch">
                        {fields("carrier tracking")}
                      </Form>
                    )}
                  {o.shipment === "Dispatched" && (
                    <Form a="deliver" id={o.id} label="Confirm delivery" />
                  )}
                </>
              )}
              {pending && (admin || s.cancel) && (
                <Form a="cancel" id={o.id} label="Cancel order" />
              )}
            </article>
          );
        }),
      )}
    </>
  );
}
export async function Quotes({
  u,
  s,
  admin = false,
}: {
  u: Row;
  s: Row;
  admin?: boolean;
}) {
  const rows =
    await sql`select q.*,i.*,v.label,p.name from quotes q join quote_items i on i.quote=q.id join variants v on v.id=i.variant join products p on p.id=v.product where q.owner=${u.id} or ${admin} order by q.id,i.variant`;
  return (
    <>
      <h1>Bulk orders</h1>
      {!admin && (
        <article className="panel">
          <h3>Request a custom quote</h3>
          <Form a="request" label="Request quote">
            <QuoteLines
              variants={(
                await sql`select v.id,p.name||' · '||v.label name from variants v join products p on p.id=v.product where active order by p.name,v.label`
              ).map((v) => ({ name: v.name, id: v.id }))}
            />
            {fields("brief")}
          </Form>
        </article>
      )}
      {!rows.length && "No enquiries yet."}
      {rows
        .filter((q, i) => rows[i - 1]?.id !== q.id)
        .map((q) => (
          <article key={q.id} className="panel">
            <h3>{q.status}</h3>
            <p>{q.brief}</p>
            {rows
              .filter((r) => r.id === q.id)
              .map((r) => (
                <p key={r.variant}>
                  <b>
                    {r.qty} × {r.name} · {r.label}
                  </b>
                  {r.price && " · " + money(r.price) + " each"}
                </p>
              ))}
            {q.deposit && <p>{q.deposit}% deposit</p>}
            {admin && q.status === "Requested" && (
              <Form a="offer" id={q.id} label="Send quote">
                {rows
                  .filter((r) => r.id === q.id)
                  .map((r, i) => (
                    <label key={r.variant}>
                      {r.name} · {r.label} per unit
                      <input
                        required
                        type="number"
                        min={1}
                        name={i ? "price" + i : "price"}
                      />
                    </label>
                  ))}
                {fields("deposit", { deposit: s.deposit })}
              </Form>
            )}
            {!admin && q.status === "Offered" && (
              <a className="btn" href={"/checkout?quote=" + q.id}>
                Review &amp; accept
              </a>
            )}
          </article>
        ))}
    </>
  );
}
