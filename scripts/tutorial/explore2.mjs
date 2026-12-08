// Walk a flow: each argument after the folder is a step. "click:Text", "hash:route", "shot:name", "wait:ms", "full:name", "eval:js"
import { launch, prep, BASE, sleep } from "./lib.mjs";
import fs from "node:fs";
const [out, ...steps] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { browser, page } = await launch();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${BASE}/club.html?practice`);
await sleep(800);
for (let i = 0; i < 3; i++) { const b = page.locator("dialog[open] button").first(); if (await b.count()) { await b.click(); await sleep(300); } }
await prep(page);
await sleep(1000);
for (const s of steps) {
  const [cmd, ...rest] = s.split(":"); const arg = rest.join(":");
  try {
    if (cmd === "click") { await page.getByText(arg, { exact: false }).first().click({ timeout: 4000 }); await sleep(900); }
    if (cmd === "role") { await page.getByRole("button", { name: arg }).first().click({ timeout: 4000 }); await sleep(900); }
    if (cmd === "css") { await page.locator(arg).first().click({ timeout: 4000 }); await sleep(900); }
    if (cmd === "hash") { await page.evaluate((a) => { location.hash = "#/" + a; }, arg); await sleep(1200); }
    if (cmd === "ctl") { await page.evaluate(() => document.querySelector(".practice-bar").click()); await sleep(300); await page.locator("dialog[open] button", { hasText: arg }).first().click(); await sleep(1500); }
    if (cmd === "sel") { const [l, v] = arg.split("="); await page.evaluate(() => document.querySelector(".practice-bar").click()); await sleep(300); await page.locator("dialog[open] label", { hasText: l }).locator("select").selectOption({ label: v }); await sleep(800); const c = page.locator("dialog[open] button", { hasText: "Close" }); if (await c.count()) await c.click(); await sleep(800); }
    if (cmd === "star") { const b = await page.locator(".star-row button").nth(Number(arg)).boundingBox(); await page.mouse.click(b.x + b.width * 0.8, b.y + b.height / 2); await sleep(500); }
    if (cmd === "type") { await page.keyboard.type(arg, { delay: 30 }); }
    if (cmd === "fill") { const [sel, v] = arg.split("="); await page.locator(sel).first().fill(v); }
    if (cmd === "html") console.log(await page.evaluate((a) => document.querySelector(a)?.outerHTML.slice(0, 3000), arg));
    if (cmd === "wait") await sleep(Number(arg));
    if (cmd === "shot") await page.screenshot({ path: `${out}/${arg}.png` });
    if (cmd === "full") await page.screenshot({ path: `${out}/${arg}.png`, fullPage: true });
    if (cmd === "text") console.log("----", arg, "\n" + (await page.innerText("main")).slice(0, 1500));
    if (cmd === "eval") console.log(await page.evaluate(arg));
  } catch (e) { console.log("FAIL", s, e.message.split("\n")[0]); }
}
await browser.close();
