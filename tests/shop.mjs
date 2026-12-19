import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { buyer, manager, product } = JSON.parse(process.env.VOLT_SHOP_TEST);
assert.ok(
  [buyer, manager].every((u) =>
    /^volt-shop-[a-f0-9-]+@example\.invalid$/.test(u.email),
  ) && buyer.email !== manager.email,
);
const base = "http://localhost:3000/#/";
const browser = await chromium.launch({ channel: "chrome" });
const folder = ".local/shop-" + product;
mkdirSync(folder, { recursive: true });
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const see = (p, t) => p.getByText(t, { exact: true }).first().waitFor();
const snap = (p, n) =>
  p.screenshot({ path: folder + "/" + n + ".png", fullPage: true });
async function login(u) {
  const p = await browser.newPage({
    viewport: { width: 1320, height: 860 },
    deviceScaleFactor: 0.85,
  });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => console.error("UI", e.message));
  await p.goto(base + "akun");
  await p.locator("[name=email]").fill(u.email);
  await p.locator("[name=password]").fill(u.pw);
  await btn(p, "Masuk").click();
  await see(p, "Pesanan saya");
  return p;
}
try {
  const [p, admin] = await Promise.all([login(buyer), login(manager)]);
  assert.equal(await p.getByText("Dashboard admin").count(), 0);
  await admin.getByText("Dashboard admin").click();
  await see(admin, "Kelola pesanan");
  console.log("Buyer and admin signed in");
  await p.goto(base + "produk/" + product);
  await see(p, "VOLT QA · Headphone");
  await btn(p, "Hitam QA").click();
  await btn(p, "Tambah ke keranjang").click();
  await see(p, "Keranjang diperbarui");
  await p.getByRole("link", { name: "Keranjang", exact: true }).click();
  await see(p, "Hitam QA · Rp275.000");
  await see(p, "Rp295.000");
  await btn(p, "+").click();
  await see(p, "Rp550.000");
  await p.reload();
  await see(p, "Gratis");
  await see(p, "Rp550.000");
  await snap(p, "cart");
  console.log("Cart: 1 + fee 295000, 2 free shipping 550000, persisted");
  await btn(p, "Checkout").click();
  await p
    .locator("textarea")
    .fill("VOLT QA · 0800000000 · Jalan Simulasi 12, Depok");
  await see(p, "Rp550.000");
  await snap(p, "checkout");
  await btn(p, "Buat pesanan").click();
  await see(p, "Pembayaran simulasi");
  const id = Number(p.url().split("/").pop());
  assert.ok(id > 0);
  console.log("Order", id);
  const card = (page, status) =>
    page
      .locator(".line.stack")
      .filter({ hasText: "#" + id + " · " + status })
      .filter({ hasText: "2 × VOLT QA · Headphone · Hitam QA" });
  const pending = card(admin, "Menunggu pembayaran");
  await pending.waitFor();
  assert.equal(await pending.getByRole("button").count(), 0);
  await btn(p, "Transfer bank").click();
  await btn(p, "Simulasikan pembayaran berhasil").click();
  await see(p, "Pembayaran berhasil");
  await snap(p, "paid");
  await p.getByText("Lihat riwayat pesanan").click();
  await p.getByRole("link", { name: "Keranjang", exact: true }).click();
  await see(p, "Keranjangmu masih kosong.");
  await p.getByRole("link", { name: "Akun", exact: true }).click();
  console.log("Payment OK, cart cleared");
  let current = "Dibayar";
  for (const next of ["Dikemas", "Dikirim", "Selesai"]) {
    const row = card(admin, current);
    await row.waitFor();
    await card(p, current).waitFor();
    assert.match(await row.innerText(), /Transfer bank/);
    console.log("Both screens", current);
    await btn(row, "Tandai " + next.toLowerCase()).click();
    await card(p, next).waitFor();
    current = next;
  }
  const done = card(admin, "Selesai");
  await done.waitFor();
  assert.equal(await done.getByRole("button").count(), 0);
  await done.screenshot({ path: folder + "/admin.png" });
  await p.reload();
  await card(p, "Selesai").waitFor();
  await card(p, "Selesai").screenshot({ path: folder + "/buyer.png" });
  console.log("Both screens Selesai, persisted. Evidence", folder);
} catch (e) {
  console.error(e.message.slice(0, 400));
  for (const c of browser.contexts()) {
    const p = c.pages()[0];
    if (p)
      console.log(p.url(), await p.locator("[role=status]").allTextContents());
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
