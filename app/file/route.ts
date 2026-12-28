import { NextRequest } from "next/server";
import { readFile } from "fs/promises";
import { sql, user, local, supa } from "../../lib/db";
export async function GET(req: NextRequest) {
  const u = await user(req.cookies.get("ec")?.value || "");
  const [f] = u
    ? await sql`select path,original from artwork where id::text=${req.nextUrl.searchParams.get("id")} and (owner=${u.id} or ${u.role}!='customer')`
    : [];
  if (!f) return new Response(null, { status: 404 });
  if (req.nextUrl.searchParams.has("original")) {
    if (!f.original) return new Response(null, { status: 404 });
    const data = local
      ? await readFile(".private/" + f.original)
      : (await supa(true).storage.from("originals").download(f.original)).data;
    if (!data) return new Response(null, { status: 404 });
    return new Response(data instanceof Blob ? data : new Uint8Array(data), {
      headers: {
        "Content-Disposition":
          'attachment; filename="artwork.' + f.original.split(".").pop() + '"',
        "Content-Type": "application/octet-stream",
        "Cache-Control": "private,no-store",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  }
  if (local)
    return new Response(new Uint8Array(await readFile(".private/" + f.path)), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private,no-store",
      },
    });
  const { data } = await supa(true)
    .storage.from("artwork")
    .createSignedUrl(f.path, 60);
  return data
    ? new Response(null, {
        status: 302,
        headers: { Location: data.signedUrl, "Cache-Control": "no-store" },
      })
    : new Response(null, { status: 404 });
}
