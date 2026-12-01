// Dates in the club's time zone, safe across daylight saving changes.
// A round is named by its Monday, "YYYY-MM-DD".
export const HOUR = 3600e3;

export function localParts(ms, timeZone) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

export function addDays(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
}

// The exact moment of a wall-clock time. Corrects twice because the offset can differ across a clock change.
export function moment(day, hhmm, timeZone) {
  const wanted = Date.parse(`${day}T${hhmm}:00Z`);
  const pad = (n) => String(n).padStart(2, "0");
  let ms = wanted;
  for (let i = 0; i < 2; i++) {
    const p = localParts(ms, timeZone);
    ms += wanted - Date.parse(`${p.day}T${pad(p.hour)}:${pad(p.minute)}:00Z`);
  }
  return ms;
}

export function mondayOf(ms, timeZone) {
  const { day } = localParts(ms, timeZone);
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

// { open: ms, autoPick: ms, ... } for the round starting on `monday`.
export function roundTimes(monday, settings) {
  return Object.fromEntries(Object.entries(settings.schedule)
    .map(([name, [offset, hhmm]]) => [name, moment(addDays(monday, offset), hhmm, settings.timeZone)]));
}

// "Sunday at 9 PM"
export function sayWhen(ms, timeZone) {
  const day = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(ms);
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(ms);
  return `${day} at ${time.replace(":00", "")}`;
}

// "3 days left", "5 hours left": words, not a ticking clock.
export function sayLeft(ms, now) {
  const left = ms - now;
  const say = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} left`;
  if (left <= 0) return "time’s up";
  if (left >= 36 * HOUR) return say(Math.round(left / (24 * HOUR)), "day");
  if (left >= HOUR) return say(Math.round(left / HOUR), "hour");
  return say(Math.max(1, Math.round(left / 60e3)), "minute");
}
