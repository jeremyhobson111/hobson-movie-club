// Matching what people typed as their favorite movies (the survey's "top 3") to movies in the club's list.
// Pure, so it can be tested. Titles are compared ignoring case, punctuation, "(1999)" notes and a leading
// "the"/"a"/"an". If two movies share a title the better-known one wins; a title typed only in part
// ("Princess Bride") matches if exactly one movie starts with it.
export const normalize = (t) => String(t ?? "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/&/g, " and ")
  .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().replace(/^(the|a|an) /, "");

const better = (a, b) => (b.fame - a.fame) || ((b.critic ?? 0) + (b.audience ?? 0) - (a.critic ?? 0) - (a.audience ?? 0));

export function matchTitle(typed, films) {
  const want = normalize(typed);
  if (want.length < 2) return null;
  const list = Object.values(films);
  const exact = list.filter((f) => normalize(f.title) === want).sort(better);
  if (exact.length) return exact[0];
  if (want.length < 5) return null;
  const starts = list.filter((f) => normalize(f.title).startsWith(`${want} `) || normalize(f.title).startsWith(want));
  return starts.length === 1 ? starts[0] : null;
}

// answers = what the person typed (up to 3). Returns { ids, unmatched }, never more than 3 ids and no repeats.
export function favoritesFromAnswers(answers, films) {
  const ids = [];
  const unmatched = [];
  for (const typed of Array.isArray(answers) ? answers : []) {
    if (!String(typed ?? "").trim()) continue;
    const film = matchTitle(typed, films);
    if (!film) unmatched.push(String(typed).trim().slice(0, 80));
    else if (!ids.includes(film.id) && ids.length < 3) ids.push(film.id);
  }
  return { ids, unmatched };
}
