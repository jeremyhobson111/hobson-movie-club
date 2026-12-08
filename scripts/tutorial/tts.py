# python tts.py <out>  -> <out>/audio/<id>.mp3, <out>/durations.json (seconds + sentence timings for captions)
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "en-US-AvaMultilingualNeural")
RATE = os.environ.get("RATE", "-3%")
out = sys.argv[1]
beats = json.load(open(os.path.join(out, "beats.json"), encoding="utf8"))
os.makedirs(os.path.join(out, "audio"), exist_ok=True)


def dur(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).decode().strip())


async def one(b):
    path = os.path.join(out, "audio", b["id"] + ".mp3")
    cache = path + ".txt"
    sents = []
    if not (os.path.exists(path) and os.path.exists(cache) and open(cache, encoding="utf8").read() == VOICE + RATE + b["say"]):
        com = edge_tts.Communicate(b["say"], VOICE, rate=RATE, boundary="SentenceBoundary")
        with open(path, "wb") as f:
            async for chunk in com.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "SentenceBoundary":
                    sents.append({"t": chunk["offset"] / 1e7, "d": chunk["duration"] / 1e7, "text": chunk["text"]})
        open(cache, "w", encoding="utf8").write(VOICE + RATE + b["say"])
        json.dump(sents, open(path + ".json", "w", encoding="utf8"))
    sents = json.load(open(path + ".json", encoding="utf8"))
    return b["id"], {"dur": dur(path), "sentences": sents}


async def main():
    res = {}
    for b in beats:
        if not b["say"]:
            res[b["id"]] = {"dur": 0, "sentences": []}
            continue
        k, v = await one(b)
        res[k] = v
        print(k, round(v["dur"], 1))
    json.dump(res, open(os.path.join(out, "durations.json"), "w"), indent=1)
    print("total", round(sum(v["dur"] for v in res.values()), 1))

asyncio.run(main())
