import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const base = "http://127.0.0.1:" + (process.env.TEST_PORT || "3000");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
page.setDefaultTimeout(9000);
const go = async (path) => {
  await page.goto(base + path, { waitUntil: "networkidle" });
};
const fill = (n, v) =>
  page
    .locator("[name=" + n + "]")
    .first()
    .fill(v);
const click = async (name) => {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.waitForLoadState("networkidle");
  if (page.url().includes("error=")) throw Error(page.url());
};
const login = async (email, register = false) => {
  await go("/account");
  await fill("email", email);
  await fill("password", process.env.TEST_PASSWORD);
  await click(register ? "Create account" : "Sign in");
};
const logout = async () => {
  await go("/account");
  await click("Sign out");
};
const email = Date.now() + "@example.test";
try {
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 1050 });
    for (const path of ["/", "/product/tee", "/shop"]) {
      await go(path);
      await page.screenshot({
        path: "/tmp/" + width + (path.split("/")[1] || "home") + ".png",
        fullPage: true,
      });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        path,
      );
    }
  }
  console.log("responsive screens");
  await login(email, true);
  await go("/admin");
  assert.match(page.url(), /denied/);
  await go("/product/tee");
  await fill("text", "Sample design");
  await page.locator("input[name=file]").setInputFiles({
    name: "art.png",
    mimeType: "image/png",
    buffer: await sharp("public/mug.webp").png().toBuffer(),
  });
  await click("Add to Cart");
  const art = await page.getByText("View image ↗").first().getAttribute("href");
  assert.equal((await page.request.get(base + art)).status(), 200);
  await go("/checkout");
  await fill("address", "Local test");
  await fill("pin", "110001");
  await click("Save address");
  await click("Place order · due ₹398");
  await click("Simulate payment ₹398");
  await go("/bulk");
  await fill("qty", "5");
  await page.getByText("Add product", { exact: true }).click();
  await page.locator("[name=qty]").nth(1).fill("2");
  await fill("brief", "Test batch");
  await click("Request quote");
  await logout();
  assert.equal((await page.request.get(base + art)).status(), 404);
  console.log("customer checkout and artwork access");
  await login("manager@example.test");
  await go("/admin/Quotes");
  await fill("price", "20000");
  await fill("price1", "10000");
  await click("Send quote");
  await go("/admin/Orders");
  const send = async () => {
    await page
      .locator("input[name=file]")
      .first()
      .setInputFiles({
        name: "proof.png",
        mimeType: "image/png",
        buffer: await sharp("public/tee.webp").png().toBuffer(),
      });
    await click("Send proof");
  };
  await send();
  await logout();
  await login(email);
  await go("/orders");
  await fill("note", "Please reposition");
  await click("Request revision");
  await logout();
  await login("manager@example.test");
  await go("/admin/Orders");
  await send();
  await logout();
  await login(email);
  await go("/orders");
  await click("Approve current proof");
  await logout();
  await login("manager@example.test");
  await go("/admin/Orders");
  await fill("cost", "12000");
  await click("Start production");
  await fill("units", "1");
  await fill("waste", "500");
  await click("Save wastage");
  await click("Confirm QC passed");
  await fill("carrier", "Manual");
  await fill("tracking", "TEST");
  await click("Dispatch");
  await click("Confirm delivery");
  await logout();
  console.log("proof and production lifecycle");
  await login(email);
  await go("/bulk");
  await page.getByText("Review & accept").click();
  await click("Accept quote · due ₹624.5");
  await click("Simulate payment ₹624.5");
  await click("Simulate payment ₹624.5");
  assert.ok((await page.locator("body").innerText()).includes("Delivered"));
  console.log("bulk balance complete");
  await fill("reason", "Local test");
  await click("Request full refund");
  await logout();
  await login("manager@example.test");
  await go("/admin/Orders");
  await click("Approve full refund ₹398");
  await logout();
  console.log(
    "Delivered order customer request and manager refund approval passed",
  );
} catch (e) {
  console.log(
    page.url(),
    (await page.locator("body").innerText()).slice(0, 700),
  );
  throw e;
} finally {
  await browser.close();
}
