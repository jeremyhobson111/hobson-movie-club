// node record.mjs dump <out>      -> writes <out>/beats.json (the narration lines)
// node record.mjs record <out>    -> needs <out>/durations.json; writes frames, stills and timeline.json
import fs from "node:fs";
import path from "node:path";
import { launch, TAP_CSS, sleep } from "./lib.mjs";
import { chapters } from "./beats.mjs";

const [mode, out, onlyArg] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const flat = chapters.flatMap((ch, ci) => ch.beats.map((b, bi) => ({ ...b, chapter: ci, id: `${ci}-${bi}` })));
if (mode === "dump") {
  fs.writeFileSync(path.join(out, "beats.json"), JSON.stringify(flat.map(({ id, say }) => ({ id, say })), null, 1));
  console.log(flat.length, "beats");
  process.exit(0);
}
const durations = JSON.parse(fs.readFileSync(path.join(out, "durations.json"), "utf8"));
const framesDir = path.join(out, "frames"); fs.rmSync(framesDir, { recursive: true, force: true }); fs.mkdirSync(framesDir);
const stillsDir = path.join(out, "stills"); fs.mkdirSync(stillsDir, { recursive: true });

const { browser, context, page } = await launch();
page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));

const avatarPath = path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1"), "gifs", "avatar.png");

// ---------- recorder: CDP screencast frames on a clock that stops while paused ----------
const cdp = await context.newCDPSession(page);
const frames = [];
let paused = true, pausedAt = performance.now(), pausedTotal = 0, n = 0;
const vnow = () => (paused ? pausedAt : performance.now()) - pausedTotal;
cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  if (paused) return;
  const file = `f${String(n++).padStart(6, "0")}.jpg`;
  frames.push({ file, t: vnow() });
  fs.writeFile(path.join(framesDir, file), Buffer.from(data, "base64"), () => {});
});
async function startCast() {
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 780, maxHeight: 1560, everyNthFrame: 1 }).catch(() => {});
}
async function seedFrame() {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  const file = `f${String(n++).padStart(6, "0")}.jpg`;
  frames.push({ file, t: vnow() });
  fs.writeFileSync(path.join(framesDir, file), Buffer.from(data, "base64"));
}
const pause = () => { if (!paused) { paused = true; pausedAt = performance.now(); } };
const resume = async () => { if (paused) { pausedTotal += performance.now() - pausedAt; paused = false; } await seedFrame(); };

// ---------- helpers for beats ----------
const CLUB_CSS = `${TAP_CSS}
a[href="#/admin"]{display:none!important}
.vid-spot{position:fixed;pointer-events:none;z-index:2147483646;border:3px solid #f5c84c;border-radius:14px;box-shadow:0 0 0 4px rgba(245,200,76,.25),0 0 24px rgba(245,200,76,.7);animation:vidspot 1.2s ease-in-out infinite alternate;transition:opacity .3s}
@keyframes vidspot{from{box-shadow:0 0 0 2px rgba(245,200,76,.2),0 0 10px rgba(245,200,76,.5)}to{box-shadow:0 0 0 8px rgba(245,200,76,.25),0 0 30px rgba(245,200,76,.9)}}
html.vid-still .vid-spot,html.vid-still .vid-tap{display:none!important}
.vid-perm{position:fixed;inset:0;z-index:2147483640;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;font-family:Roboto,"Segoe UI",Arial,sans-serif;animation:vidfade .3s}
.vid-perm .box{background:#2d2e31;color:#e8eaed;width:100%;border-radius:22px 22px 0 0;padding:22px 22px 30px;animation:vidup .35s cubic-bezier(.2,.8,.2,1)}
.vid-perm .site{font-size:15px;color:#bdc1c6;margin-bottom:8px}.vid-perm h4{font-size:21px;font-weight:400;display:flex;gap:12px;align-items:center;margin:0 0 22px}
.vid-perm .b{display:flex;justify-content:flex-end;gap:12px}.vid-perm .b span{padding:11px 20px;border-radius:22px;font-size:16px;font-weight:500}
.vid-perm #vid-allow{background:#8ab4f8;color:#202124}.vid-perm .no{color:#8ab4f8;border:1px solid #5f6368}
.vid-banner{position:fixed;left:10px;right:10px;top:-120px;z-index:2147483641;background:#f1f3f4;color:#202124;border-radius:20px;padding:12px 16px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-family:Roboto,"Segoe UI",Arial,sans-serif;transition:top .5s cubic-bezier(.2,.8,.2,1)}
.vid-banner.on{top:10px}.vid-banner small{display:flex;gap:8px;align-items:center;color:#5f6368;font-size:12px;margin-bottom:4px}.vid-banner small img{width:18px;height:18px;border-radius:50%}
.vid-banner b{display:block;font-size:15px}.vid-banner span{font-size:14px;color:#3c4043}
@keyframes vidfade{from{opacity:0}}@keyframes vidup{from{transform:translateY(100%)}}
`;

