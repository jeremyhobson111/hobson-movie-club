// Runs the Unraid script against a pretend club and Radarr. Needs bash and jq, so it is skipped on Windows.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, statSync, unlinkSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const hasTools = () => { try { execFileSync("bash", ["-c", "command -v jq"]); return true; } catch { return false; } };
const skip = process.env.CLUB_SHELF_TEST !== "1" && (process.platform === "win32" || !hasTools());

test("shelves picked movies with subtitles, swaps upgrades, and never touches the library", { skip }, (t) => {
  const root = mkdtempSync(join(tmpdir(), "shelf-")).replaceAll("\\", "/");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const movie = `${root}/movies/Made Up Movie (1999)`;
  const shelf = `${root}/shelf`;
  for (const dir of [movie, shelf, `${root}/bin`]) mkdirSync(dir, { recursive: true });
  writeFileSync(`${movie}/Movie 720p.mkv`, "old video");
  writeFileSync(`${movie}/Movie 720p.en.srt`, "words");
  writeFileSync(`${movie}/poster.jpg`, "not wanted");

  const answer = (file) => writeFileSync(`${root}/radarr.json`, JSON.stringify(file ? [{ movieFile: { path: `/films/Made Up Movie (1999)/${file}` } }] : [{}]));
  writeFileSync(`${root}/picks.json`, JSON.stringify({ movies: [{ tmdbId: 11 }] }));
  writeFileSync(`${root}/bin/curl`, `#!/bin/bash\ncase "\${@: -1}" in *radarr*) cat "${root}/radarr.json";; *) cat "${root}/picks.json";; esac\n`);
  chmodSync(`${root}/bin/curl`, 0o755);
  writeFileSync(`${root}/club.conf`, [
    "CLUB_PICKS_URL=https://club.test", "CLUB_PICKS_KEY=k", "RADARR_URL=http://radarr.test", "RADARR_API_KEY=k",
    "RADARR_ROOT=/films", `HOST_ROOT="${root}/movies"`, `SHELF_DIR="${shelf}"`,
  ].join("\r\n"));

  const script = resolve("scripts/unraid/club-shelf.sh").replaceAll("\\", "/");
  const run = (extra = {}) => execFileSync("bash", ["-c", 'PATH="$(cd "$1" && pwd):$PATH" bash "$2" "$3"', "_", `${root}/bin`, script, `${root}/club.conf`], { env: { ...process.env, ...extra }, encoding: "utf8" });
  const shelved = () => readdirSync(`${shelf}/Made Up Movie (1999)`).sort();

  answer(null);
  run();
  assert.deepEqual(readdirSync(shelf), [], "nothing until it is downloaded");

  answer("Movie 720p.mkv");
  run({ DRY_RUN: "1" });
  assert.deepEqual(readdirSync(shelf), [], "a dry run changes nothing");
  run();
  assert.deepEqual(shelved(), ["Movie 720p.en.srt", "Movie 720p.mkv"]);
  assert.equal(statSync(`${shelf}/Made Up Movie (1999)/Movie 720p.mkv`).nlink, 2, "linked, not copied");
  assert.equal(run().trim(), "", "a second run has nothing to do");

  writeFileSync(`${movie}/Movie 720p.fr.srt`, "mots");
  run();
  assert.ok(shelved().includes("Movie 720p.fr.srt"), "picks up subtitles added later");

  for (const f of ["Movie 720p.mkv", "Movie 720p.en.srt", "Movie 720p.fr.srt"]) unlinkSync(`${movie}/${f}`);
  writeFileSync(`${movie}/Movie 1080p.mkv`, "better video");
  answer("Movie 1080p.mkv");
  run();
  assert.deepEqual(shelved(), ["Movie 1080p.mkv"]);

  unlinkSync(`${movie}/Movie 1080p.mkv`);
  answer(null);
  run();
  assert.equal(readFileSync(`${shelf}/Made Up Movie (1999)/Movie 1080p.mkv`, "utf8"), "better video", "the shelf keeps it");
});
