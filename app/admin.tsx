import { asset } from "../lib/pricing";
import { sql } from "../lib/db";
import { fields, Form, options, money } from "./ui";
import { Orders, Quotes } from "./orders";
import type { Row } from "postgres";
export async function Messages({
  u,
  admin = false,
}: {
  u: Row;
  admin?: boolean;
}) {
  const rows =
    await sql`select * from messages where owner=${u.id} or ${admin} order by id desc`;
  return (
    <>
      <h1>Contact &amp; support</h1>
      {!admin && (
        <Form a="message" label="Send message">
          <label>
            How can we help?
            <textarea name="body" required />
          </label>
        </Form>
      )}
      {!rows.length && "No messages yet."}
      {rows.map((r) => (
        <article className="panel" key={r.id}>
          {r.body}
          <p>{r.reply || "Awaiting reply"}</p>
          {admin && (
            <Form a="reply" id={r.id} label="Reply">
              {fields("reply")}
            </Form>
          )}
        </article>
      ))}
    </>
  );
}
export async function Admin({
  tab,
  u,
  s,
  cats,
}: {
  tab: string;
  u: Row;
  s: Row;
  cats: Row[];
}) {
  const manager = u.role === "manager";
  const tabs = [
    "Dashboard",
    "Orders",
    "Quotes",
    "Messages",
    ...(manager
      ? ["Catalogue", "Stock", "Suppliers", "Staff", "Settings", "Reports"]
      : []),
  ];
  async function content() {
    if (tab === "Orders") return <Orders u={u} s={s} admin />;
    if (tab === "Quotes") return <Quotes u={u} s={s} admin />;
    if (tab === "Messages") return <Messages u={u} admin />;
    if (manager) {
      if (tab === "Reports") {
        const stats =
          await sql`select o.id,o.created,o.total,o.tax,o.shipment,o.refund_state,o.payment,o.paid,coalesce(j.cost,0) job,coalesce(j.waste,0) waste,coalesce((select sum(i.qty::bigint*i.purchase) from order_items i where i.sale=o.id),0) materials from orders o left join jobs j on o.id=j.sale where o.production!='Cancelled' order by o.created desc`;
        return (
          <>
            <h1>Profitability</h1>
            <p>
              Paid revenue excluding tax and full refunds, less materials, job
              costs and wastage. Excludes overhead, carrier fees and processing
              fees.
            </p>
            <a className="btn my-4" href="/export">
              Export orders CSV
            </a>
            {!stats.length && <p>No orders yet.</p>}
            {stats.map((r) => (
              <article className="panel" key={r.id}>
                <b>
                  #{r.id.slice(0, 8)} · {r.payment}
                </b>
                Materials {money(+r.materials)} · Production {money(r.job)} ·
                Wastage {money(r.waste)}
                <strong>
                  {r.paid < r.total
                    ? "Balance outstanding"
                    : "Contribution " +
                      money(
                        (r.payment === "Refunded" ? 0 : r.paid - r.tax) -
                          r.materials -
                          r.job -
                          r.waste,
                      )}
                </strong>
              </article>
            ))}
          </>
        );
      }
      if (tab === "Settings")
        return (
          <article className="panel">
            <h2>Brand &amp; contact</h2>
            <Form a="brand" label="Save identity">
              {fields("brand", s)}
              {["contact", "whatsapp", "business"].map((k) => (
                <label key={k}>
                  {k}
                  <input name={k} defaultValue={s[k]} />
                </label>
              ))}
              <label>
                Replace logo
                <input type="file" name="file" accept="image/png,image/jpeg" />
              </label>
            </Form>
            <h2>Shop settings</h2>
            <p>Expiry is the reservation duration in minutes.</p>
            <p>
              Comma-separated PIN prefixes. Tax and discount in basis points.
              Deposit in percent.
            </p>
            <Form a="settings" label="Save settings">
              {fields("pins tax shipping discount deposit expiry", s)}
              <label>
                Policies
                <textarea name="policy" required defaultValue={s.policy} />
              </label>
              <label>
                Allow cancellation before production
                <input
                  type="checkbox"
                  name="cancel"
                  defaultChecked={s.cancel}
                />
              </label>
            </Form>
          </article>
        );
      if (tab === "Staff")
        return (
          <>
            <h2>Customers &amp; staff</h2>
            {(
              await sql`select id,email,role,(select count(*) from orders where owner=c.id) purchases from customers c order by email`
            ).map((c) => (
              <article className="panel" key={c.id}>
                {c.email} · {c.role} · {c.purchases} orders
                {c.id !== u.id && (
                  <Form a="suspend" id={c.id} label="Revoke sessions" />
                )}
                {c.id !== u.id && (
                  <Form a="staff" id={c.id} label="Change access">
                    {options(
                      "role",
                      ["manager", "operator", "customer"].map((id) => ({
                        id,
                        name: id,
                      })),
                      c.role,
                    )}
                  </Form>
                )}
              </article>
            ))}
          </>
        );
      if (tab === "Suppliers")
        return (
          <>
            <Form a="supplier" label="Add supplier">
              {fields("name contact")}
            </Form>
            {(await sql`select * from suppliers`).map((r) => (
              <article className="panel" key={r.id}>
                <Form a="supplier" id={r.id} label="Update supplier">
                  {fields("name contact", r)}
                </Form>
              </article>
            ))}
          </>
        );
      if (tab === "Catalogue" || tab === "Stock") {
        const products = await sql`select * from products order by name`;
        const stock = tab === "Stock",
          rows = stock
            ? await sql`select * from variants order by product,label`
            : products;
        return (
          <>
            <h2>{tab}</h2>
            {stock ? (
              <p>
                Purchase cost per unit in paise. Threshold is the minimum line
                quantity. Reduction is in basis points. Use 0 to disable.
              </p>
            ) : (
              <details>
                <summary>Manage uploaded images</summary>
                <div className="products">
                  {(await sql`select id from media order by created desc`).map(
                    (m) => (
                      <article key={m.id}>
                        <img src={asset(m.id)} alt="Uploaded product" />
                        <small>{m.id}</small>
                        <Form a="deleteimage" id={m.id} label="Delete unused" />
                      </article>
                    ),
                  )}
                </div>
              </details>
            )}
            {[{} as Row, ...rows].map((r, i) => (
              <details className="panel" key={i}>
                <summary>
                  {r.id
                    ? r.name ||
                      r.product + " · " + r.label + " · " + r.stock + " left"
                    : "Add new"}
                </summary>
                <Form a={stock ? "variant" : "product"} id={r.id} label="Save">
                  {!r.id && fields("id")}
                  {stock ? (
                    <>
                      {options("product", products, r.product)}
                      {fields(
                        "label price stock threshold reduction purchase",
                        { threshold: 0, reduction: 0, purchase: 0, ...r },
                      )}
                      <input
                        type="hidden"
                        name="previous"
                        value={r.stock ?? 0}
                      />
                    </>
                  ) : (
                    <>
                      {options("category", cats, r.category)}
                      {fields("name description occasions", r)}
                      <label>
                        Image basename
                        <input name="image" defaultValue={r.image} />
                      </label>
                      <label>
                        Upload or replace photo
                        <input
                          name="file"
                          type="file"
                          accept="image/png,image/jpeg"
                        />
                      </label>
                      {r.image && (
                        <img width={120} alt={r.name} src={asset(r.image)} />
                      )}
                      <label>
                        Active
                        <input
                          type="checkbox"
                          name="active"
                          defaultChecked={r.active}
                        />
                      </label>
                    </>
                  )}
                </Form>
              </details>
            ))}
          </>
        );
      }
    }
    const [stats] =
      await sql`select count(*) n,sum(paid) filter(where production!='Cancelled') revenue,count(*) filter(where production='Printing') jobs,(select sum(cost) from jobs) costs from orders`;
    return (
      <>
        <h1>{tab || "Dashboard"}</h1>
        <section className="products">
          {[
            "Orders",
            "Printing",
            "Payments excluding cancellations",
            "Job costs",
          ].map((x, i) => (
            <article className="panel" key={i}>
              {x}
              <h2>
                {
                  [
                    stats.n,
                    stats.jobs,
                    money(+stats.revenue),
                    money(+stats.costs),
                  ][i]
                }
              </h2>
            </article>
          ))}
        </section>
        <h2>Recent activity</h2>
        {(
          await sql`select event,created,target from audit order by id desc limit 50`
        ).map((r, i) => (
          <p key={i}>
            {r.created.toLocaleString()} · {r.event} {r.target}
          </p>
        ))}
      </>
    );
  }
  return (
    <>
      <nav className="row adminnav" aria-label="Administration">
        {tabs.map((x) => (
          <a
            className={tab === x ? "btn" : "choice"}
            href={"/admin/" + x}
            key={x}
          >
            {x}
          </a>
        ))}
      </nav>
      <p className="my-4">
        Administration · {u.role} · Enter monetary amounts in paise
      </p>
      {await content()}
    </>
  );
}