let beatStart = 0;
const c = {
  page,
  wait: (ms) => sleep(ms),
  at: async (sec) => { const due = beatStart + sec * 1000 - vnow(); if (due > 0) await sleep(due); },
  async go(url, { club = false } = {}) {
    const wasPaused = paused; pause();
    if (club) {
      // Off camera: set Plex to "already there", then forget the welcome so it shows on camera.
      await page.goto(url); await sleep(900);
      for (let i = 0; i < 3; i++) { const b = page.locator("dialog[open] button").first(); if (await b.count()) { await b.click(); await sleep(250); } }
      await c.addCss();
      await c.control(null, { select: ["When a movie", "Already on Plex"] });
      await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes("welcomed")) localStorage.removeItem(k); });
    }
    await page.goto(url);
    await page.waitForLoadState("networkidle").catch(() => {});
    await c.addCss();
    await sleep(club ? 1500 : 600);
    await cdp.send("Page.stopScreencast").catch(() => {}); await startCast();
    if (!wasPaused) await resume();
  },
  addCss: () => page.addStyleTag({ content: CLUB_CSS }),
  loc: (t) => (typeof t === "string" ? page.locator(t).first() : t),
  el: (...texts) => texts.map((t) => page.getByText(t, { exact: false })).reduce((a, b) => a.or(b)).first(),
  dlg: (t) => page.locator("dialog[open] :is(button,a)").filter({ hasText: t }).first(),
  reaction: (i) => page.locator(".mystery-post .reactions button").nth(i),
  async visible(target) {
    const loc = c.loc(target);
    await loc.waitFor({ state: "attached", timeout: 6000 });
    const box = await loc.boundingBox();
    const vh = 780 - 80;
    if (!box || box.y < 90 || box.y + Math.min(box.height, 300) > vh) {
      await loc.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }));
      await sleep(750);
    }
    return loc;
  },
  async tap(target, { quick = false, noClick = false } = {}) {
    try {
      const loc = await c.visible(target);
      const b = await loc.boundingBox();
      const x = b.x + b.width / 2, y = b.y + Math.min(b.height / 2, 40);
      await ripple(x, y);
      await sleep(quick ? 60 : 220);
      if (!noClick) await loc.click({ timeout: 2500 }).catch(async () => { await c.closeToasts(); await loc.click({ timeout: 2500 }); });
    } catch (e) { console.log("TAP FAILED", String(target).slice(0, 80), e.message.split("\n")[0]); }
  },
  async tapXY(id) {
    const xy = await page.evaluate((id) => { const e = document.getElementById(id) ?? document.getElementById("vid-" + id); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
    await ripple(...xy); await sleep(250);
  },
  step: (k) => page.evaluate((k) => window.step(k), k),
  async spot(target, ms = 2500) {
    try {
      const loc = await c.visible(target);
      await loc.evaluate((el, ms) => {
        const s = document.createElement("div"); s.className = "vid-spot"; document.body.append(s);
        const end = performance.now() + ms;
        const draw = () => {
          const r = el.getBoundingClientRect();
          Object.assign(s.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" });
          if (performance.now() < end) requestAnimationFrame(draw); else { s.style.opacity = 0; setTimeout(() => s.remove(), 300); }
        };
        draw();
      }, ms);
    } catch (e) { console.log("SPOT FAILED", String(target).slice(0, 80), e.message.split("\n")[0]); }
  },
  async scroll(target) {
    try {
      if (typeof target === "number") await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), target);
      else await c.loc(target).evaluate((e) => { const y = e.getBoundingClientRect().top + window.scrollY - 110; window.scrollTo({ top: y, behavior: "smooth" }); });
      await sleep(900);
    } catch (e) { console.log("SCROLL FAILED", String(target).slice(0, 80), e.message.split("\n")[0]); }
  },
  scrollBy: async (dy) => { await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: "smooth" }), dy); await sleep(900); },
  hash: async (r) => { await page.evaluate((r) => { location.hash = "#/" + r; }, r); await sleep(700); },
  async still(name) {
    await page.evaluate(() => document.documentElement.classList.add("vid-still"));
    await page.screenshot({ path: path.join(stillsDir, `${name}.png`) });
    await page.evaluate(() => document.documentElement.classList.remove("vid-still"));
  },
  async offcam(fn) { pause(); try { await fn(); } catch (e) { console.log("OFFCAM FAILED", e.message); } await sleep(400); await resume(); },
  async control(label, { select, keep = false } = {}) {
    await page.evaluate(() => document.querySelector(".practice-bar")?.click());
    await sleep(300);
    if (select) {
      await page.locator("dialog[open] label", { hasText: select[0] }).locator("select").selectOption({ label: select[1] });
      await sleep(500);
      const close = page.locator("dialog[open] button", { hasText: "Close" });
      if (await close.count()) await close.click();
    } else {
      await page.locator("dialog[open] button", { hasText: label }).first().click();
    }
    await sleep(1300);
    if (!keep) await c.closeToasts();
  },
  async skipUntil(want, not, { keep = false } = {}) {
    for (let i = 0; i < 12; i++) {
      await c.closeToasts();
      await c.control("Skip ahead", { keep: true });
      const bar = await page.evaluate(() => document.querySelector(".practice-bar")?.textContent ?? "");
      console.log("  clock:", bar);
      if (want.test(bar) && !(not && not.test(bar))) {
        if (!keep) await c.closeToasts();
        else await page.evaluate(() => document.querySelectorAll(".toast").forEach((t) => t.remove()));
        return;
      }
    }
    console.log("SKIP FAILED", want);
  },
  async closeToasts() {
    for (let i = 0; i < 6; i++) {
      const open = page.locator("dialog[open]");
      if (!(await open.count())) break;
      console.log("  dialog:", (await open.first().innerText()).replace(/\s+/g, " ").slice(0, 90));
      await open.first().locator("button, a").last().click().catch(() => {});
      await sleep(600);
    }
    await page.evaluate(() => document.querySelectorAll(".toast").forEach((t) => t.remove()));
  },
  hideByText: (t) => page.evaluate((t) => document.querySelectorAll("button").forEach((b) => { if (b.textContent.includes(t)) b.style.display = "none"; }), t),
  async star(i, frac) {
    const b = await page.locator(".star-row button").nth(i).boundingBox();
    const x = b.x + b.width * frac, y = b.y + b.height / 2;
    await ripple(x, y); await sleep(150); await page.mouse.click(x, y);
  },
  async confirmIfAsked() { const d = page.locator("dialog[open] button").first(); if (await d.count()) { await sleep(800); await c.tap(d); } },
  revealed: () => page.evaluate(() => /Fri/.test(document.querySelector(".practice-bar")?.textContent ?? "") && /6(:00)? ?PM/.test(document.querySelector(".practice-bar").textContent)),
  async openLatestMovie() { await c.hash("home"); await c.scroll(0); await c.tap(page.locator("section:has(> h3:text-is('Last week')) a.row-link").first()); await sleep(1200); },
  async openTopic(t) { await c.tap(page.locator("summary").filter({ hasText: t }).first()); await sleep(500); },
  async tapTab(label) { await c.closeToasts(); await c.tap(page.locator("#tabs a").filter({ hasText: label })); await sleep(900); await c.scroll(0); },
  async hideAdmin() { await c.addCss(); },
  async pickPhoto(target) {
    const chooser = page.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null);
    await c.tap(target);
    try { const fc = await chooser; if (fc) await fc.setFiles(avatarPath); else console.log("PHOTO FAILED no chooser"); } catch (e) { console.log("PHOTO FAILED", e.message); }
  },
  realNotifyCard: () => page.evaluate(() => {
    const h = [...document.querySelectorAll("h3")].find((x) => x.textContent.includes("Notifications on this device"));
    const p = h?.parentElement.querySelector("p");
    if (p) p.textContent = "Get a nudge on your phone when it’s your turn to pick, when a movie is due, and when reviews are in.";
  }),
  // The practice user is also the admin; show Help's last box the way everyone else sees it.
  memberHelp: () => page.evaluate(() => {
    const h = [...document.querySelectorAll("h3")].find((x) => x.textContent === "Messages");
    if (!h) return;
    h.textContent = "Still stuck?";
    const box = h.parentElement;
    box.querySelector("p").textContent = "Send a message and you’ll get a reply right here.";
    box.querySelector("a").textContent = "Message the admin";
  }),
  permission: () => page.evaluate(() => {
    const d = document.createElement("div"); d.className = "vid-perm"; d.id = "vid-perm";
    d.innerHTML = `<div class="box"><div class="site">hobsonmovieclub.com wants to</div><h4>🔔 Show notifications</h4><div class="b"><span class="no">Don’t allow</span><span id="vid-allow">Allow</span></div></div>`;
    document.body.append(d);
  }),
  permissionDone: () => page.evaluate(() => {
    document.getElementById("vid-perm")?.remove();
    const h = [...document.querySelectorAll("h3")].find((x) => x.textContent.includes("Notifications on this device"));
    if (!h) return;
    const box = h.parentElement;
    box.querySelector("p").textContent = "Notifications are on for this device. You’ll hear about your picks, reminders and reviews.";
    const b = box.querySelector("button"); if (b) { b.textContent = "Turn off on this device"; b.className = "ghost"; }
  }),
  banner: (title, body) => page.evaluate(([title, body]) => {
    const d = document.createElement("div"); d.className = "vid-banner";
    d.innerHTML = `<small><img src="img/icon-192.png">Hobson Movie Club · now</small><b></b><span></span>`;
    d.querySelector("b").textContent = title; d.querySelector("span").textContent = body;
    document.body.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
    setTimeout(() => d.classList.remove("on"), 4200); setTimeout(() => d.remove(), 5000);
  }, [title, body]),
};

