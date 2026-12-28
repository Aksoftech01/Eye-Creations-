import sharp from "sharp";
import { randomUUID } from "crypto";
import { mkdir, writeFile, rm } from "fs/promises";
import { local, supa, Tx } from "./db";
import { check } from "./rules";
async function put(bucket: string, path: string, data: Buffer) {
  if (local) {
    await mkdir(".private", { recursive: true });
    await writeFile(".private/" + path, data, { mode: 0o600 });
  } else
    check(
      !(
        await supa(true)
          .storage.from(bucket)
          .upload(path, data, {
            contentType:
              bucket === "originals"
                ? "application/octet-stream"
                : "image/webp",
          })
      ).error,
      "Storage unavailable",
    );
}
async function decode(file: File, size: number) {
  check(file.size > 0 && file.size <= 5242880, "Maximum size is 5 MB");
  const b = Buffer.from(await file.arrayBuffer());
  check(
    (file.type === "image/jpeg" &&
      b.length > 4 &&
      b.readUInt16BE() === 65496) ||
      (file.type === "image/png" &&
        b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"),
    "Use a JPEG or PNG image",
  );
  const image = sharp(b, { limitInputPixels: 24000000, failOn: "warning" });
  const { width, height, pages } = await image.metadata();
  check(
    width >= 64 &&
      height >= 64 &&
      width <= 12000 &&
      height <= 12000 &&
      (!pages || pages === 1),
    "Choose a single image of at least 64 × 64 pixels, up to 24 megapixels",
  );
  const preview = await image
    .rotate()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
  return { b, width, height, preview };
}
export async function upload(
  t: Tx,
  file: FormDataEntryValue | null,
  owner: string,
  flat?: FormDataEntryValue | null,
) {
  if (!(file instanceof File) || !file.size) return null;
  const pdf = file.type === "application/pdf";
  check(
    file.size <= 5242880 && (!pdf || flat instanceof File),
    "Choose a single-page PDF and wait for the preview",
  );
  const { b, width, height, preview } = await decode(
    pdf ? (flat as File) : file,
    1400,
  );
  const raw = pdf ? Buffer.from(await file.arrayBuffer()) : b;
  if (pdf)
    check(
      raw.subarray(0, 5).toString() === "%PDF-" &&
        raw.subarray(-1024).includes("%%EOF") &&
        !/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|Encrypt)\b/i.test(
          raw.toString("latin1"),
        ),
      "Unsupported PDF features",
    );
  const id = randomUUID(),
    path = id + ".webp",
    original =
      id + (pdf ? ".pdf" : file.type === "image/png" ? ".png" : ".jpg");
  await put("originals", original, raw);
  await put("artwork", path, preview);
  await t`insert into artwork(id,owner,path,original,width,height) values(${id},${owner},${path},${original},${width},${height})`;
  return id;
}
export async function media(
  t: Tx,
  file: FormDataEntryValue | null,
  fallback: string,
) {
  if (!(file instanceof File) || !file.size) {
    check(
      /^[a-z0-9-]+$/.test(fallback),
      "Upload a product image or select an existing image",
    );
    return fallback;
  }
  const { preview } = await decode(file, 1600);
  const id = "media-" + randomUUID();
  await put("catalogue", id + ".webp", preview);
  await t`insert into media(id) values(${id})`;
  return id;
}
export async function removeObject(bucket: string, path: string) {
  if (local) await rm(".private/" + path, { force: true });
  else check(!(await supa(true).storage.from(bucket).remove([path])).error);
}
