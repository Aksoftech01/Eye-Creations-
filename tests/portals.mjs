import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage();
p.setDefaultTimeout(12000);
const base = "http://127.0.0.1:" + process.env.TEST_PORT;
async function go(path) {
  await p.goto(base + path, { waitUntil: "load" });
  await p.locator("header").waitFor();
  assert.doesNotMatch(await p.locator("body").innerText(), /Unable to load/);
}
async function click(label) {
  await p.getByRole("button", { name: label, exact: true }).first().click();
  await p.waitForLoadState("load");
  assert.ok(!p.url().includes("error="), p.url());
}
async function login(admin) {
  await go("/account");
  await p
    .locator("[name=email]")
    .fill(admin ? "manager@example.test" : Date.now() + "@example.test");
  await p.locator("[name=password]").fill(process.env.TEST_PASSWORD);
  await click(admin ? "Sign in" : "Create account");
}
const overflow = [];
async function layouts(paths) {
  for (const path of paths) {
    await go(path);
    for (const width of [390, 820, 1440]) {
      await p.setViewportSize({ width, height: 980 });
      await p.evaluate(() => document.fonts.ready);
      const extra = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (extra > 1) overflow.push([path, width, extra]);
      if (
        [
          "/admin/Orders",
          "/cart",
          "/checkout",
          "/account",
          "/admin/Stock",
        ].includes(path) &&
        width === 390
      )
        await p.screenshot({
          path: "/tmp/page-" + path.split("/").pop() + ".jpg",
        });
    }
  }
}
try {
  const pdf = await p.pdf({ width: "6in", height: "6in" });
  await login(false);
  for (const id of ["tee", "mug", "frame", "cushion"]) {
    await go("/product/" + id);
    await p.locator("input[name=text]").fill("Artwork");
    await p.getByText("Text font").locator("select").selectOption("Georgia");
    await p.locator("input[type=color]").fill("#004422");
    await p.locator("input[type=range]").last().press("ArrowRight");
    assert.equal(await p.locator(".printarea span").innerText(), "Artwork");
    if (id === "tee")
      await p.locator("select[name=location]").selectOption("Back");
  }
  await p
    .locator("input[name=file]")
    .setInputFiles({
      name: "sample.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
  await p.getByText(/flattened preview/).waitFor();
  await click("Add to Cart");
  assert.ok(p.url().includes("/cart"));
  const url = await p.locator('a[href^="/file"]').first().getAttribute("href");
  const orig = await p.request.get(base + url + "&original=1");
  assert.ok((await orig.body()).equals(pdf));
  assert.match(orig.headers()["content-disposition"], /attachment/);
  assert.equal((await p.request.get(base + "/export")).status(), 403);
  console.log(
    "All four editors, PDF preview, byte-identical private original and export denial passed",
  );
  await layouts([
    "/account",
    "/cart",
    "/checkout",
    "/orders",
    "/bulk",
    "/contact",
    "/faq",
    "/policies",
    "/category/mugs",
    "/occasion/Wedding",
  ]);
  await go("/account");
  await click("Sign out");
  await login(true);
  await layouts(
    [
      "Dashboard",
      "Catalogue",
      "Stock",
      "Staff",
      "Orders",
      "Reports",
      "Suppliers",
      "Settings",
      "Quotes",
      "Messages",
    ].map((n) => "/admin/" + n),
  );
  await go("/admin/Catalogue");
  const form = p.locator("details").filter({ hasText: "Add new" }).first();
  await form.locator("summary").click();
  const id = "upload-" + Date.now();
  for (const [name, value] of Object.entries({
    id,
    name: "Photo gift",
    description: "Preview product",
    occasions: "Birthday",
  }))
    await form.locator("[name=" + name + "]").fill(value);
  await form
    .locator("input[name=file]")
    .setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: await sharp("public/frame.webp").png().toBuffer(),
    });
  await form.getByText("Save", { exact: true }).click();
  await p.waitForLoadState("load");
  assert.ok(!p.url().includes("error="));
  const path = await p
    .locator('img[alt="Photo gift"]')
    .first()
    .getAttribute("src");
  assert.equal((await p.request.get(base + path)).status(), 200);
  assert.equal((await p.request.get(base + "/export")).status(), 200);
  console.log(
    "Manager catalogue image upload, public image read and CSV export passed",
  );
  console.log("Horizontal overflow", overflow);
  assert.deepEqual(overflow, []);
} catch (e) {
  console.log(p.url(), (await p.locator("body").innerText()).slice(0, 520));
  throw e;
} finally {
  await browser.close();
}
