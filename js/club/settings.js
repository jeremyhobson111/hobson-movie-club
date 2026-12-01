// Every rule the family might want to change lives here, so a change is one edit.
// Days: 0 = the Monday the round starts. Times are in `timeZone`, on a 24-hour clock.
export const SETTINGS = {
  timeZone: "America/Los_Angeles",
  schedule: {
    open: [0, "09:00"], // picker's turn starts
    pickNudge: [0, "18:00"],
    autoPick: [1, "20:00"], // the app picks if the picker hasn't
    rateNudge: [5, "11:00"], // Saturday, so it doesn't land on top of Friday's reveal
    lastCall: [6, "15:00"],
    scores: [6, "21:00"], // ratings lock, group score shown, voting opens
    voteNudge: [10, "18:00"], // Thursday of the next week
    reveal: [11, "18:00"], // Friday of the next week: names, votes and winner
  },
  points: { rate: 1, guess: 1, vote: 1, win: 3 },
  guessWithin: 0.3, // "close" to the group average, in stars
  guessMinRaters: 3, // with fewer ratings, your own rating decides the average
  minEntries: 2, // reviews needed before there is anything to vote on
  raffleShare: 0.6, // share of the season's movies to rate on time (13 movies -> 8)
  draw: {
    pairs: 5,
    weights: { genre: 1, person: 3, era: 1.5, acclaim: 1.5, wild: 1.5 },
    categoryWeights: { favorite: 2.5 },
    limits: { genre: 4, person: 2, era: 3, acclaim: 2, wild: 3 },
    boost: 0.15, // extra weight for each round a category isn't offered
    restRounds: 4,
    scoreFloor: 70, // critics OR audience
    splitGap: 20, // "Critics vs Audience": how far apart the two scores must be
    minFilms: 15, // a category needs this many movies left to be offered
    minPersonFilms: 6,
  },
  // If the movie isn't on Plex: look every hour, tell the admin after 3 hours, then once a day. Alerts only 9am-9pm.
  plex: { checkEveryHours: 1, firstAlertHours: 3, repeatAlertHours: 24, alertHours: [9, 21] },
};
