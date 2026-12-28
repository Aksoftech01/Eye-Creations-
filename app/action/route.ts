import { allowed } from "../../lib/db";
import { unit } from "../../lib/pricing";
import { layout } from "../../lib/design";
import { media, removeObject } from "../../lib/files";
import { release } from "../../lib/payment";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { sql, user, hash, password, supa, local, env } from "../../lib/db";
import {
  available,
  authorize,
  check,
  price,
  current,
  canStart,
  signature,
  InputError,
} from "../../lib/rules";
import { upload } from "../../lib/files";
import { gateway, capture, reconcile } from "../../lib/payment";
import { z } from "zod";
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !/^https?:\/\/[a-z0-9.\-:]+$/i.test(origin) ||
    origin.split("//")[1] !== req.headers.get("host") ||
    (!local && !origin.startsWith("https://")) ||
    Number(req.headers.get("content-length") || Infinity) > 11200000
  )
    return new Response("Invalid request or file too large", { status: 400 });
  const token = req.cookies.get("ec")?.value || "";
  const go = (path: string) =>
    new NextResponse(null, { status: 303, headers: { Location: path } });
  let back = "/";
  try {
    const ip =
      env.TRUST_PROXY === "yes"
        ? req.headers.get("x-real-ip") || "shared"
        : "shared";
    if (!(await allowed("ip:" + ip, ip === "shared" ? 600 : 120)))
      return new Response("Please try later", { status: 429 });
    const f = await req.formData();
    const str = (k: string) =>
      String(f.get(k) ?? "")
        .trim()
        .slice(0, 2000);
    const val = (k: string) => {
      const v = str(k);
      check(v, "Please complete " + k);
      return v;
    };
    const num = (k: string, min = 0, max = 100000000) => {
      const n = Number(val(k));
      check(Number.isInteger(n) && n >= min && n <= max, "Check " + k);
      return n;
    };
    const a = val("action"),
      id = str("id"),
      variant = str("variant");
    back = new URL(req.headers.get("referer") || origin).pathname;
    if (!/^\/[\w/-]*$/.test(back) || back.startsWith("//")) back = "/";
    if (a === "logout") {
      await sql`delete from sessions where token=${hash(token)}`;
      const r = go("/");
      r.cookies.delete("ec");
      return r;
    }
    if (a === "login" || a === "register") {
      const email = z.email().parse(val("email").toLowerCase()),
        pass = String(f.get("password"));
      check(
        pass.length >= 10 && pass.length <= 128,
        "Password must contain 10–128 characters",
      );
      check(
        await allowed("login:" + email, local ? 60 : 12),
        "Too many attempts. Wait five minutes.",
      );
      let uid;
      if (local) {
        if (a === "register")
          await sql`insert into customers values(gen_random_uuid(),${email},${password(pass)},'customer')`;
        const [c] = await sql`select * from customers where email=${email}`;
        check(
          c && c.password === password(pass, c.password.split(":")[0]),
          "Check email and password",
        );
        uid = c.id;
      } else {
        const auth = supa().auth;
        const { data, error } =
          a === "login"
            ? await auth.signInWithPassword({ email, password: pass })
            : await auth.signUp({ email, password: pass });
        check(
          !error && data.user,
          "Check your credentials and email confirmation",
        );
        if (!data.session)
          return go("/account?notice=Confirm+your+email+then+sign+in");
        uid = data.user.id;
        await sql`insert into customers(id,email) values(${uid},${email}) on conflict(id) do update set email=excluded.email`;
      }
      await sql`delete from sessions where token=${hash(token)}`;
      const secret = randomUUID() + randomUUID();
      await sql`insert into sessions values(${hash(secret)},${uid},now()+interval '1 hour')`;
      const r = go(
        /^\/product\/[\w-]+$/.test(str("next")) ? str("next") : "/account",
      );
      r.cookies.set("ec", secret, {
        httpOnly: true,
        sameSite: "lax",
        secure: !local,
        maxAge: 3600,
        path: "/",
      });
      return r;
    }
    const u = await user(token);
    if (!u) return go("/account?next=" + encodeURIComponent(back));
    const me = u.id;
    check(await allowed("account:" + me, 100), "Please try again later");
    if (f.get("file") instanceof File)
      check(await allowed("upload:" + me, 25), "Upload limit reached");
    check(/^[a-z]{2,16}$/.test(a));
    if (a === "verify") {
      const gid = val("razorpay_order_id"),
        pid = val("razorpay_payment_id");
      check(
        signature(
          gid + "|" + pid,
          env.RAZORPAY_KEY_SECRET!,
          val("razorpay_signature"),
        ),
      );
      await reconcile(pid, gid);
      return go("/orders");
    }
    const dest = await sql.begin(async (t) => {
      const [actor] =
        await t`select role from customers where id=${me} and exists(select from sessions where token=${hash(token)} and customer=${me} and expires>now()) for share`;
      check(actor);
      const staff = () => authorize(actor.role, a);
      const [s] = await t`select * from settings`;
      if (["checkout", "request", "message", "add", "address"].includes(a)) {
        const [limit] =
          await t`select count(*) n from audit where actor=${me} and event=${a} and created>now()-interval '10 minutes'`;
        check(+limit.n < 30, "Please wait before trying again");
      }
      await t`insert into audit(actor,event,target) values(${me},${a},${/^[\w-]{1,64}$/.test(id) ? id : null})`;
      switch (a) {
        case "address": {
          const pin = val("pin");
          check(/^\d{6}$/.test(pin));
          await t`insert into addresses(owner,address,pin) values(${me},${val("address")},${pin})`;
          return (
            back +
            (back === "/checkout" && str("quote")
              ? "?quote=" + encodeURIComponent(str("quote"))
              : "")
          );
        }
        case "save":
          await t`insert into wishlist values(${me},${id}) on conflict do nothing`;
          return "/account";
        case "unsave":
          await t`delete from wishlist where owner=${me} and product=${id}`;
          return "/account";
        case "message":
          await t`insert into messages(owner,body) values(${me},${val("body")})`;
          return "/contact";
        case "reply":
          staff();
          await t`update messages set reply=${val("reply")} where id=${id}`;
          return back;
        case "add": {
          const [v] =
            await t`select * from variants v join products p on p.id=v.product where v.id=${variant} and active`;
          check(v);
          available(v.stock, num("qty", 1, 999));
          const d = str("layout")
            ? layout.parse(JSON.parse(str("layout")))
            : null;
          if (d)
            check(
              d.category === v.category &&
                d.caption.trim() === str("text") &&
                (d.category === "shirts" || d.view === "Front") &&
                d.base ===
                  (d.view === "Front"
                    ? v.image === "tee"
                      ? "front"
                      : v.image
                    : d.view === "Back"
                      ? "back"
                      : "side"),
            );
          const file = await upload(t, f.get("file"), me, f.get("flat"));
          check(file || str("text"), "Add a photo or message");
          await t`insert into cart(owner,variant,qty,design,file,layout) values(${me},${variant},${num("qty")},${str("location") + " · " + str("text").slice(0, 50)},${file},${d ? t.json(d) : null})`;
          return "/cart";
        }
        case "quantity": {
          const [line] =
            await t`select v.stock from cart c join variants v on v.id=c.variant where c.id=${id} and c.owner=${me}`;
          check(line);
          available(line.stock, num("qty", 1, 999));
          await t`update cart set qty=${num("qty")} where owner=${me} and id=${id}`;
          return "/cart";
        }
        case "remove":
          await t`delete from cart where owner=${me} and id=${id}`;
          return "/cart";
        case "request": {
          const [q] =
            await t`insert into quotes(owner,brief) values(${me},${val("brief")}) returning id`;
          const variants = f.getAll("variant"),
            amounts = f.getAll("qty");
          check(
            variants.length > 0 &&
              variants.length <= 25 &&
              variants.length === amounts.length,
          );
          for (const [i, v] of variants.entries()) {
            const count = Number(amounts[i]);
            check(
              typeof v === "string" &&
                Number.isInteger(count) &&
                count >= 1 &&
                count <= 10000,
            );
            check(
              (
                await t`insert into quote_items(quote,variant,qty) select ${q.id},v.id,${count} from variants v join products p on v.product=p.id where v.id=${v} and active`
              ).count,
            );
          }
          return "/bulk";
        }
        case "offer":
          staff();
          check(
            (
              await t`update quotes set status='Offered',deposit=${num("deposit", 1, 100)} where id=${id} and status='Requested'`
            ).count,
          );
          for (const [i, line] of (
            await t`select * from quote_items where quote=${id} order by variant`
          ).entries())
            await t`update quote_items set price=${num(i ? "price" + i : "price", 1)} where quote=${id} and variant=${line.variant}`;
          return back;
        case "checkout": {
          const [address] =
            await t`select * from addresses where owner=${me} and id=${val("address")}`;
          check(
            address &&
              s.pins
                .split(",")
                .some(
                  (p: string) => p.trim() && address.pin.startsWith(p.trim()),
                ),
            "PIN outside configured service area",
          );
          const q = str("quote");
          const [quote] = q
            ? await t`select * from quotes where id=${q} and owner=${me} and status='Offered' for update`
            : [];
          check(!q || quote);
          if (
            (await t`select 1 from orders where id=${id} and owner=${me}`)
              .length
          )
            return "/orders";
          const lines = q
            ? await t`select i.*,q.brief design,null file from quote_items i join quotes q on q.id=i.quote where quote=${q} order by variant`
            : await t`select * from cart where owner=${me} order by variant for update`;
          check(lines.length, "Cart already processed or empty");
          let subtotal = 0;
          for (const l of lines) {
            const [v] =
              await t`select v.*,p.name from variants v join products p on p.id=v.product where v.id=${l.variant} and active for update of v`;
            check(v);
            available(v.stock, l.qty);
            await t`update variants set stock=stock-${l.qty} where id=${l.variant}`;
            l.name = v.name + " · " + v.label;
            l.price = q
              ? l.price
              : unit(
                  {
                    price: v.price,
                    reduction: v.reduction,
                    threshold: v.threshold,
                  },
                  l.qty,
                );
            l.purchase = v.purchase;
            subtotal += l.price * l.qty;
          }
          const costs = price(
            subtotal,
            s as Parameters<typeof price>[1],
            quote?.deposit,
          );
          check(
            costs.total === num("total", 1, 2147483647),
            "Prices changed. Review your order.",
          );
          await t`insert into orders ${t({ id, owner: me, quote: q || null, expires: new Date(Date.now() + s.expiry * 60000), seller: s.brand + " · " + s.business, address: address.address + " " + address.pin, ...costs })}`;
          for (const l of lines) {
            await t`insert into order_items(sale,variant,name,qty,price,design,file,layout,purchase) values(${id},${l.variant},${l.name},${l.qty},${l.price},${l.design},${l.file},${l.layout ? t.json(l.layout) : null},${l.purchase})`;
            await t`insert into movements(variant,delta,sale) values(${l.variant},${-l.qty},${id})`;
            if (!q) await t`delete from cart where id=${l.id}`;
          }
          if (q) await t`update quotes set status='Accepted' where id=${q}`;
          return "/orders?order=" + id;
        }
        case "brand": {
          staff();
          check(!str("whatsapp") || /^\d{10,15}$/.test(str("whatsapp")));
          const logo = await media(t, f.get("file"), s.logo);
          await t`update settings set brand=${val("brand")},logo=${logo},whatsapp=${str("whatsapp")},contact=${str("contact")},business=${str("business")}`;
          return back;
        }
        case "deleteimage":
          staff();
          check(
            (
              await t`delete from media where id=${id} and not exists(select from products where image=${id}) and not exists(select from settings where logo=${id}) and not exists(select from cart where layout->>'base'=${id}) and not exists(select from order_items where layout->>'base'=${id})`
            ).count,
            "This image is in use",
          );
          await removeObject("catalogue", id + ".webp");
          return back;
        case "settings":
          staff();
          check(
            /^\d{1,6}(?:,\s*\d{1,6})*$/.test(val("pins")),
            "Enter PIN prefixes separated by commas",
          );
          await t`update settings set expiry=${num("expiry", 15, 1440)},pins=${val("pins")},tax=${num("tax", 0, 10000)},shipping=${num("shipping")},discount=${num("discount", 0, 9999)},deposit=${num("deposit", 1, 100)},policy=${val("policy")},cancel=${!!str("cancel")}`;
          return back;
        case "suspend":
          staff();
          check(id !== me);
          await t`delete from sessions where customer=${id}`;
          return back;
        case "staff":
          staff();
          check(me !== id);
          await t`delete from sessions where customer=${id}`;
          await t`update customers set role=${val("role")} where id=${id}`;
          return back;
        case "supplier":
          staff();
          if (id)
            await t`update suppliers set name=${val("name")},contact=${val("contact")} where id=${id}`;
          else
            await t`insert into suppliers(name,contact) values(${val("name")},${val("contact")})`;
          return back;
        case "product": {
          staff();
          check(/^[a-z0-9-]+$/.test(id));
          const photo = await media(t, f.get("file"), str("image"));
          await t`insert into products values(${id},${val("category")},${val("name")},${photo},${val("description")},${val("occasions")},${!!str("active")}) on conflict(id) do update set name=excluded.name,image=excluded.image,description=excluded.description,category=excluded.category,occasions=excluded.occasions,active=excluded.active`;
          return back;
        }
        case "variant": {
          staff();
          const [old] =
            await t`select * from variants where id=${id} for update`;
          if (old)
            check(
              old.stock === num("previous") && old.product === val("product"),
              "Stock or product changed. Refresh before saving.",
            );
          await t`insert into variants(id,product,label,price,stock) values(${id},${val("product")},${val("label")},${num("price", 1)},${num("stock")}) on conflict(id) do update set price=excluded.price,stock=excluded.stock,label=excluded.label`;
          await t`update variants set threshold=${num("threshold")},reduction=${num("reduction", 0, 9900)},purchase=${num("purchase")} where id=${id}`;
          await t`insert into movements(variant,delta) values(${id},${num("stock") - (old?.stock || 0)})`;
          return back;
        }
      }
      const [o] = await t`select * from orders where id=${id} for update`;
      check(o);
      if (["start", "qc", "ship", "proof", "decide"].includes(a))
        check(!o.refund_state, "Refund review in progress");
      const owner = () => check(o.owner === me);
      switch (a) {
        case "pay": {
          owner();
          check(
            o.production !== "Cancelled" && o.paid < o.total && !o.refund_state,
          );
          check(
            o.paid || !o.expires || o.expires > new Date(),
            "Reservation expired",
          );
          check(
            (str("stage") || "initial") === (o.paid ? "balance" : "initial"),
            "Payment stage has changed. Review your order.",
          );
          const amount = o.paid ? o.total - o.paid : o.due;
          const ref = id.replaceAll("-", "") + (o.paid ? "b" : "a");
          const [prev] = await t`select * from payments where id=${ref}`;
          if (!prev) {
            const remote = local
              ? "test" + ref
              : await gateway("orders", {
                  amount,
                  currency: "INR",
                  receipt: ref,
                });
            if (!local)
              check(
                remote.amount === amount &&
                  remote.currency === "INR" &&
                  remote.receipt === ref &&
                  /^order_\w+$/.test(remote.id),
              );
            const gid = local ? remote : remote.id;
            await t`insert into payments(id,sale,amount,gateway) values(${ref},${id},${amount},${gid})`;
            if (local) await capture(t, gid, ref, amount, "INR");
          }
          return "/orders?order=" + id;
        }
        case "decide": {
          owner();
          check(o.proof === "Review");
          const [p] =
            await t`select * from proofs where sale=${id} order by version desc limit 1`;
          current(p.id, val("proof"));
          const decision = val("decision");
          check(["Approved", "Revision"].includes(decision));
          await t`insert into approvals(proof,owner,decision,note) values(${p.id},${me},${decision},${decision === "Revision" ? val("note") : ""})`;
          await t`update orders set proof=${decision} where id=${id}`;
          break;
        }
        case "requestrefund":
          owner();
          check(
            o.paid > 0 &&
              !o.refund_state &&
              o.production !== "Cancelled" &&
              o.shipment === "Delivered",
          );
          await t`update orders set refund_reason=${val("reason")},refund_state='Requested' where id=${id}`;
          break;
        case "cancel": {
          if (actor.role === "customer") {
            owner();
            check(s.cancel);
          }
          await release(t, id);
          break;
        }
        default:
          staff();
          switch (a) {
            case "reject":
              check(
                o.refund_state === "Requested" && o.production !== "Cancelled",
              );
              await t`update orders set refund_state='Declined' where id=${id}`;
              break;
            case "refund":
              check(["Requested", "Failed"].includes(o.refund_state));
              await t`update orders set payment='Refund pending',refund_state='Approved' where id=${id}`;
              break;
            case "waste":
              check(o.production === "Printing");
              await t`update jobs set waste=${num("waste")},units=${num("units")} where sale=${id}`;
              break;
            case "proof": {
              check(
                o.paid >= o.due &&
                  o.production === "Pending" &&
                  ["Waiting", "Revision"].includes(o.proof),
              );
              const file = await upload(t, f.get("file"), o.owner);
              check(file);
              await t`insert into proofs(sale,file,version) select ${id},${file},count(*)+1 from proofs where sale=${id}`;
              await t`update orders set proof='Review' where id=${id}`;
              break;
            }
            case "start":
              check(canStart(o as Parameters<typeof canStart>[0]));
              await t`insert into jobs(sale,supplier,cost) values(${id},${str("supplier") || null},${num("cost")})`;
              await t`update orders set production='Printing' where id=${id}`;
              break;
            case "qc":
              check(o.production === "Printing");
              await t`update orders set production='QC passed' where id=${id}`;
              break;
            case "ship":
              check(
                o.production === "QC passed" &&
                  o.paid === o.total &&
                  o.shipment === "Pending",
              );
              await t`insert into shipments values(${id},${val("carrier")},${val("tracking")})`;
              await t`update orders set shipment='Dispatched' where id=${id}`;
              break;
            case "deliver":
              check(o.shipment === "Dispatched");
              await t`update orders set shipment='Delivered' where id=${id}`;
              break;
            default:
              check(false);
          }
      }
      return back;
    });
    return go(
      dest +
        (dest.includes("?") ? "&" : "?") +
        "notice=" +
        encodeURIComponent(
          a === "refund"
            ? "Refund approved and queued"
            : a === "add"
              ? "Added to cart"
              : a === "checkout"
                ? "Order placed"
                : a === "pay"
                  ? local
                    ? "Test payment received"
                    : "Payment ready"
                  : "Changes saved",
        ),
    );
  } catch (e) {
    return go(
      back +
        "?error=" +
        encodeURIComponent(
          e instanceof InputError
            ? e.message
            : "Could not save. Check your details and try again.",
        ),
    );
  }
}
