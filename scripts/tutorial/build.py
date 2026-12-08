# python build.py <run dir> <music.mp3> <out.mp4>
# Puts the phone recording in a tall 1080x1920 frame with chapter titles, captions, narration and ducked music.
import json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

run, music, final = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
here = os.path.dirname(os.path.abspath(__file__))
tl = json.load(open(os.path.join(run, "timeline.json"), encoding="utf8"))
durs = json.load(open(os.path.join(run, "durations.json"), encoding="utf8"))
W, H = 1080, 1920
SW, SH = 744, 1488            # phone screen size in the video
SX, SY = (W - SW) // 2, 210   # where it sits
R = 44                        # screen corner radius
total = tl["total"] / 1000 + 0.2


def sh(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


# ---------- background and bezel ----------
bg = Image.new("RGB", (W, H), "#090d18")
d = ImageDraw.Draw(bg)
for y in range(H):  # soft vertical glow
    k = max(0.0, 1 - abs(y - 900) / 1100)
    d.line([(0, y), (W, y)], fill=(int(9 + 14 * k), int(13 + 20 * k), int(24 + 52 * k)))
stripes = Image.new("RGBA", (W, 190), (0, 0, 0, 0))
sd = ImageDraw.Draw(stripes)
for x in range(0, W, 72):
    sd.rectangle([x, 0, x + 36, 190], fill=(30, 44, 100, 120))
bg.paste(stripes, (0, 0), stripes)
d.rectangle([0, 186, W, 190], fill="#d4ae66")
logo = Image.open(os.path.join(here, "..", "..", "img", "logo-round.png")).convert("RGBA").resize((136, 136), Image.LANCZOS)
bg.paste(logo, (34, 26), logo)
# phone body with a gold glow
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(glow).rounded_rectangle([SX - 22, SY - 22, SX + SW + 22, SY + SH + 22], R + 22, fill=(212, 174, 102, 90))
glow = glow.filter(ImageFilter.GaussianBlur(26))
bg = Image.alpha_composite(bg.convert("RGBA"), glow)
ImageDraw.Draw(bg).rounded_rectangle([SX - 16, SY - 16, SX + SW + 16, SY + SH + 16], R + 16, fill="#04060b", outline="#d4ae66", width=3)
bg.convert("RGB").save(os.path.join(run, "bg.png"))
# mask over the screen: transparent rounded hole, phone-black corners
mask = Image.new("RGBA", (SW, SH), (4, 6, 11, 255))
ImageDraw.Draw(mask).rounded_rectangle([0, 0, SW - 1, SH - 1], R, fill=(0, 0, 0, 0))
mask.save(os.path.join(run, "corners.png"))

# ---------- the screen recording, frame by frame ----------
frames = tl["frames"]
with open(os.path.join(run, "frames.txt"), "w") as f:
    for i, fr in enumerate(frames):
        nxt = frames[i + 1]["t"] if i + 1 < len(frames) else tl["total"]
        f.write(f"file 'frames/{fr['file']}'\nduration {max(nxt - fr['t'], 1) / 1000:.4f}\n")
    f.write(f"file 'frames/{frames[-1]['file']}'\n")
t0 = frames[0]["t"] / 1000  # the video starts at the first frame

# ---------- captions and chapter titles ----------
def ts(s):
    s = max(0, s)
    return f"{int(s // 3600)}:{int(s % 3600 // 60):02d}:{s % 60:05.2f}"


def clean(text):
    text = text.replace("hobson movie club dot com", "hobsonmovieclub.com")
    text = re.sub(r"\b([Tt]ap|say|says), ", r"\1 ", text)
    text = text.replace("watched it: rate it", "watched it: rate it")
    return text


def chunks(sentence, limit=64):
    words, out, cur = sentence.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > limit:
            out.append(cur); cur = w
        else:
            cur = f"{cur} {w}".strip()
        if cur and cur[-1] in ",:;" and len(cur) > limit * 0.55:
            out.append(cur); cur = ""
    if cur:
        out.append(cur)
    # don't leave a tiny last piece
    if len(out) > 1 and len(out[-1]) < 14:
        last = out.pop(); out[-1] += " " + last
    return out


events = []
for b in tl["beats"]:
    if not b["say"]:
        continue
    start = b["t"] / 1000 - t0
    sents = durs[b["id"]]["sentences"] or [{"t": 0, "d": b["dur"], "text": b["say"]}]
    for si, s in enumerate(sents):
        s_end = sents[si + 1]["t"] if si + 1 < len(sents) else max(s["t"] + s["d"], b["dur"]) + 0.3
        pieces = chunks(clean(s["text"]))
        n = sum(len(p) for p in pieces)
        t = s["t"]
        for p in pieces:
            dt = (s_end - s["t"]) * len(p) / n
            events.append((start + t, start + t + dt, p))
            t += dt

ass = [
    "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Cap,Segoe UI Semibold,52,&H00FFFFFF,&H00FFFFFF,&H00180D09,&H96000000,0,0,0,0,100,100,0,0,1,4,2,2,50,50,34,1",
    "Style: Chap,Georgia,62,&H00D2EAF3,&H00FFFFFF,&H00180D09,&H00000000,0,1,0,0,100,100,0,0,1,3,0,4,0,0,0,1",
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
]
chs = tl["chapters"]
for i, ch in enumerate(chs):
    a = ch["t"] / 1000 - t0
    e = chs[i + 1]["t"] / 1000 - t0 if i + 1 < len(chs) else total
    ass.append(f"Dialogue: 0,{ts(a)},{ts(e)},Chap,,0,0,0,,{{\\pos(196,96)\\fad(300,200)}}{ch['title']}")
for a, e, p in events:
    ass.append(f"Dialogue: 1,{ts(a)},{ts(e)},Cap,,0,0,0,,{p}")
open(os.path.join(run, "subs.ass"), "w", encoding="utf8").write("\n".join(ass) + "\n")

# ---------- narration: each line placed where it was recorded ----------
RATE_HZ = 48000
voice = np.zeros(int((total + 1) * RATE_HZ), dtype=np.float32)
for b in tl["beats"]:
    if not b["say"]:
        continue
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", os.path.join(run, "audio", b["id"] + ".mp3"), "-f", "f32le", "-ac", "1", "-ar", str(RATE_HZ), "-"])
    a = np.frombuffer(raw, dtype=np.float32)
    at = int((b["t"] / 1000 - t0) * RATE_HZ)
    voice[at:at + len(a)] += a[: len(voice) - at]
voice = np.clip(voice, -1, 1)
voice.astype(np.float32).tofile(os.path.join(run, "voice.f32"))

# ---------- put it all together ----------
fade_out = max(0, total - 4)
filt = (
    f"[1:v]fps=30,scale={SW}:{SH}:flags=lanczos,setsar=1[scr];"
    f"[0:v][scr]overlay={SX}:{SY}[a];[a][2:v]overlay={SX}:{SY}[b];[b]subtitles=subs.ass,format=yuv420p[v];"
    f"[3:a]aformat=sample_rates={RATE_HZ}:channel_layouts=stereo,asplit=2[vo][sc];"
    f"[4:a]aformat=sample_rates={RATE_HZ}:channel_layouts=stereo,volume=0.65,afade=t=in:d=1.5,afade=t=out:st={fade_out:.2f}:d=4[mu];"
    f"[mu][sc]sidechaincompress=threshold=0.06:ratio=2.5:attack=60:release=700:makeup=1[duck];"
    f"[vo]volume=1.6[vo2];[duck][vo2]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aud]"
)
# Messenger only takes files up to 25 MB, so aim for 24 MB: pick the picture quality from the length (two passes).
AUDIO_K = 96
video_k = int(24_000_000 * 8 / total / 1000 - AUDIO_K - 8)
inputs = ["ffmpeg", "-y", "-v", "error",
    "-loop", "1", "-framerate", "30", "-t", f"{total:.2f}", "-i", "bg.png",
    "-f", "concat", "-safe", "0", "-i", "frames.txt",
    "-loop", "1", "-framerate", "30", "-t", f"{total:.2f}", "-i", "corners.png",
    "-f", "f32le", "-ar", str(RATE_HZ), "-ac", "1", "-i", "voice.f32",
    "-stream_loop", "-1", "-i", music,
    "-filter_complex", filt.replace("format=yuv420p[v]", "scale=720:1280:flags=lanczos,format=yuv420p[v]"),
    "-t", f"{total:.2f}", "-c:v", "libx264", "-preset", "slow", "-b:v", f"{video_k}k", "-maxrate", f"{video_k * 3}k", "-bufsize", f"{video_k * 6}k", "-r", "30"]
sh(inputs + ["-pass", "1", "-passlogfile", "x264", "-map", "[v]", "-map", "[aud]", "-c:a", "aac", "-f", "null", os.devnull], cwd=run)
sh(inputs + ["-pass", "2", "-passlogfile", "x264", "-map", "[v]", "-map", "[aud]", "-c:a", "aac", "-b:a", f"{AUDIO_K}k", "-movflags", "+faststart", final], cwd=run)
size = os.path.getsize(final)
print("wrote", final, round(size / 1e6, 1), "MB", round(total, 1), "s")
assert size < 25_000_000, "too big for Messenger"
