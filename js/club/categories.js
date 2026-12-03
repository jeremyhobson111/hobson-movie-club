// The category list. `fits(film, ctx)` decides which movies belong; ctx is { s, year, favorites }.
// A film: { id, title, year, runtime, genres, directors, actors, critic, audience, fame, tags, ... }
//   fame: 1 = good but lesser known (hidden gems), 2 = well known, 3 = everybody knows it.
const genre = (id, label, icon, hint) => ({ id, group: "genre", label, icon, hint, fits: (f) => f.genres.includes(id) });
const era = (id, label, icon, hint, fits) => ({ id, group: "era", label, icon, hint, fits });
const tagged = (id, group, label, icon, hint) => ({ id, group, label, icon, hint, fits: (f) => f.tags.includes(id) });

export const CATEGORIES = [
  genre("action", "Action", "💥", "Chases, fights and big moments"),
  genre("comedy", "Comedy", "😂", "Something to laugh at"),
  genre("thriller", "Thriller", "😰", "Edge of your seat"),
  genre("scifi", "Sci-Fi", "🚀", "The future, space and strange science"),
  genre("adventure", "Fantasy & Adventure", "🗺️", "Quests, magic and faraway places"),
  genre("mystery", "Mystery & Crime", "🔍", "Whodunits, heists and detectives"),
  genre("romance", "Romance", "💘", "Love stories"),
  genre("war", "War & History", "🎖️", "Battles and big moments in history"),
  genre("western", "Western", "🤠", "Cowboys, outlaws and dusty towns"),
  genre("animation", "Animation", "🎨", "Animated movies for any age"),
  genre("sports", "Sports", "🏆", "Underdogs and big games"),
  genre("horror", "Horror", "👻", "Something scary"),
  genre("musical", "Musical", "🎵", "Singing and dancing"),
  genre("documentary", "Documentary", "🎥", "Real people, real events"),
  { id: "actor", group: "person", label: "Actor", icon: "🌟", hint: "A movie with this star", field: "actors" },
  { id: "director", group: "person", label: "Director", icon: "🎬", hint: "A movie by this director", field: "directors" },
  era("classic", "Before 1970", "🎞️", "A true classic", (f) => f.year < 1970),
  era("eighties", "The 80s", "📼", "1980 to 1989", (f) => f.year >= 1980 && f.year < 1990),
  era("nineties", "The 90s", "💿", "1990 to 1999", (f) => f.year >= 1990 && f.year < 2000),
  era("aughts", "The 2000s", "📱", "2000 to 2009", (f) => f.year >= 2000 && f.year < 2010),
  era("newhit", "New Hit", "🆕", "A hit from the last 3 years", (f, c) => f.year >= c.year - 3 && f.fame >= 2),
  era("gem", "Hidden Gem", "💎", "Great, but you may not know it", (f) => f.fame === 1),
  tagged("bestpic", "acclaim", "Best Picture Nominee", "🏅", "Nominated for the top Oscar"),
  { id: "darling", group: "acclaim", label: "Critics’ Darling", icon: "📰", hint: "The critics loved it", fits: (f) => f.critic >= 93 },
  { id: "crowd", group: "acclaim", label: "Crowd Pleaser", icon: "🍿", hint: "Audiences loved it", fits: (f) => f.audience >= 85 && f.fame === 3 },
  { id: "split", group: "acclaim", label: "Critics vs Audience", icon: "⚔️", hint: "They couldn’t agree on this one", noFloor: true,
    fits: (f, c) => f.critic != null && f.audience != null && Math.abs(f.critic - f.audience) >= c.s.draw.splitGap },
  // May be a sequel. `favorites` never includes the picker's own. `small`: offered even with only one movie left.
  { id: "favorite", group: "wild", label: "Family Favorite", icon: "❤️", hint: "From another member’s top 3", sequels: true, small: true, fits: (f, c) => c.favorites.has(f.id) },
  tagged("true", "wild", "True Story", "📖", "It really happened (mostly)"),
  tagged("book", "wild", "From a Book", "📚", "It was a book first"),
  { id: "short", group: "wild", label: "Under 100 Minutes", icon: "⏱️", hint: "Short and sweet", fits: (f) => f.runtime > 0 && f.runtime < 100 },
  tagged("franchise", "wild", "Franchise Starter", "🎟️", "The first in a series"),
  { id: "surprise", group: "wild", label: "Surprise!", icon: "🎲", hint: "It could be absolutely anything", fits: () => true },
];
export const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const labelOf = (choice) => choice.person ?? byId[choice.cat].label;

// Famous, with plenty of well-known movies each. A name is only offered while enough of their movies are left.
export const PEOPLE = {
  actor: ["Tom Hanks", "Denzel Washington", "Leonardo DiCaprio", "Meryl Streep", "Julia Roberts", "Brad Pitt", "Tom Cruise",
    "Harrison Ford", "Sandra Bullock", "Robin Williams", "Morgan Freeman", "Clint Eastwood", "Matt Damon", "Will Smith",
    "Jim Carrey", "Robert De Niro", "Al Pacino", "Jodie Foster", "Samuel L. Jackson", "Bruce Willis", "Arnold Schwarzenegger",
    "Keanu Reeves", "Christian Bale", "Ryan Gosling", "Emma Stone", "Natalie Portman", "Cate Blanchett", "Anne Hathaway",
    "George Clooney", "Russell Crowe", "Nicolas Cage", "Jack Nicholson"],
  director: ["Steven Spielberg", "Christopher Nolan", "Martin Scorsese", "Alfred Hitchcock", "Quentin Tarantino", "Ridley Scott",
    "Denis Villeneuve", "Ron Howard", "Rob Reiner", "James Cameron", "David Fincher", "Clint Eastwood", "Robert Zemeckis",
    "Joel Coen", "Peter Jackson", "Tim Burton", "Wes Anderson", "Michael Mann", "Francis Ford Coppola", "Stanley Kubrick"],
};
