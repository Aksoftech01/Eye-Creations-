export const dynamic = "force-dynamic";
export default function robots() {
  const url = process.env.SITE_URL;
  return {
    rules: {
      userAgent: "*",
      disallow: url
        ? [
            "/admin",
            "/orders",
            "/file",
            "/invoice",
            "/cart",
            "/account",
            "/checkout",
            "/action",
            "/export",
            "/webhook",
          ]
        : ["/"],
    },
    sitemap: url ? new URL("/sitemap.xml", url).href : undefined,
  };
}
