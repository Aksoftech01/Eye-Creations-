import { sql, local, password } from "../lib/db";
import { readFileSync, writeFileSync } from "fs";
async function setup() {
  if (!local) throw Error();
  await sql.unsafe(
    "create role anon; create role authenticated; create schema auth; create function auth.uid() returns uuid language sql as 'select null::uuid';",
  );
  await sql.unsafe(readFileSync("supabase/migrations/001_shop.sql", "utf8"));
  await sql.unsafe(
    readFileSync("supabase/migrations/003_operations.sql", "utf8"),
  );
  await sql.unsafe(
    readFileSync("supabase/migrations/004_wishlist.sql", "utf8"),
  );
  await sql.unsafe(
    readFileSync("supabase/migrations/005_readiness.sql", "utf8"),
  );
  await sql`update settings set pins='110,201,122',shipping=4900,cancel=true`;
  for (const [id, name, cat, price, tags] of [
    [
      "tee",
      "Custom Printed T-Shirt",
      "shirts",
      349,
      "Birthday Corporate Festival",
    ],
    ["mug", "Photo Mug", "mugs", 199, "Anniversary Birthday Corporate"],
    [
      "frame",
      "Collage Photo Frame",
      "frames",
      799,
      "Wedding Anniversary Festival",
    ],
    [
      "cushion",
      "Personalized Cushion",
      "gifts",
      299,
      "Birthday Anniversary Wedding",
    ],
  ] as const) {
    await sql`insert into products values(${id},${cat},${name},${id},'Add a photo, logo or message to create a personal gift.',${tags},true)`;
    for (const label of id === "tee"
      ? [
          "White",
          "Black",
          "Navy",
          "Red",
          "Orange",
          "SkyBlue",
          "Pink",
          "Silver",
          "Green",
        ].flatMap((c) => ["S", "M", "L", "XL", "XXL"].map((s) => c + " / " + s))
      : ["Standard"]) {
      await sql`insert into variants values(${id + label.replace(/[^a-z]/gi, "")},${id},${label},${price * 100},200)`;
    }
  }
  await sql`insert into customers values(gen_random_uuid(),'manager@example.test',${password(process.env.TEST_PASSWORD!)},'manager')`;
  const columns =
    await sql`select table_name,column_name,data_type,is_nullable from information_schema.columns where table_schema='public'`;
  const types = Array.from(new Set(columns.map((c) => c.table_name)))
    .map(
      (t) =>
        t +
        ":{" +
        columns
          .filter((c) => c.table_name === t)
          .map(
            (c) =>
              c.column_name +
              ":" +
              (c.data_type === "jsonb"
                ? "unknown"
                : c.data_type === "bigint"
                  ? "string"
                  : c.data_type.includes("int")
                    ? "number"
                    : c.data_type === "boolean"
                      ? "boolean"
                      : c.data_type.includes("timestamp")
                        ? "Date"
                        : "string") +
              (c.is_nullable === "YES" ? "|null" : ""),
          )
          .join(";") +
        "}",
    )
    .join("\n");
  writeFileSync(
    "lib/database.types.ts",
    "export interface Tables {\n" + types + "\n}",
  );
  await sql.end();
}
setup();
