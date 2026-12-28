import { asset } from "../lib/pricing";
import {
  Cake,
  Heart,
  Gift,
  PartyPopper,
  Handshake,
  Palette,
  ShieldCheck,
  Truck,
  Headset,
  ShoppingBag,
  PencilRuler,
  ShoppingCart,
  SquarePen,
  CreditCard,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import type { Row } from "postgres";
export const occasions = [
  "Birthday",
  "Anniversary",
  "Wedding",
  "Corporate",
  "Festival",
];
export const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function Form({
  a,
  id = "",
  label,
  children,
}: {
  a: string;
  id?: string;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <form
      className="fields"
      action="/action"
      encType="multipart/form-data"
      method="post"
    >
      <input type="hidden" name="action" value={a} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
      <button>{label}</button>
    </form>
  );
}
export function fields(names: string, row: Row = {}) {
  return names.split(" ").map((n) => (
    <label key={n}>
      {n}
      <input required name={n} defaultValue={row[n] ?? ""} />
    </label>
  ));
}
export function options(name: string, rows: Row[], value?: string) {
  return (
    <label>
      {name}
      <select required name={name} defaultValue={value}>
        {rows.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Products({ rows }: { rows: Row[] }) {
  return rows.length ? (
    <div className="products">
      {rows.map((p) => (
        <a href={"/product/" + p.id} key={p.id}>
          <img loading="lazy" src={asset(p.image)} alt="" />
          <b>{p.name}</b>
          <div className="between">
            <strong>{money(p.price)}</strong>
            <span className="btn">
              <ShoppingCart size={14} />
              {p.available ? "Customize" : "Sold out"}
            </span>
          </div>
        </a>
      ))}
    </div>
  ) : (
    <p>
      No products found. <a href="/shop">Browse all</a>
    </p>
  );
}
export function Benefits() {
  return (
    <div className="benefits">
      {[Palette, ShieldCheck, Truck, Headset].map((Icon, i) => (
        <div key={i}>
          <Icon />
          <div>
            <b>
              {
                [
                  "Fully Customizable",
                  "Quality Printing",
                  "Delhi NCR Delivery",
                  "Bulk & Corporate Orders",
                ][i]
              }
            </b>
            <small>
              {
                [
                  "Add your photo, text or design",
                  "Review a proof before printing",
                  "Check your PIN at checkout",
                  "Custom gifts for teams & events",
                ][i]
              }
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Home({ cats, products }: { cats: Row[]; products: Row[] }) {
  return (
    <>
      <section className="hero">
        <img
          src="/hero.webp"
          alt="Personalized T-shirt, mug, frame and cushion"
        />
        <div>
          <b>MADE ESPECIALLY FOR YOU</b>
          <h1>
            Turn Your Memories
            <br />
            Into Gifts.
          </h1>
          <p>
            Customized <strong>T-shirts, Mugs,</strong> Photo Frames &amp;
            <br /> Unique Gifts for Every Occasion.
          </p>
          <div className="row">
            <a className="btn" href="/shop">
              <ShoppingBag />
              Explore Collection <ArrowRight />
            </a>
            {products[0] && (
              <a className="choice" href={"/product/" + products[0].id}>
                <PencilRuler />
                Customize Now
              </a>
            )}
          </div>
        </div>
      </section>
      <Benefits />
      <section className="split">
        <div>
          <h2>Shop by Category</h2>
          <div className="cats">
            {cats.map((c) => (
              <a href={"/category/" + c.id} key={c.id}>
                <img src={"/" + c.id + ".webp"} alt="" />
                <b>{c.name}</b>
                <ChevronRight size={16} />
              </a>
            ))}
          </div>
        </div>
        <div>
          <div className="between">
            <h2>Shop by Occasion</h2>
            <a href="/occasions">View All →</a>
          </div>
          <div className="occasions">
            {[Cake, Heart, Handshake, Gift, PartyPopper].map((Icon, i) => (
              <a key={i} href={"/occasion/" + occasions[i]}>
                <Icon />
                {occasions[i]}
                <br />
                Gifts
              </a>
            ))}
          </div>
        </div>
      </section>
      <section className="split sales">
        <div>
          <div className="between">
            <h2>Featured Products</h2>
            <a href="/shop">View All Products →</a>
          </div>
          <Products rows={products.slice(0, 4)} />
        </div>
        <aside>
          <img src="/bulk.webp" alt="Corporate merchandise" />
          <div>
            <h3>
              Corporate &amp;
              <br /> Bulk Orders
            </h3>
            <p>Customized merchandise for your business, team &amp; events.</p>
            <a className="choice" href="/bulk">
              Get a Quote <ArrowRight />
            </a>
          </div>
        </aside>
      </section>
      <section className="steps">
        <h3>How It Works</h3>
        {[ShoppingCart, SquarePen, CreditCard, Truck].map((Icon, i) => (
          <div className="row" key={i}>
            <Icon />
            <b>
              {
                [
                  "Choose a product",
                  "Customize",
                  "Pay & approve proof",
                  "Track delivery",
                ][i]
              }
            </b>
          </div>
        ))}
      </section>
    </>
  );
}
