// Movies for practice mode and tests. Real movies, but the scores, "fame" and details were written from memory,
// so treat them as approximate. The live club will use real data (see docs/areas/club.md).
// title|year|minutes|rating|genres|director|actors|critics|audience|fame|tags|one-line story
const ROWS = `
Die Hard|1988|132|R|action,thriller|John McTiernan|Bruce Willis|94|94|3|franchise,book|A New York cop takes on thieves in a Los Angeles skyscraper on Christmas Eve.
Mad Max: Fury Road|2015|120|R|action,scifi|George Miller|Tom Hardy|97|86|3|bestpic,sequel|A desert chase across a ruined world that barely stops for breath.
John Wick|2014|101|R|action,thriller|Chad Stahelski|Keanu Reeves|86|81|3|franchise|A retired hitman comes back for revenge.
Speed|1994|116|R|action,thriller|Jan de Bont|Keanu Reeves,Sandra Bullock|95|76|3||A city bus will explode if it slows below 50 miles an hour.
The Fugitive|1993|130|PG-13|action,mystery,thriller|Andrew Davis|Harrison Ford|96|89|3|bestpic|A wrongly convicted doctor hunts his wife’s real killer.
Air Force One|1997|124|R|action,thriller|Wolfgang Petersen|Harrison Ford|79|66|3||The president fights back when his plane is hijacked.
The Bourne Identity|2002|119|PG-13|action,thriller,mystery|Doug Liman|Matt Damon|84|93|3|book,franchise|A man with no memory discovers he is very good at fighting.
Gladiator|2000|155|R|action,war|Ridley Scott|Russell Crowe|80|87|3|bestpic,franchise|A betrayed general becomes a champion of the Roman arena.
Man on Fire|2004|146|R|action,thriller|Tony Scott|Denzel Washington|39|89|3|book|A bodyguard goes after the kidnappers of a girl he protected.
Top Gun: Maverick|2022|130|PG-13|action|Joseph Kosinski|Tom Cruise|96|99|3|bestpic,sequel|Maverick trains young pilots for a nearly impossible mission.
True Lies|1994|141|R|action,comedy|James Cameron|Arnold Schwarzenegger|72|76|3||A spy’s wife thinks he sells computers.
The Terminator|1984|107|R|action,scifi|James Cameron|Arnold Schwarzenegger|90|89|3|franchise|A machine from the future hunts the mother of a future hero.
Aliens|1986|137|R|action,scifi,horror|James Cameron|Sigourney Weaver|94|94|3|sequel|Ripley returns to the alien planet with a team of marines.
The Abyss|1989|140|PG-13|scifi,adventure|James Cameron|Ed Harris|88|83|2||A dive crew finds something strange on the ocean floor.
Titanic|1997|194|PG-13|romance,war|James Cameron|Leonardo DiCaprio,Kate Winslet|88|69|3|bestpic|Two strangers fall in love aboard the doomed ship.
Groundhog Day|1993|101|PG|comedy,romance|Harold Ramis|Bill Murray|94|88|3||A grumpy weatherman has to live the same day over and over.
Hot Fuzz|2007|121|R|comedy,action,mystery|Edgar Wright|Simon Pegg|91|89|2||A star London cop is sent to a suspiciously perfect village.
Game Night|2018|100|R|comedy,mystery|John Francis Daley|Jason Bateman|85|66|2||A couples’ game night turns into a real kidnapping.
School of Rock|2003|109|PG-13|comedy,musical|Richard Linklater|Jack Black|92|64|3||A fake substitute teacher turns his class into a rock band.
The Birdcage|1996|117|R|comedy|Mike Nichols|Robin Williams|84|82|2||A couple hide who they are to impress their son’s future in-laws.
Mrs. Doubtfire|1993|125|PG-13|comedy|Chris Columbus|Robin Williams|70|77|3|book|A divorced dad dresses up as a nanny to see his kids.
Step Brothers|2008|98|R|comedy|Adam McKay|Will Ferrell|55|69|3||Two grown men become stepbrothers and instant enemies.
The Princess Bride|1987|98|PG|adventure,comedy,romance|Rob Reiner|Cary Elwes|96|94|3|book|A farm boy, a princess, a giant and a great sword fight.
Palm Springs|2020|90|R|comedy,romance,scifi|Max Barbakow|Andy Samberg|94|88|1||Two wedding guests are stuck in the same day together.
Sing Street|2016|106|PG-13|comedy,musical,romance|John Carney|Ferdia Walsh-Peelo|95|92|1||A Dublin teenager starts a band to impress a girl.
The Nice Guys|2016|116|R|comedy,mystery,action|Shane Black|Ryan Gosling,Russell Crowe|91|79|1||Two mismatched detectives stumble through 1970s Los Angeles.
Midnight Run|1988|126|R|comedy,action|Martin Brest|Robert De Niro|95|89|1||A bounty hunter has to get a nervous accountant across the country.
Clue|1985|94|PG|comedy,mystery|Jonathan Lynn|Tim Curry|72|86|2||Six guests, one mansion and a lot of murder weapons.
Se7en|1995|127|R|mystery,thriller|David Fincher|Brad Pitt,Morgan Freeman|84|95|3||Two detectives chase a killer inspired by the seven deadly sins.
Zodiac|2007|157|R|mystery,thriller|David Fincher|Jake Gyllenhaal|90|77|2|true,book|A cartoonist becomes obsessed with an unsolved case.
Gone Girl|2014|149|R|mystery,thriller|David Fincher|Ben Affleck|88|87|3|book|A wife disappears and everyone suspects her husband.
The Social Network|2010|120|PG-13||David Fincher|Jesse Eisenberg|96|86|3|bestpic,true,book|The friendships and lawsuits behind Facebook.
The Game|1997|129|R|thriller,mystery|David Fincher|Michael Douglas|77|84|1||A rich man’s birthday present takes over his whole life.
Knives Out|2019|130|PG-13|mystery,comedy|Rian Johnson|Daniel Craig|97|92|3|franchise|A detective questions a wealthy family after a birthday death.
L.A. Confidential|1997|138|R|mystery,thriller|Curtis Hanson|Russell Crowe|99|94|2|bestpic,book|Three very different cops investigate one bloody night.
Wind River|2017|107|R|mystery,thriller|Taylor Sheridan|Jeremy Renner|87|90|1||A tracker helps investigate a death in snowy Wyoming.
Prisoners|2013|153|R|mystery,thriller|Denis Villeneuve|Hugh Jackman|81|87|2||A father takes matters into his own hands when his daughter vanishes.
Arrival|2016|116|PG-13|scifi|Denis Villeneuve|Amy Adams|94|82|3|bestpic,book|A language expert tries to talk with visitors from space.
Sicario|2015|121|R|thriller,action|Denis Villeneuve|Emily Blunt|92|85|2|franchise|An FBI agent is pulled into the war on drug cartels.
Dune|2021|155|PG-13|scifi,adventure|Denis Villeneuve|Timothée Chalamet|83|90|3|bestpic,book,franchise|A noble family is sent to rule a dangerous desert planet.
Ex Machina|2014|108|R|scifi,thriller|Alex Garland|Oscar Isaac|92|86|2||A programmer is asked to test whether a robot can truly think.
District 9|2009|112|R|scifi,action|Neill Blomkamp|Sharlto Copley|90|82|2|bestpic|Stranded aliens are forced into a South African camp.
Looper|2012|119|R|scifi,action|Rian Johnson|Bruce Willis|93|82|2||A hitman is told to take out his older self.
Coherence|2013|89|NR|scifi,thriller|James Ward Byrkit|Emily Baldoni|88|81|1||A comet passes during a dinner party and reality cracks.
The Martian|2015|144|PG-13|scifi,adventure|Ridley Scott|Matt Damon|91|91|3|bestpic,book|A stranded astronaut has to survive on Mars with science.
Alien|1979|117|R|scifi,horror|Ridley Scott|Sigourney Weaver|93|94|3|franchise|A spaceship crew brings back something deadly.
Blade Runner|1982|117|R|scifi,mystery|Ridley Scott|Harrison Ford|89|91|3|book,franchise|A detective hunts humanlike robots in a rainy future city.
Inception|2010|148|PG-13|scifi,action|Christopher Nolan|Leonardo DiCaprio|87|91|3|bestpic|A thief who steals ideas from dreams is asked to plant one.
The Prestige|2006|130|PG-13|mystery,thriller|Christopher Nolan|Hugh Jackman,Christian Bale|77|92|3|book|Two rival magicians will do anything to outdo each other.
Memento|2000|113|R|mystery,thriller|Christopher Nolan|Guy Pearce|94|94|2||A man who can’t make new memories hunts a killer.
Dunkirk|2017|106|PG-13|war|Christopher Nolan|Tom Hardy|92|81|3|bestpic,true|Soldiers trapped on a French beach wait for rescue.
Oppenheimer|2023|180|R|war|Christopher Nolan|Cillian Murphy,Matt Damon|93|91|3|bestpic,true,book|The scientist who led the race to build the atomic bomb.
Jaws|1975|124|PG|thriller,adventure,horror|Steven Spielberg|Roy Scheider|97|90|3|bestpic,book,franchise|A police chief, a scientist and a fisherman hunt a shark.
Jurassic Park|1993|127|PG-13|scifi,adventure|Steven Spielberg|Sam Neill,Samuel L. Jackson|91|91|3|book,franchise|A dinosaur theme park goes very wrong.
Catch Me If You Can|2002|141|PG-13|mystery,comedy|Steven Spielberg|Leonardo DiCaprio,Tom Hanks|96|89|3|true,book|An FBI agent chases a teenage con artist.
Minority Report|2002|145|PG-13|scifi,mystery,action|Steven Spielberg|Tom Cruise|89|80|3|book|A cop who arrests future criminals becomes one of them.
Bridge of Spies|2015|142|PG-13|war,thriller|Steven Spielberg|Tom Hanks|91|87|2|bestpic,true|A lawyer negotiates a Cold War prisoner swap.
Hook|1991|142|PG|adventure,comedy|Steven Spielberg|Robin Williams,Julia Roberts|29|76|3|book|A grown-up Peter Pan has to return to Neverland.
Goodfellas|1990|145|R|mystery|Martin Scorsese|Robert De Niro|94|97|3|bestpic,true,book|The rise and fall of a young man in the mob.
The Departed|2006|151|R|mystery,thriller|Martin Scorsese|Leonardo DiCaprio,Matt Damon,Jack Nicholson|91|94|3|bestpic|A mole in the police and a mole in the mob hunt each other.
Hugo|2011|126|PG|adventure,mystery|Martin Scorsese|Ben Kingsley|93|78|2|bestpic,book|An orphan living in a Paris train station solves a mystery.
The Aviator|2004|170|PG-13|war|Martin Scorsese|Leonardo DiCaprio,Cate Blanchett|86|79|2|bestpic,true|The daring and troubled life of Howard Hughes.
Rear Window|1954|112|PG|mystery,thriller|Alfred Hitchcock|James Stewart,Grace Kelly|98|95|2|book|A man stuck at home thinks he saw a murder across the way.
North by Northwest|1959|136|NR|thriller,mystery,adventure|Alfred Hitchcock|Cary Grant|97|94|2||An ad man is mistaken for a spy and has to run.
Psycho|1960|109|R|horror,mystery,thriller|Alfred Hitchcock|Anthony Perkins|97|95|3|book,franchise|A woman on the run stops at the wrong motel.
12 Angry Men|1957|96|NR|mystery|Sidney Lumet|Henry Fonda|100|97|2|bestpic|One juror asks eleven others to think again.
Charade|1963|113|NR|mystery,romance,comedy|Stanley Donen|Audrey Hepburn,Cary Grant|94|91|1||A widow in Paris is chased for money she can’t find.
The Guns of Navarone|1961|158|NR|war,adventure|J. Lee Thompson|Gregory Peck|92|84|1|bestpic,book|A small team has to destroy two enormous German guns.
The Great Escape|1963|172|NR|war,adventure|John Sturges|Steve McQueen|94|95|2|true,book|Prisoners of war dig their way toward freedom.
The Magnificent Seven|1960|128|NR|western,action|John Sturges|Yul Brynner|89|88|2|franchise|Seven gunfighters defend a poor village.
Butch Cassidy and the Sundance Kid|1969|110|PG|western|George Roy Hill|Paul Newman,Robert Redford|89|92|2|bestpic,true|Two charming outlaws run out of places to hide.
Tombstone|1993|130|R|western,action|George P. Cosmatos|Kurt Russell|76|94|3|true|Wyatt Earp and Doc Holliday face a gang of outlaws.
3:10 to Yuma|2007|122|R|western|James Mangold|Russell Crowe,Christian Bale|89|86|2|book|A rancher has to get a captured outlaw to a train.
True Grit|2010|110|PG-13|western|Joel Coen|Jeff Bridges,Matt Damon|95|85|2|bestpic,book|A girl hires a gruff marshal to find her father’s killer.
Unforgiven|1992|130|R|western|Clint Eastwood|Clint Eastwood,Morgan Freeman|96|93|2|bestpic|A retired gunslinger takes one last job.
Gran Torino|2008|116|R|thriller|Clint Eastwood|Clint Eastwood|81|90|3||A grumpy veteran gets to know the family next door.
In the Line of Fire|1993|128|R|thriller,action|Wolfgang Petersen|Clint Eastwood|96|78|2||A Secret Service agent gets a second chance to save a president.
Glory|1989|122|R|war|Edward Zwick|Denzel Washington,Morgan Freeman|95|93|2|true,book|One of the first Black regiments in the Civil War.
1917|2019|119|R|war|Sam Mendes|George MacKay|88|88|3|bestpic|Two soldiers race to deliver a message that could save 1,600 men.
Hacksaw Ridge|2016|139|R|war|Mel Gibson|Andrew Garfield|84|91|2|bestpic,true|A medic who won’t carry a gun saves dozens of soldiers.
The Patriot|2000|165|R|war,action|Roland Emmerich|Mel Gibson|62|81|3||A farmer is pulled into the American Revolution.
Training Day|2001|122|R|thriller,mystery|Antoine Fuqua|Denzel Washington|74|89|3||A rookie’s first day with a very crooked detective.
Inside Man|2006|129|R|mystery,thriller|Spike Lee|Denzel Washington,Jodie Foster|86|85|2||A detective matches wits with a clever bank robber.
Moneyball|2011|133|PG-13|sports|Bennett Miller|Brad Pitt|94|86|3|bestpic,true,book|A baseball team tries to win with math instead of money.
Ocean’s Eleven|2001|116|PG-13|mystery,comedy|Steven Soderbergh|George Clooney,Brad Pitt,Julia Roberts,Matt Damon|83|80|3|franchise|Eleven thieves plan to rob three casinos in one night.
Snatch|2000|104|R|comedy,mystery|Guy Ritchie|Brad Pitt|74|93|2||A stolen diamond, crooked boxing and one very strange dog.
Erin Brockovich|2000|131|R|mystery|Steven Soderbergh|Julia Roberts|85|81|3|bestpic,true|A single mom takes on a huge power company.
Notting Hill|1999|124|PG-13|romance,comedy|Roger Michell|Julia Roberts,Hugh Grant|83|79|3||A bookseller falls for the world’s most famous actress.
About Time|2013|123|R|romance,comedy,scifi|Richard Curtis|Domhnall Gleeson|70|82|1||A young man can travel through his own past.
Crazy, Stupid, Love|2011|118|PG-13|romance,comedy|Glenn Ficarra|Ryan Gosling,Emma Stone,Steve Carell|79|78|3||A newly single dad takes lessons from a ladies’ man.
La La Land|2016|128|PG-13|musical,romance|Damien Chazelle|Ryan Gosling,Emma Stone|91|81|3|bestpic|An actress and a jazz pianist fall in love in Los Angeles.
The Greatest Showman|2017|105|PG|musical|Michael Gracey|Hugh Jackman|57|86|3|true|The showman who invented the modern circus.
Chicago|2002|113|PG-13|musical,mystery|Rob Marshall|Renée Zellweger|87|83|2|bestpic|Two jailed performers compete for headlines.
Little Shop of Horrors|1986|94|PG-13|musical,comedy,horror|Frank Oz|Rick Moranis|91|79|2||A shy florist raises a plant with a terrible appetite.
Singin’ in the Rain|1952|103|G|musical,romance,comedy|Stanley Donen|Gene Kelly|100|95|2||Silent movie stars struggle to switch to sound.
The Iron Giant|1999|86|PG|animation,scifi|Brad Bird|Vin Diesel|96|90|2|book|A boy befriends a giant robot from space.
Ratatouille|2007|111|G|animation,comedy|Brad Bird|Patton Oswalt|96|87|3||A rat dreams of becoming a great Paris chef.
Coraline|2009|100|PG|animation,horror,adventure|Henry Selick|Dakota Fanning|91|74|3|book|A girl finds a secret door to a too-perfect world.
Spider-Man: Into the Spider-Verse|2018|117|PG|animation,action|Bob Persichetti|Shameik Moore|97|93|3|franchise|A Brooklyn teen meets Spider-heroes from other worlds.
The Wild Robot|2024|102|PG|animation,adventure|Chris Sanders|Lupita Nyong’o|97|98|3|book,franchise|A stranded robot raises an orphaned goose.
Puss in Boots: The Last Wish|2022|102|PG|animation,adventure,comedy|Joel Crawford|Antonio Banderas|95|94|3|sequel|A hero with one life left hunts for a magic wish.
Miracle|2004|135|PG|sports|Gavin O’Connor|Kurt Russell|81|90|2|true|The 1980 US hockey team takes on the Soviets.
Warrior|2011|140|PG-13|sports|Gavin O’Connor|Tom Hardy|84|92|1||Two estranged brothers enter the same fighting tournament.
A League of Their Own|1992|128|PG|sports,comedy|Penny Marshall|Tom Hanks|81|83|3|true|Women play professional baseball during World War II.
Ford v Ferrari|2019|152|PG-13|sports|James Mangold|Matt Damon,Christian Bale|92|98|3|bestpic,true|An American team tries to beat Ferrari at Le Mans.
Rush|2013|123|R|sports|Ron Howard|Chris Hemsworth|88|88|1|true|Two Formula 1 rivals push each other to the edge.
Cinderella Man|2005|144|PG-13|sports|Ron Howard|Russell Crowe|80|91|2|true|A Depression-era boxer gets one more chance.
Apollo 13|1995|140|PG|adventure,thriller|Ron Howard|Tom Hanks|96|87|3|bestpic,true,book|Three astronauts have to get home in a damaged ship.
A Quiet Place|2018|90|PG-13|horror,thriller|John Krasinski|Emily Blunt|96|83|3|franchise|A family has to live in silence to survive.
The Others|2001|104|PG-13|horror,mystery|Alejandro Amenábar|Nicole Kidman|84|77|2||A mother believes her dark old house is haunted.
Get Out|2017|104|R|horror,thriller|Jordan Peele|Daniel Kaluuya|98|86|3|bestpic|Meeting his girlfriend’s parents goes badly wrong.
Misery|1990|107|R|horror,thriller|Rob Reiner|Kathy Bates|91|90|2|book|An injured writer is rescued by his biggest fan.
Free Solo|2018|100|PG-13|documentary,sports|Elizabeth Chai Vasarhelyi|Alex Honnold|97|93|2|true|A climber attempts a 3,000-foot cliff with no rope.
Apollo 11|2019|93|G|documentary|Todd Douglas Miller|Neil Armstrong|99|90|1|true|The Moon landing, told with restored footage.
Won’t You Be My Neighbor?|2018|94|PG-13|documentary|Morgan Neville|Fred Rogers|97|94|2|true|The life and kindness of Mister Rogers.
Searching for Sugar Man|2012|86|PG-13|documentary,mystery|Malik Bendjelloul|Rodriguez|95|92|1|true|Two fans look for a forgotten singer.
Stand by Me|1986|89|R|adventure|Rob Reiner|Wil Wheaton|92|94|3|book|Four boys set out to find something in the woods.
A Few Good Men|1992|138|R|thriller,mystery|Rob Reiner|Tom Cruise,Jack Nicholson|84|89|3|bestpic|A young Navy lawyer takes on a powerful colonel.
Edge of Tomorrow|2014|113|PG-13|scifi,action|Doug Liman|Tom Cruise|91|90|3|book|A soldier relives the same alien battle every day.
Big|1988|104|PG|comedy|Penny Marshall|Tom Hanks|98|82|3||A boy wishes to be big and wakes up a grown man.
Cast Away|2000|143|PG-13|adventure|Robert Zemeckis|Tom Hanks|88|84|3||A plane crash leaves a man alone on an island.
Back to the Future|1985|116|PG|scifi,comedy,adventure|Robert Zemeckis|Michael J. Fox|93|95|3|franchise|A teenager accidentally travels to 1955.
Who Framed Roger Rabbit|1988|104|PG|comedy,mystery,animation|Robert Zemeckis|Bob Hoskins|96|84|3|book|A detective helps a cartoon star accused of murder.
Contact|1997|150|PG|scifi|Robert Zemeckis|Jodie Foster|68|78|2|book|A scientist picks up a message from deep space.
Miss Congeniality|2000|111|PG-13|comedy,action|Donald Petrie|Sandra Bullock|41|73|3|franchise|A clumsy FBI agent goes undercover in a beauty pageant.
The Blind Side|2009|129|PG-13|sports|John Lee Hancock|Sandra Bullock|66|85|3|bestpic,true,book|A homeless teenager finds a family and football.
The Devil Wears Prada|2006|109|PG-13|comedy|David Frankel|Meryl Streep,Anne Hathaway|75|76|3|book,franchise|A new graduate works for a terrifying fashion editor.
Doubt|2008|104|PG-13|mystery|John Patrick Shanley|Meryl Streep|79|78|1||A nun suspects a priest but can’t prove it.
The Untouchables|1987|119|R|mystery,action|Brian De Palma|Kevin Costner,Robert De Niro|83|89|2|book|Eliot Ness builds a team to bring down Al Capone.
WarGames|1983|114|PG|thriller,scifi|John Badham|Matthew Broderick|94|76|1||A teenage hacker nearly starts a war by accident.
Heat|1995|170|R|mystery,action|Michael Mann|Al Pacino,Robert De Niro|84|94|3||A master thief and an obsessed detective close in on each other.
Collateral|2004|120|R|thriller,action|Michael Mann|Tom Cruise,Jamie Foxx|86|84|2||A taxi driver’s passenger turns out to be a hitman.
The Truman Show|1998|103|PG|comedy,scifi|Peter Weir|Jim Carrey|94|89|3||A man slowly realizes his whole life is a TV show.
The Mummy|1999|125|PG-13|adventure,action|Stephen Sommers|Brendan Fraser|62|75|3|franchise|Explorers wake something terrible in an ancient tomb.
Stardust|2007|127|PG-13|adventure,romance|Matthew Vaughn|Claire Danes|77|86|1|book|A young man crosses into a magic land to fetch a fallen star.
The Count of Monte Cristo|2002|131|PG-13|adventure|Kevin Reynolds|Jim Caviezel|74|88|1|book|A betrayed sailor returns rich and ready for revenge.
Holes|2003|117|PG|adventure,comedy|Andrew Davis|Shia LaBeouf|78|76|2|book|Boys at a desert camp are made to dig, and not for exercise.
Hell or High Water|2016|102|R|western,mystery,thriller|David Mackenzie|Chris Pine,Jeff Bridges|97|88|1|bestpic|Two brothers rob banks to save the family ranch.
Paddington 2|2017|103|PG|comedy,adventure|Paul King|Ben Whishaw|99|88|2|book,sequel|A polite bear is framed for stealing a pop-up book.
Venom|2018|112|PG-13|action,scifi|Ruben Fleischer|Tom Hardy|30|80|3|franchise|A reporter shares his body with a hungry alien.
Star Wars: The Last Jedi|2017|152|PG-13|scifi,adventure|Rian Johnson|Daisy Ridley|91|42|3|sequel|Rey looks to Luke Skywalker for help.
Uncut Gems|2019|135|R|thriller|Josh Safdie|Adam Sandler|91|52|2||A jeweler’s risky bets pile up all at once.
The Super Mario Bros. Movie|2023|92|PG|animation,adventure,comedy|Aaron Horvath|Chris Pratt|59|95|3|franchise|Two plumbers fall into a mushroom kingdom.
The Holdovers|2023|133|R|comedy|Alexander Payne|Paul Giamatti|97|92|2|bestpic|A teacher, a student and a cook are stuck at school for Christmas.
Spirited|2022|127|PG-13|musical,comedy|Sean Anders|Will Ferrell|69|81|1||The Christmas Carol ghosts pick the wrong man to haunt.
Conclave|2024|120|PG|thriller,mystery|Edward Berger|Ralph Fiennes|93|86|2|bestpic,book|Secrets come out as cardinals choose a new pope.
Twisters|2024|122|PG-13|action,adventure|Lee Isaac Chung|Daisy Edgar-Jones|75|91|3|sequel|Rival storm chasers race into Oklahoma’s worst storms.
Wicked|2024|160|PG|musical,adventure|Jon M. Chu|Cynthia Erivo|88|95|3|bestpic,book,franchise|How two very different witches of Oz became friends.
A Real Pain|2024|90|R|comedy|Jesse Eisenberg|Kieran Culkin|96|82|1||Two mismatched cousins take a trip to Poland.
`.trim();

const list = (s) => (s ? s.split(",") : []);

export const FILMS = Object.fromEntries(ROWS.split("\n").map((row) => {
  const [title, year, runtime, certification, genres, director, actors, critic, audience, fame, tags, story] = row.split("|");
  const id = `${title}-${year}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return [id, {
    id, title, year: Number(year), runtime: Number(runtime), certification, story,
    genres: list(genres), directors: list(director), actors: list(actors), tags: list(tags),
    critic: Number(critic), audience: Number(audience), fame: Number(fame), poster: null,
  }];
}));
