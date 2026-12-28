import { sql, env } from "../lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  if (!env.SITE_URL) return [];
  const products =
    await sql`select id from products p where active and exists(select from variants where product=p.id)`;
  return [
    "",
    "shop",
    "faq",
    "bulk",
    "contact",
    "policies",
    "occasions",
    ...["shirts", "mugs", "frames", "gifts"].map((x) => "category/" + x),
    ...products.map((p) => "product/" + p.id),
  ].map((x) => ({ url: new URL("/" + x, env.SITE_URL).href }));
}
