# Echo Dungeon Party

Lead a whole party of heroes through the dark, by voice. A free, blind-first Echo game, built on the Echo Dungeon V16 core. It is a separate game: Echo Dungeon V16 and its saved heroes are never touched.

## How to play

Tap anywhere, then talk. Say **who**, then **what**.

| Say | What happens |
| --- | --- |
| "Violet north 3" | One hero walks, up to 5 rooms on one order |
| "Bruno north 2, Jasper south east 5" | Several heroes split up at once |
| "Everyone east 4" | The party walks together |
| "Group up" | Everyone comes to the hero who is acting |
| "Bruno go to Violet" | One hero goes to help another |
| "Everyone attack" | Every hero in a fight attacks |
| "Bruno defend, Violet fireball" | Different orders in one breath |
| "Violet health potion" | She drinks one that her group shares |
| "How many potions do we have?" / "How much gold do we have?" | What each group shares |
| "Bruno give Violet the ring" | Heroes in the same room hand things over |
| "Who is wearing the ring?" / "Who has the mask?" / "Who is wearing what?" | Whose it is, and what to say to put it on |
| "Experience" | Every hero's level and experience |
| "Violet read book" | Learns a skill. A book only teaches its own class |
| "Rings" / "How many rings does Violet have?" | How many each hero has, and what they heal |
| "Jasper wear mask" / "Bruno remove ring" | Putting things on and taking rings off |
| "Party" / "Where is Jasper?" / "What have we found?" | Reports |
| "Open story" / "Close story" | Shows or hides everything the narrator said, like the Story button |
| "Story back" / "Story forward" / "Story start" / "Story end" | Reads earlier or later parts aloud, and shows them |
| "Hub" | Back to the Echo Hub |

Say "help" for the rest.

## Saving

The game asks for your name, and saves your party under it after every order. Several people can share one phone. Say "load Lisa", "list saves", "delete save Lisa" (it asks first), "save Bob" to rename your party, or "new player". The words are the same in every Echo game.

## Rules of the party

- Two to four heroes, one dungeon floor of 12 by 12 rooms.
- Heroes in the same room share gold and potions. A hero who leaves takes an equal share: a third for one of three. Shares go back together when heroes meet.
- Eight directions, 5 rooms at most per order. A walk stops when a fight starts.
- A fight belongs to a room. Each hero there acts once, then the enemies act.
- Heroes elsewhere can come to help. Walking or meditating while others fight gives the enemies a turn.
- A shrine blesses every hero, wherever they are.
- A Ring of Regeneration heals its wearer by 50 every round of a fight. More rings heal more.
- One Crystal of Experience doubles experience for the whole party.
- Whoever fights shares the experience, so going alone is riskier but teaches more.
- A fallen hero can be helped up from the same room. If everyone falls, the party wakes at the entrance and loses half its gold.
- Nobody can flee from the boss, and everyone must reach the stairs to go down.

## Files

The numbers are the load order, and all files share one scope.

- `01` to `06` are exact copies from Echo Dungeon V16. Please don't edit them here, so V16 fixes can be copied straight in.
- `07-party.js`: who is in the party, who is acting, speaking, saving
- `08-party-walk.js`: walking, finding the way, stairs. `MAX_STEPS` in `07` sets the 5 rooms.
- `09-party-fight.js`: fights
- `10-party-orders.js`: understanding what was said
- `11-main.js`: start-up, tapping, microphone, map
- `12-party-gear.js`: who has what, who wears it, and the mana and health it gives
- `13-party-shares.js`: sharing gold and potions, splitting them and putting them back together
- `echo-hub-link.js`: the shared link to the Echo Hub

To test without a microphone, add `#type` to the address.
