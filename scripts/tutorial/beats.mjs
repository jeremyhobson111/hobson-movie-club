// The tutorial: chapters of beats. Each beat is one narration line plus what happens on screen while it plays.
// act(c) gets helpers: c.page, c.at(sec), c.tap(target), c.spot(target), c.scroll(target|y), c.offcam(fn), c.still(name), c.el(text)

const ILL = "http://localhost:8000/__ill";
const CLUB = "http://localhost:8000/club.html?practice";

export const chapters = [
  {
    title: "Welcome",
    beats: [
      { say: "Hi, and welcome to the Hobson Movie Club! This short video shows you everything you need, one easy step at a time.",
        act: async (c) => { await c.go(`${ILL}/title.html`); } },
      { say: "Here's the idea. Every week, one person in the family picks a movie. Everyone watches it at home, gives it a rating, and writes a little review if they like. Then we all find out what everyone thought.",
        act: async () => {} },
    ],
  },
  {
    title: "1 · Signing in",
    beats: [
      { say: "To get started, go to hobson movie club dot com on your phone. Type the email address your invite was sent to, and tap, Email me a sign-in link.",
        act: async (c) => {
          await c.go("http://localhost:8000/");
          await c.at(3.2);
          await c.tap('input[type="email"]');
          await c.page.keyboard.type("you@example.com", { delay: 70 });
          await c.still("signin");
          await c.at(7.6);
          await c.tap(c.el("Email me a sign-in link"));
        } },
      { say: "Then check your email. Tap the link in the message, or type the code from the email right here, and you're in. If you use the home screen icon, type the code. You'll stay signed in on that phone.",
        act: async (c) => {
          await c.at(1.8);
          await c.tap('input[inputmode="numeric"]');
          await c.page.keyboard.type("482916", { delay: 140 });
          await c.still("code");
          await c.spot(c.el("Sign in"), 2500);
        } },
    ],
  },
  {
    title: "2 · Add it to your home screen",
    beats: [
      { say: "Next, let's put the club on your home screen, so it opens just like an app.",
        act: async (c) => { await c.go(`${ILL}/iphone.html`); } },
      { say: "On an iPhone, open the site in Safari. Tap the Share button at the bottom: it's the square with an arrow pointing up. Then scroll down, and tap, Add to Home Screen.",
        act: async (c) => {
          await c.at(3.6); await c.tapXY("share"); await c.step(1);
          await c.at(8.2); await c.step(2); await c.at(9.4); await c.tapXY("ahs"); await c.still("install-iphone");
        } },
      { say: "Tap Add, and you're done.",
        act: async (c) => { await c.step(3); await c.at(0.6); await c.tapXY("add"); await c.step(4); await c.at(1.4); await c.step(5); } },
      { say: "On an Android phone, open the site in Chrome. Tap the three dots in the top corner, then tap, Add to home screen, or Install app, and confirm.",
        act: async (c) => {
          await c.go(`${ILL}/android.html`);
          await c.at(3.6); await c.tapXY("dots"); await c.step(1);
          await c.at(5.6); await c.step(2); await c.at(6.4); await c.tapXY("ahs"); await c.still("install-android"); await c.step(3);
          await c.at(9.4); await c.tapXY("add"); await c.step(4);
        } },
      { say: "Now the Hobson Movie Club has its own icon on your home screen. From now on, just tap it to open the club.",
        act: async (c) => { await c.step(5); await c.at(3); await c.still("install-home"); } },
    ],
  },
  {
    title: "3 · Your home base",
    beats: [
      { say: "The first time you open the club, you'll see a quick welcome. Tap Next to read it, and Got it when you're done.",
        act: async (c) => {
          await c.go(CLUB, { club: true });
          await c.still("welcome");
          await c.at(4.5); await c.tap(c.dlg("Next"));
          await c.at(6); await c.tap(c.dlg("Next"));
          await c.at(7.5); await c.tap(c.dlg("Got it"));
        } },
      { say: "This is the This Week screen, your home base. The box at the top always shows your next step, so you never have to wonder what to do.",
        act: async (c) => { await c.at(3.5); await c.spot(".next, section:has(> .eyebrow), main section", 3500, "next"); await c.still("home"); } },
      { say: "Below it is this week's movie. Scroll down to see how the week works, and who picks next.",
        act: async (c) => { await c.at(2.5); await c.scroll(c.el("How this movie’s week goes")); await c.at(5); await c.scroll(c.el("Who picks next")); await c.still("week-steps"); } },
      { say: "Along the bottom are the main tabs: This Week, Movies, Standings, My Stats, and your Profile. A red number means something is waiting for you.",
        act: async (c) => { await c.scroll(0); await c.at(1); await c.spot("#tabs", 6000); } },
    ],
  },
  {
    title: "4 · Your turn to pick",
    beats: [
      { say: "When it's your turn to pick, you'll get a notification, and your next step will say, It's your turn to pick. Tap, Start picking.",
        act: async (c) => { await c.at(3); await c.spot(c.el("It’s your turn to pick!"), 2500); await c.at(6.8); await c.tap(c.el("Start picking")); } },
      { say: "Picking is a fun little game. Tap, Let's go.",
        act: async (c) => { await c.still("pick-intro"); await c.at(1.8); await c.tap(c.el("Let’s go")); } },
      { say: "You'll choose between two kinds of movies, five times. You only see the type of movie, not the movie itself. Just tap whichever sounds better.",
        act: async (c) => {
          await c.still("pick-ab");
          const door = (n) => `.doors > *:nth-child(${n})`;
          await c.at(5.5); await c.tap(door(1)); await c.wait(1300);
          await c.tap(door(3)); await c.wait(1300);
          await c.tap(door(1)); await c.wait(1300);
          await c.tap(door(1)); await c.wait(1300);
          await c.tap(door(3)); await c.wait(900);
        } },
      { say: "Here are the five kinds you kept. When you're happy, tap, Open the curtain.",
        act: async (c) => { await c.still("pick-ready"); await c.at(3.5); await c.tap(c.el("Open the curtain")); } },
      { say: "And here they are! One movie for each type you chose, with its story and its scores from critics and audiences.",
        act: async (c) => { await c.at(4.2); await c.still("pick-offers"); await c.scrollBy(380); } },
      { say: "Don't love one? You can swap it for a different movie, once. When you find the one, tap, Pick this one, and then, Yes.",
        act: async (c) => {
          await c.scroll(c.el("Swap for a different movie")); await c.at(0.8); await c.spot(c.el("Swap for a different movie"), 2600);
          await c.at(4.6); await c.tap(c.el("Pick this one"));
          await c.at(6.6); await c.still("pick-confirm"); await c.tap(c.dlg("Yes, pick this movie"));
        } },
      { say: "That's it! Here's your ticket, and everyone in the club is told right away. And if you haven't picked by Tuesday night, the app picks for you, so there's no pressure.",
        act: async (c) => { await c.at(2.5); await c.still("now-showing"); await c.at(8.5); await c.tap(c.dlg("Let’s watch!")); } },
    ],
  },
  {
    title: "5 · Watch the movie",
    beats: [
      { say: "Now everyone watches the movie, whenever it suits them. The easiest way is on Plex. Tap, Watch on Plex, or search for the movie in the Plex app on your TV, phone, or computer.",
        act: async (c) => { await c.scroll(".cb"); await c.at(4.5); await c.spot(".cb-plex", 3500); await c.still("watch"); } },
      { say: "If it says, Not on Plex yet, don't worry. It has already been requested, and it usually shows up within a few hours.",
        act: async (c) => { await c.at(0.5); await c.spot(".cb-plex", 3000); } },
      { say: "Curious first? Tap Trailer to watch it right here in the club.",
        act: async (c) => { await c.at(1); await c.spot(".cb-play", 2800); } },
      { say: "Or tap the poster for the story and the cast.",
        act: async (c) => {
          await c.at(0.4); await c.tap(".cb-head a"); await c.wait(1300); await c.still("movie-page");
          await c.scroll(c.el("The story")); await c.wait(1500); await c.hash("home");
        } },
    ],
  },
  {
    title: "6 · Rate and review",
    beats: [
      { say: "Once you've watched it, tap, I've watched it: rate it. You have until Sunday at 9 PM.",
        act: async (c) => { await c.scroll(0); await c.at(1.5); await c.tap(c.el("rate it")); } },
      { say: "Tap the stars to give it a rating. For a half star, tap the left side of a star.",
        act: async (c) => {
          await c.hideByText("From my phone");
          await c.at(1.8); await c.star(4, 0.75);
          await c.at(4.5); await c.star(3, 0.25); await c.wait(1400); await c.star(3, 0.75);
          await c.still("rate-stars");
        } },
      { say: "Next, guess what the whole family's average score will be. The closest guess earns a point. This part is optional.",
        act: async (c) => {
          await c.scroll(c.el("Guess the group’s score"));
          await c.at(3.5); await c.tap(c.el("Make a guess"));
          await c.at(5.2); for (let i = 0; i < 6; i++) { await c.tap('button[aria-label="Higher"]', { quick: true }); await c.wait(260); }
          await c.still("rate-guess");
        } },
      { say: "Then write a review if you like. Funny, honest, dramatic: it's up to you. You can even add a GIF.",
        act: async (c) => {
          await c.scroll("textarea"); await c.tap("textarea");
          await c.page.keyboard.type("The twist got me! Loved it.", { delay: 55 });
          await c.at(5.4); await c.tap(c.el("Find a GIF"));
          await c.wait(500); await c.tap('input[placeholder="Search KLIPY"]'); await c.page.keyboard.type("popcorn", { delay: 60 });
          await c.wait(2200); await c.scroll(".gif-grid"); await c.wait(500); await c.tap(".gif-grid > *:nth-child(1)");
          await c.wait(500); await c.still("rate-review");
        } },
      { say: "Tap, Save my rating. Your rating stays secret until Sunday night, and you can change it until then.",
        act: async (c) => { await c.at(0.3); await c.tap(c.el("Save my rating")); await c.at(4); await c.still("rate-saved"); } },
      { say: "",
        act: async (c) => { await c.tap(c.dlg("Great!")); } },
    ],
  },
  {
    title: "7 · Scores and mystery reviews",
    beats: [
      { say: "On Sunday night at 9, ratings lock, and the group score comes out. Your next step will say, Read and vote. Tap it.",
        act: async (c) => {
          await c.offcam(async () => { await c.skipUntil(/Sunday 9 PM/, /Dec 6,/); await c.hash("home"); await c.scroll(0); });
          await c.at(4.6); await c.spot(c.el("Read and vote"), 2400); await c.at(7.2); await c.tap(c.el("Read and vote"));
        } },
      { say: "Here's what the family gave it, and how close your guess was! Tap, Read the reviews, to see how everyone's stars added up.",
        act: async (c) => {
          await c.at(2.2); await c.still("scores");
          if (await c.page.locator("dialog[open]").count()) { await c.at(5.6); await c.tap(c.dlg("Read the reviews")); }
          await c.wait(1000); await c.scroll(c.el("Group score")); await c.still("score-bars");
        } },
      { say: "Below are the mystery reviews. Nobody knows who wrote which one until Friday! React with an emoji, or tap Reply to join the conversation.",
        act: async (c) => {
          await c.scroll(c.el("Mystery reviews")); await c.at(4.8); await c.scroll(".review, article:has(button)");
          await c.at(6.8); await c.tap(c.reaction(1)); await c.wait(700); await c.tap(c.reaction(0)); await c.still("reviews");
        } },
      { say: "When you find your favorite, tap, Vote for this one. Voting earns you a point.",
        act: async (c) => { await c.at(1.6); await c.tap(c.el("Vote for this one")); await c.wait(900); await c.confirmIfAsked(); await c.still("voted"); } },
    ],
  },
  {
    title: "8 · Friday's big reveal",
    beats: [
      { say: "Then, on Friday at 6 PM, comes the big reveal. Everyone finds out who wrote each review, and whose review won.",
        act: async (c) => {
          await c.offcam(async () => { await c.skipUntil(/Friday 6 PM/); await c.hash("home"); await c.scroll(0); });
          await c.at(0.4); await c.openLatestMovie();
          await c.at(5); await c.still("reveal-winner");
          await c.at(6.4); await c.tap(c.dlg("See who wrote what"));
          await c.wait(1000); await c.scroll(c.el("Who wrote what")); await c.still("reveal");
        } },
      { say: "The winning review earns three points. And on Sunday night, the next person's turn to pick begins, so the fun keeps rolling.",
        act: async (c) => { await c.at(1); await c.scrollBy(300); } },
    ],
  },
  {
    title: "9 · Points and prizes",
    beats: [
      { say: "So, how do you earn points? One point for rating the movie on time. One for the closest guess. One for voting. And three if your review wins.",
        act: async (c) => { await c.hash("help"); await c.at(0.8); await c.openTopic("How do I earn points?"); await c.still("points"); } },
      { say: "The Standings tab shows everyone's points. Every point is a raffle ticket! At the end of the season, one lucky winner gets the Golden Ticket, to pick any movie they want. And whoever has the most points wins the crown.",
        act: async (c) => { await c.tapTab("Standings"); await c.still("standings"); await c.at(8); await c.scroll(c.el("What are we playing for?")); } },
      { say: "To be in the raffle, rate most of the season's movies on time. Your Standings show exactly how many you need.",
        act: async (c) => { await c.scroll(0); await c.at(2.5); await c.spot(".board li.me, .board", 3000); } },
    ],
  },
  {
    title: "10 · Movies and stats",
    beats: [
      { say: "The Movies tab has every movie the club has watched. Tap one to see its score and reviews. Watched one late? You can still rate it any time. It just won't earn points.",
        act: async (c) => { await c.tapTab("Movies"); await c.still("movies"); await c.at(5); await c.scrollBy(250); } },
      { say: "My Stats shows your own numbers, the badges you've earned, and your taste twin: the person who rates movies most like you.",
        act: async (c) => { await c.tapTab("My Stats"); await c.still("stats"); await c.at(3.5); await c.scroll(c.el("Badges", "Taste twins")); } },
    ],
  },
  {
    title: "11 · Your profile",
    beats: [
      { say: "Now, your Profile. To add a picture of yourself, tap, Add a picture, and choose a photo.",
        act: async (c) => {
          await c.tapTab("Profile"); await c.hideAdmin();
          await c.scroll(c.el("Your picture")); await c.at(4.2); await c.pickPhoto(c.el("Add a picture")); await c.wait(1500); await c.still("picture");
        } },
      { say: "You can also choose your top three favorite movies. Other members might be offered them as a Family Favorite.",
        act: async (c) => { await c.scroll(c.el("Your top 3 favorites")); await c.still("favorites"); } },
      { say: "And choose which notifications you want: all of them, or just the important ones. Tap, Save my profile, when you're done.",
        act: async (c) => { await c.scroll(c.el("Which notifications do you want?")); await c.at(4.5); await c.tap(c.el("Just the important ones")); await c.at(6.3); await c.tap(c.el("All of them")); await c.at(7.5); await c.tap(c.el("Save my profile")); } },
    ],
  },
  {
    title: "12 · Turn on notifications",
    beats: [
      { say: "Turn on notifications, so you never miss your turn. At the bottom of Profile, find, Notifications on this device, and tap, Turn on notifications.",
        act: async (c) => { await c.tapTab("Profile"); await c.realNotifyCard(); await c.scroll(c.el("Notifications on this device")); await c.still("notify"); await c.at(7.5); await c.tap(c.el("Turn on notifications"), { noClick: true }); } },
      { say: "Your phone will ask if that's OK. Tap, Allow.",
        act: async (c) => { await c.permission(); await c.at(1.8); await c.still("notify-allow"); await c.tapXY("allow"); await c.wait(400); await c.permissionDone(); } },
      { say: "Now you'll get a nudge on your phone when it's your turn, when the movie is picked, and when reviews are in.",
        act: async (c) => { await c.at(0.8); await c.banner("🎬 It’s your turn to pick!", "Choose this week’s movie by Tuesday at 8 PM."); await c.at(3); await c.still("notify-banner"); } },
      { say: "One tip for iPhones: notifications only work after you add the club to your home screen. Open the club from that icon first, then turn them on.",
        act: async () => {} },
      { say: "Missed something? Tap Alerts at the top to see all your notifications in one place.",
        act: async (c) => { await c.scroll(0); await c.at(1.2); await c.tap(c.el("Alerts")); await c.wait(900); await c.still("alerts"); } },
    ],
  },
  {
    title: "13 · Getting help",
    beats: [
      { say: "And if you ever get stuck, tap Help at the top of any screen. Tap a question to see its answer, or open the tutorial for a refresher.",
        act: async (c) => { await c.tap(c.el("Help")); await c.wait(800); await c.memberHelp(); await c.still("help"); await c.at(5); await c.scroll(c.el("How does a week work?")); await c.openTopic("How does a week work?"); } },
      { say: "Still stuck? Tap, Message the admin, and you'll get a reply right here in the app.",
        act: async (c) => { await c.memberHelp(); await c.scroll(c.el("Still stuck?")); await c.at(1); await c.spot(c.el("Message the admin"), 3500); } },
    ],
  },
  {
    title: "That's everything!",
    beats: [
      { say: "That's everything! Pick, watch, rate, vote, and most of all, have fun. Grab the popcorn, and we'll see you at the movies!",
        act: async (c) => { await c.go(`${ILL}/title.html?end`); await c.at(6); } },
    ],
  },
];
