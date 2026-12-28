import { local, sql, supa } from "../../../lib/db";
import { readFile } from "fs/promises";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (
    !/^media-[a-f0-9-]{36}$/.test(id) ||
    !(await sql`select id from media where id=${id}`).length
  )
    return new Response(null, { status: 404 });
  if (local)
    return new Response(
      new Uint8Array(await readFile(".private/" + id + ".webp")),
      {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "public,max-age=86400",
        },
      },
    );
  return Response.redirect(
    supa()
      .storage.from("catalogue")
      .getPublicUrl(id + ".webp").data.publicUrl,
    302,
  );
}
