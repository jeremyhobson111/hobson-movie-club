// Makes the stand-in GIFs and profile photo (emoji drawn by Chrome, frames joined by Python).
import { chromium } from "playwright-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const out = "gifs";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
const kinds = [
  ["popcorn", "🍿", "#3b1d2e", (t) => `translateY(${-Math.abs(Math.sin(t * Math.PI)) * 30}px)`],
  ["laugh", "😂", "#1b2a4d", (t) => `rotate(${Math.sin(t * Math.PI * 2) * 14}deg)`],
  ["wow", "🤯", "#4a2a12", (t) => `scale(${1 + Math.abs(Math.sin(t * Math.PI)) * 0.25})`],
  ["clap", "👏", "#173d35", (t) => `rotate(${Math.sin(t * Math.PI * 4) * 12}deg)`],
];
for (const [name, emoji, bg, move] of kinds) {
  await page.setContent(`<body style="margin:0;width:320px;height:240px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,${bg}cc,${bg});overflow:hidden"><span id="e" style="font-size:130px;font-family:'Segoe UI Emoji','Noto Color Emoji',sans-serif">${emoji}</span></body>`);
  await page.waitForTimeout(400);
  const frames = [];
  for (let i = 0; i < 12; i++) {
    await page.evaluate((tr) => { document.getElementById("e").style.transform = tr; }, move(i / 12));
    const f = `${out}/${name}-${String(i).padStart(2, "0")}.png`;
    await page.screenshot({ path: f });
    frames.push(f);
  }
}
await page.setViewportSize({ width: 300, height: 300 });
await page.setContent(`<body style="margin:0;width:300px;height:300px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#ffd56b,#e8875a 60%,#b14d6a)"><span style="font-size:190px;font-family:'Segoe UI Emoji','Noto Color Emoji',sans-serif">😎</span></body>`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/avatar.png` });
await browser.close();
execFileSync("python", ["-c", `
from PIL import Image
import glob
for n in ["popcorn","laugh","wow","clap"]:
    fr=[Image.open(f).convert("RGB").convert("P", palette=Image.ADAPTIVE) for f in sorted(glob.glob("gifs/%s-*.png"%n))]
    fr[0].save("gifs/%s.gif"%n, save_all=True, append_images=fr[1:], duration=80, loop=0)
`], { stdio: "inherit" });
console.log("ok");
