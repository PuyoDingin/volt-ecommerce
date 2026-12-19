import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const users = JSON.parse(process.env.VOLT_TEST);
const lot = Number(process.env.VOLT_LOT);
assert.ok(
  Number.isSafeInteger(lot) &&
    lot > 0 &&
    users.length === 2 &&
    users[0].email !== users[1].email,
);
const root = "http://localhost:3000/#/";
const browser = await chromium.launch({ channel: "chrome" });
const dir = ".local/auction-" + lot;
mkdirSync(dir, { recursive: true });
const pages = [];
const button = (p, name) => p.getByRole("button", { name, exact: true });
const snap = (p, n) =>
  p.screenshot({ path: dir + "/" + n + ".png", fullPage: true });
try {
  const frames = [0, 0];
  await Promise.all(
    users.map(async (u, i) => {
      const p = (pages[i] = await browser.newPage({
        viewport: { width: 1220, height: 860 },
        deviceScaleFactor: 0.8,
      }));
      p.setDefaultTimeout(15000);
      p.on("websocket", (ws) =>
        ws.on("framereceived", ({ payload }) => {
          if (
            String(payload).includes("postgres_changes") &&
            String(payload).includes("auctions")
          )
            frames[i]++;
        }),
      );
      p.on("pageerror", (e) => console.log("UI", e.message));
      await p.goto(root + "akun");
      await p.locator("[name=email]").fill(u.email);
      await p.locator("[name=password]").fill(u.pw);
      await button(p, "Masuk").click();
      await p.getByText("Pesanan saya", { exact: true }).waitFor();
      await p.goto(root + "bid/" + lot);
      await button(p, "Pasang penawaran").waitFor();
      await p
        .getByText("VOLT QA 2 akun · unit simulasi", { exact: true })
        .waitFor();
      await p.getByText("Rp500.000", { exact: true }).waitFor();
      console.log("Buyer", i + 1, "ready");
    }),
  );
  const [a, b] = pages;
  await a.waitForTimeout(1500);
  for (const [i, amount] of [
    [0, "Rp550.000"],
    [1, "Rp600.000"],
    [0, "Rp650.000"],
    [1, "Rp700.000"],
  ]) {
    const bidder = pages[i],
      other = pages[1 - i],
      old = frames[1 - i];
    const start = Date.now();
    await button(bidder, "Pasang penawaran").click();
    await Promise.all([
      button(bidder, "Kamu memimpin").waitFor(),
      other
        .locator("h2")
        .getByText(amount, { exact: true })
        .or(other.locator("h2").filter({ hasText: amount }))
        .first()
        .waitFor(),
    ]);
    console.log(
      "buyer",
      i + 1,
      amount,
      "other screen",
      Date.now() - start,
      "ms, realtime messages",
      frames[1 - i] - old,
    );
  }
  assert.ok(
    frames.every((n) => n >= 4),
    "Missing Realtime events",
  );
  await Promise.all([snap(a, "buyer-a"), snap(b, "buyer-b")]);
  console.log("Awaiting expiry", frames);
  const win = b.getByRole("link", { name: /Kamu menang/ });
  await win.waitFor({ timeout: 190000 });
  await a.getByText("Lelang berakhir", { exact: true }).waitFor();
  assert.equal(await a.getByRole("link", { name: /Kamu menang/ }).count(), 0);
  await snap(b, "winner");
  console.log("winner B");
  async function rejectCheckout(p) {
    await p.goto(root + "checkout/" + lot);
    await p.locator("textarea").fill("VOLT QA alamat contoh untuk tes");
    const response = p.waitForResponse(
      (r) =>
        r.url().includes("/rpc/checkout") && r.request().method() === "POST",
    );
    await button(p, "Buat pesanan").click();
    const r = await response;
    assert.equal(r.ok(), false);
    assert.match((await r.json()).message, /Checkout lelang tidak tersedia/);
  }
  await rejectCheckout(a);
  console.log("loser rejected");
  await win.click();
  await b.locator("textarea").fill("VOLT QA alamat contoh untuk tes");
  await button(b, "Buat pesanan").click();
  await b.getByText("Pembayaran simulasi", { exact: true }).waitFor();
  console.log("order", b.url());
  await button(b, "Simulasikan pembayaran berhasil").click();
  await b.getByText("Pembayaran berhasil", { exact: true }).waitFor();
  await snap(b, "paid");
  await b.getByText("Lihat riwayat pesanan").click();
  await b.getByText(/#\d+ · Dibayar/).waitFor();
  await snap(b, "receipt");
  await rejectCheckout(b);
  console.log("payment success and duplicate rejected");
} catch (e) {
  for (const [i, p] of pages.entries())
    if (p) {
      console.log(
        i,
        p.url(),
        (
          await p
            .locator("main")
            .innerText({ timeout: 1000 })
            .catch(() => "")
        )
          .replace(/\S+@\S+/g, "[email]")
          .slice(0, 380),
      );
      await snap(p, "error" + i);
    }
  console.error(e.message.slice(0, 280));
  process.exitCode = 1;
} finally {
  await browser.close();
}
