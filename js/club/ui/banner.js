// The movie as a cinema banner: its picture with a trailer button, then poster, title, scores and Plex.
// On This Week it's a card; on the movie's own page (`full`) it's the page itself, edge to edge.
import { h } from "../../dom.js";
import { h2, poster, metaRow, scores, plexPill, pickedBy, trailerButton, trailerPlayer, avatar, imdbPill, imdbUrl } from "./parts.js";

export function movieBanner(app, r, { full = false } = {}) {
  const { film } = r;
  const info = app.info(film);
  const art = h("div", { className: "cb-art", style: info?.backdrop ? `background-image:url("${info.backdrop}")` : "" });
  const card = h("div", { className: `cb ${full ? "full" : ""}` });
  // The trailer plays where the picture was. While it plays, the screen doesn't redraw (see app.js).
  if (info?.trailerUrl) {
    art.append(trailerButton((on) => {
      card.classList.toggle("playing", on);
      if (on) art.prepend(trailerPlayer(info.trailerUrl)); else art.querySelector("iframe")?.remove();
    }));
  }
  const picture = full ? poster(film, "medium") : h("a", { href: `#/movie/${r.id}`, ariaLabel: `About ${film.title}` }, poster(film, "medium"));
  // "Not on Plex yet" only matters while it's the movie to watch; once it's there, the button stays.
  const showPlex = r.plex?.status === "available" || (r.plex && r.stage === "watching");
  card.append(pickedBy(app.v, r), art,
    h("div", { className: "cb-head" }, picture,
      h("div", {}, full ? h2(film.title) : h("h3", { textContent: film.title }), metaRow(film), scores(film, r.stage === "watching" ? null : r.score),
        h("div", { className: "cb-links" }, showPlex ? plexPill(r, app.info.plex?.(film)) : null, full ? imdbPill(info?.imdbId) : null))));
  // Added only when there is one: the page's own append() would print a missing one as the word "null".
  if (info?.tagline) card.append(h("p", { className: "cb-tag", textContent: info.tagline }));
  return card;
}

// The cast as a sideways row of faces (initials until the photos load). Each opens the actor on IMDb.
export function castRow(film, info) {
  const cast = info?.cast?.length ? info.cast : (film.actors ?? []).map((name) => ({ name }));
  if (!cast.length) return null;
  return h("ul", { className: "cast" }, cast.slice(0, 8).map((c) => h("li", {}, h("a", { href: imdbUrl(c.imdbId, c.name), target: "_blank", rel: "noopener", ariaLabel: `${c.name} on IMDb` },
    c.photo ? h("img", { className: "avatar photo", src: c.photo, alt: "", loading: "lazy" }) : avatar({ members: { [c.name]: c } }, c.name),
    h("span", { textContent: c.name })))));
}