async function ripple(x, y) {
  await page.evaluate(([x, y]) => {
    const d = document.createElement("div"); d.className = "vid-tap"; d.style.left = x + "px"; d.style.top = y + "px";
    document.body.append(d); setTimeout(() => d.remove(), 800);
  }, [x, y]).catch(() => {});
}

// ---------- run ----------
const timeline = { beats: [], chapters: [] };
await startCast();
let lastChapter = -1;
for (const b of flat) {
  if (onlyArg && !b.id.startsWith(onlyArg)) continue;
  const d = durations[b.id] ?? { dur: 0 };
  if (paused) { await resume(); }
  beatStart = vnow();
  if (b.chapter !== lastChapter) { timeline.chapters.push({ title: chapters[b.chapter].title, t: beatStart }); lastChapter = b.chapter; }
  console.log(`[${(beatStart / 1000).toFixed(1)}s] ${b.id} ${b.say.slice(0, 60)}`);
  const acting = b.act(c).catch((e) => console.log("ACT FAILED", b.id, e.message.split("\n")[0]));
  // Wait on the recording's clock (it stops while off camera), so the line and the pictures stay together.
  const spoken = (async () => { const end = beatStart + d.dur * 1000 + (b.say ? 700 : 300); while (vnow() < end) await sleep(40); })();
  await Promise.all([acting, spoken]);
  timeline.beats.push({ id: b.id, t: beatStart, say: b.say, dur: d.dur });
}
await sleep(1500);
pause();
await cdp.send("Page.stopScreencast").catch(() => {});
timeline.total = vnow();
timeline.frames = frames;
fs.writeFileSync(path.join(out, "timeline.json"), JSON.stringify(timeline));
console.log("done", (timeline.total / 1000).toFixed(1), "s,", frames.length, "frames");
await browser.close();
