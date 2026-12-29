import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { app } from "./server.ts";
import express from "express";
app.use(express.static("dist"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const addr = server.address();
if (!addr || typeof addr === "string") throw Error();
const url = "http://127.0.0.1:" + addr.port;
try {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 940 },
    });
    page.setDefaultTimeout(7000);
    const errors: string[] = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const see = (s: string) =>
      page.getByText(s, { exact: true }).first().waitFor();
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.route("**/api/tickets", (r) => r.abort(), { times: 1 });
    await page.goto(url);
    await click("Inbox unavailable · Retry");
    await see("In transit");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "docs/inbox.png", fullPage: true });
    await click("Draft with AI");
    await see("TensorPass AI Connect");
    await see("Get AI Wallet ↗");
    await click("Connect wallet");
    await click("Products");
    await click("Run lookup");
    await see("Arc Headphones · Sand · H02 · $249");
    await click("Inventory");
    await click("Run lookup");
    await see("H01 · 12 in stock");
    await click("Policies");
    await click("Run lookup");
    await page.getByText(/Tracking can pause/).waitFor();
    await page.screenshot({ path: "docs/policy.png", fullPage: true });
    await page.getByLabel("Reply draft").fill("Manual note");
    await page.route("**/api/mcp", (r) => r.abort(), { times: 1 });
    await page.getByText("Leo Martin").first().click();
    await click("Order unavailable · Retry");
    await see("Drift Earbuds");
    assert.equal(await page.getByLabel("Reply draft").inputValue(), "");
    await page.getByText("Maya Chen").first().click();
    assert.equal(
      await page.getByLabel("Reply draft").inputValue(),
      "Manual note",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await click("All tickets");
    await page.getByLabel("Search tickets").fill("2839");
    await page.getByText("Sofia Rossi").click();
    await see("Beam Speaker");
    await click("Inventory");
    await click("Run lookup");
    await see("S01 · 0 in stock");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: "docs/mobile.png", fullPage: true });
    for (const width of [320, 390, 720, 768, 1024, 1200, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow at " + width,
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Chrome passed: inbox and MCP retries, wallet guidance, all lookups, draft isolation, mobile navigation, seven widths",
    );
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}
