import { mkdirSync } from "node:fs";
mkdirSync(".local", { recursive: true });
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 0.6,
  });
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 120));
  });
  await page.goto("http://localhost:3000/");
  await page.locator(".cover").waitFor();
  await page.evaluate(() => document.fonts.ready);
  console.log((await page.innerText("body")).slice(0, 280));
  await page.screenshot({ path: ".local/home.png" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const url of [
      "",
      "katalog",
      "lelang",
      "bid/1",
      "akun",
      "daftar",
      "keranjang",
    ]) {
      await page.goto("http://localhost:3000/#/" + url);
      await page.waitForTimeout(320);
      if (
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth > innerWidth ||
            !document.querySelector("h1,h2"),
        )
      )
        throw Error(url);
      console.log(
        width,
        url,
        await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelector("h1,h2")?.innerText,
        ]),
      );
      if (width === 390 && !url)
        await page.screenshot({ path: ".local/mobile.png" });
    }
  }
} finally {
  await b.close();
}
