"use client";
import { Mockup } from "./mockup";
import { Design, blank, area } from "../lib/design";
import { unit, asset } from "../lib/pricing";
import { Heart } from "lucide-react";
import { useState, useRef } from "react";
import { Check, CloudUpload, ShoppingCart } from "lucide-react";
type V = {
  id: string;
  label: string;
  stock: number;
  threshold: number;
  reduction: number;
  price: number;
};
export function Custom({
  product,
  category,
  image,
  variants,
  name,
  description,
  signed,
}: {
  product: string;
  category: Design["category"];
  image: string;
  variants: V[];
  name: string;
  description: string;
  signed: boolean;
}) {
  const tee = category === "shirts",
    views: Design["view"][] = tee
      ? ["Front", "Back", "Left sleeve", "Right sleeve"]
      : ["Front"];
  const [d, update] = useState<Design>({
    ...blank,
    category,
    base: image === "tee" ? "front" : image,
  });
  const [src, setSrc] = useState(""),
    [info, describe] = useState(""),
    [layer, pick] = useState<"image" | "text">("image"),
    [busy, setBusy] = useState(false),
    flat = useRef<HTMLInputElement>(null);
  const changeView = (view: Design["view"]) =>
    update({
      ...d,
      view,
      base:
        view === "Front"
          ? image === "tee"
            ? "front"
            : image
          : view === "Back"
            ? "back"
            : "side",
    });
  const adjust = (delta: Partial<Design["text"]>) =>
    update({ ...d, [layer]: { ...d[layer], ...delta } });
  const bound = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (src) URL.revokeObjectURL(src);
    setSrc("");
    describe("");
    flat.current!.value = "";
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 5242880) throw Error();
      const pdf = file.type === "application/pdf";
      const preview = pdf
        ? await (await import("./pdf-preview")).flatten(file)
        : file;
      if (pdf) {
        const dt = new DataTransfer();
        dt.items.add(preview);
        flat.current!.files = dt.files;
      }
      const b = await createImageBitmap(preview);
      const { width, height } = b;
      b.close();
      if (width * height > 24000000 || Math.min(width, height) < 64)
        throw Error();
      setSrc(URL.createObjectURL(preview));
      describe(
        pdf
          ? "PDF · flattened preview only. Verify the original before printing."
          : width + " × " + height + " px",
      );
      pick("image");
    } catch {
      input.value = "";
      describe(
        "Choose a valid JPEG, PNG or single-page PDF up to 5 MB. Images must be at least 64 px per side and at most 24 MP.",
      );
    } finally {
      setBusy(false);
    }
  }
  const dpi = Math.round(parseInt(info) / ((area(d)[4] * d.image.size) / 100));
  const [v, select] = useState(variants.find((x) => x.stock) || variants[0]),
    [qty, set] = useState(1);
  const parts = v.label.split(" / ");
  return (
    <section className="custom">
      <div className="gallery">
        <div>
          {views.map((view) => (
            <button
              type="button"
              key={view}
              aria-pressed={d.view === view}
              onClick={() => changeView(view)}
            >
              <img
                alt={view}
                src={asset(
                  view === "Front"
                    ? image === "tee"
                      ? "front"
                      : image
                    : view === "Back"
                      ? "back"
                      : "side",
                )}
              />
            </button>
          ))}
        </div>
        <div className="stage">
          <Mockup
            d={d}
            src={src}
            move={(x, y) => adjust({ x: bound(x), y: bound(y) })}
          />
          <small>
            Drag the selected layer inside the print area. Check edges before
            ordering. {d.view} · illustrative preview
          </small>
        </div>
      </div>
      <div>
        <form
          action="/action"
          method="post"
          encType="multipart/form-data"
          className="stack"
        >
          <input type="hidden" name="action" value="add" />
          <input type="hidden" name="variant" value={v.id} />
          <div className="between">
            <h1>{name}</h1>
            <strong className="pink text-3xl">₹{unit(v, qty) / 100}</strong>
          </div>
          <p>{description}</p>
          {v.threshold > 0 && (
            <p className="tag">
              From {v.threshold} per line · ₹{unit(v, v.threshold) / 100} each
            </p>
          )}
          <input type="hidden" name="layout" value={JSON.stringify(d)} />
          <input
            type="file"
            hidden
            ref={flat}
            name="flat"
            style={{ display: "none" }}
          />
          {parts.map((part, i) => (
            <fieldset key={i}>
              <legend>
                {parts.length === 1
                  ? "Variant"
                  : i
                    ? "Select size"
                    : "Select colour · " + part}
              </legend>
              <div className="row">
                {Array.from(
                  new Set(
                    variants
                      .map((x) => x.label.split(" / ")[i])
                      .filter(Boolean),
                  ),
                ).map((opt) => {
                  const next =
                    variants.find(
                      (x) =>
                        x.label.split(" / ")[i] === opt &&
                        x.label.split(" / ")[1 - i] === parts[1 - i],
                    ) || variants.find((x) => x.label.split(" / ")[i] === opt)!;
                  const color = !i && parts.length === 2;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={color ? "swatch" : "choice"}
                      style={color ? { backgroundColor: opt } : undefined}
                      aria-label={opt}
                      aria-pressed={part === opt}
                      onClick={() => {
                        select(next);
                        set(1);
                      }}
                    >
                      {color ? part === opt ? <Check size={18} /> : null : opt}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {tee && (
            <label>
              Print location
              <select
                name="location"
                value={d.view}
                onChange={(e) => changeView(e.target.value as Design["view"])}
              >
                {["Front", "Back", "Left sleeve", "Right sleeve"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          {!signed && (
            <a className="tag" href={"/account?next=/product/" + product}>
              Sign in before adding artwork or text
            </a>
          )}
          <label className="upload">
            <CloudUpload size={32} />
            JPEG, PNG or single-page PDF · up to 5 MB
            <input
              disabled={!signed || busy}
              type="file"
              name="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => choose(e.target)}
            />
          </label>
          <label>
            Add personalized text
            <input
              disabled={!signed}
              name="text"
              value={d.caption}
              onChange={(e) => {
                update({ ...d, caption: e.target.value });
                pick("text");
              }}
              maxLength={50}
              placeholder="Enter your name or message"
            />
          </label>
          <small role="status">
            {busy ? "Preparing preview…" : info}{" "}
            {dpi > 0 && src
              ? (dpi < 150
                  ? " · Low resolution. Use a larger image or reduce print size. "
                  : "") +
                " · Approx. " +
                dpi +
                " dpi"
              : ""}
          </small>
          {(src || d.caption) && (
            <fieldset className="tools">
              <legend>Design controls</legend>
              <div className="row">
                {(["image", "text"] as const).map((k) => (
                  <button
                    className="choice"
                    type="button"
                    key={k}
                    aria-pressed={layer === k}
                    onClick={() => pick(k)}
                  >
                    {k === "image" ? "Image" : "Text"}
                  </button>
                ))}
                <button
                  className="choice"
                  type="button"
                  onClick={() => adjust(blank[layer])}
                >
                  Reset layer
                </button>
              </div>
              <div className="sliders">
                {(["x", "y", "size", "angle"] as const).map((k, i) => (
                  <label key={k}>
                    {["Horizontal", "Vertical", "Size", "Rotation"][i]} ·{" "}
                    {d[layer][k]}
                    <input
                      type="range"
                      min={[0, 0, 5, -180][i]}
                      max={[100, 100, layer === "text" ? 60 : 200, 180][i]}
                      value={d[layer][k]}
                      onChange={(e) => adjust({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <label>
                  Text font
                  <select
                    value={d.font}
                    onChange={(e) =>
                      update({ ...d, font: e.target.value as Design["font"] })
                    }
                  >
                    {["Poppins", "Georgia", "monospace", "cursive"].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Text colour
                  <input
                    type="color"
                    value={d.ink}
                    onChange={(e) => update({ ...d, ink: e.target.value })}
                  />
                </label>
              </div>
            </fieldset>
          )}
          <div className="row">
            <button
              type="button"
              aria-label="Decrease"
              className="choice"
              onClick={() => set(Math.max(1, qty - 1))}
            >
              −
            </button>
            {qty}
            <input type="hidden" name="qty" value={qty} />
            <button
              type="button"
              aria-label="Increase"
              className="choice"
              disabled={qty >= v.stock}
              onClick={() => set(qty + 1)}
            >
              +
            </button>
            <button disabled={!v.stock || busy} className="grow">
              <ShoppingCart />
              {!v.stock
                ? "Out of stock"
                : signed
                  ? "Add to Cart"
                  : "Sign in to customize"}
            </button>
          </div>
        </form>
        {signed && (
          <form className="mt-4" method="post" action="/action">
            <input type="hidden" name="id" value={product} />
            <button className="choice" name="action" value="save">
              <Heart /> Add to wishlist
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
export function Pay({
  gateway,
  amount,
  api,
}: {
  gateway: string;
  amount: number;
  api: string;
}) {
  const [error, set] = useState("");
  function open() {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onerror = () => set("Unable to load payment window");
    script.onload = () => {
      const R = (
        window as unknown as {
          Razorpay: new (o: object) => { open: () => void };
        }
      ).Razorpay;
      new R({
        key: api,
        amount,
        currency: "INR",
        order_id: gateway,
        handler: (result: Record<string, string>) => {
          const f = document.createElement("form");
          f.method = "post";
          f.action = "/action";
          for (const [k, v] of Object.entries({
            ...result,
            action: "verify",
          })) {
            const i = document.createElement("input");
            i.name = k;
            i.value = v;
            f.append(i);
          }
          document.body.append(f);
          f.submit();
        },
      }).open();
    };
    document.head.append(script);
  }
  return (
    <>
      <button onClick={open}>Pay ₹{amount / 100} with Razorpay</button>
      {error}
    </>
  );
}
export function QuoteLines({
  variants,
}: {
  variants: { id: string; name: string }[];
}) {
  const [count, set] = useState(1);
  return (
    <div className="stack">
      {Array.from({ length: count }, (_, i) => (
        <div className="fields" key={i}>
          <label>
            Product {i + 1}
            <select name="variant" defaultValue={variants[i]?.id}>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input type="number" name="qty" required min={1} max={10000} />
          </label>
        </div>
      ))}
      <div className="row">
        <button
          type="button"
          className="choice"
          disabled={count >= Math.min(25, variants.length)}
          onClick={() => set(count + 1)}
        >
          Add product
        </button>
        {count > 1 && (
          <button
            type="button"
            className="choice"
            onClick={() => set(count - 1)}
          >
            Remove last
          </button>
        )}
      </div>
    </div>
  );
}
export function Print() {
  return (
    <button className="choice" onClick={() => window.print()}>
      Print or save PDF
    </button>
  );
}
