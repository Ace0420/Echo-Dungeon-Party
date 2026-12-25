// ============================================================
// ECHO DUNGEON: THE PARTY - PART 10
// Understanding orders
//
// An order is: who, then what.
//   "Violet north 3"
//   "Bruno and Violet east 2 then south 1"
//   "Bruno attack, Violet fireball, Jasper defend"
//   "everyone attack"
// With no name, the hero who acted last does it.
// ============================================================

const NUMBERS = {
    one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, tree: 3, free: 3, four: 4, for: 4, fore: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10
};
const EVERYONE = /^(everyone|everybody|every one|all|both|party|we|us|together)$/;
// Words that point at a hero without giving them the order: "go to Bruno".
const POINTING = /^(to|with|of|is|join|follow|find|reach|give|hand|pass|help|revive|rescue|up|where|where's|wheres|toward|towards|beside|by|near|for|heal)$/;

// ------------------------------------------------------------
// HEARING NAMES
// Phones often mishear names, so a near miss counts, as long as
// the word is not one the game already uses for something else.
// ------------------------------------------------------------

const GAME_WORDS = new Set(('north south east west northeast northwest southeast southwest forward back backward left right ' +
    'attack fight defend block guard protect special ability cast spell spells potion health mana drink heal use flee run escape ' +
    'retreat wait pass open chest loot search look around where what who fountain shrine pray merchant shop trade buy sell junk ' +
    'leave exit stairs down descend status stats party inventory items gear equip wear remove ring read book learn meditate rest ' +
    'give hand help revive rescue go walk move come group gather regroup everyone everybody all both then and the to with save load ' +
    'new game hint repeat again found boss entrance hero next switch enemies enemy one two three four five six seven eight nine ten ' +
    'steps spaces rooms yes no male female human elf dwarf orc halfling warrior mage rogue make own quick start continue lockpicks ' +
    'way far every here there have has is are toward follow join hit strike this that not wearing wears carrying anyone anybody bag')
    .split(' '));
[...Object.values(equipment).flat(), ...merchantItems, ...treasures, ...rings, ...abilities]
    .forEach(i => i.name.toLowerCase().split(/[^a-z]+/).forEach(w => GAME_WORDS.add(w)));

function distance(a, b) {       // how many letters differ
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) {
            next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        row = next;
    }
    return row[b.length];
}

function heroNamed(word, strict) {
    const w = word.replace(/'s$/, '');
    const exact = party.heroes.find(h => h.name.toLowerCase() === w);
    if (exact || strict || w.length < 4 || GAME_WORDS.has(w)) return exact || null;
    return party.heroes.find(h => distance(h.name.toLowerCase(), w) <= (h.name.length >= 6 ? 2 : 1)) || null;
}

function tidy(text) {
    return ' ' + text.toLowerCase()
        .replace(/[^a-z0-9' ]+/g, ' ')
        .replace(/([a-z])(\d)/g, '$1 $2')
        .replace(/\b(please|okay|ok|hey|um|uh|now|let's|lets)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/\bhero (?:number )?(1|2|3|4|one|two|to|too|three|four|for)\b/g, (all, n) => {
            const h = party.heroes[(NUMBERS[n] || Number(n)) - 1];
            return h ? h.name.toLowerCase() : all;
        })
        .replace(/\b(north|south) (east|west)\b/g, '$1$2')
        .replace(/\s+/g, ' ').trim() + ' ';
}

// Splits what was heard into orders: [{ who: [heroes], words: '...' }]
function splitOrders(text, strict) {
    const orders = [];
    let now = { who: [], words: [] };
    tidy(text).trim().split(' ').forEach((w, i, all) => {
        const before = all[i - 1] || '';
        const target = POINTING.test(before);
        const hero = !target && heroNamed(w, strict);
        const everyone = !target && EVERYONE.test(w) && !/^(all|us|we|party|both|together)$/.test(w) ||
            (EVERYONE.test(w) && !now.who.length && !now.words.length && all.length > 1);
        if (hero || everyone) {
            if (now.words.length) { orders.push(now); now = { who: [], words: [] }; }
            if (everyone) { now.who = party.heroes.slice(); now.all = true; }
            else if (!now.who.includes(hero)) now.who.push(hero);
            return;
        }
        if (w === 'and' && !now.words.length) return;
        now.words.push(w);
    });
    if (now.who.length || now.words.length) orders.push(now);
    return orders.map(o => ({ who: o.who, all: o.all, words: o.words.join(' ').replace(/ and$/, '') }));
}

// The hero a sentence points at: "help Violet", "go to Bruno"
function pointedHero(words, not) {
    for (const w of words.split(' ')) {
        const h = heroNamed(w);
        if (h && h !== not) return h;
    }
    return null;
}

// "north 3 then east 2" becomes five steps. Null if it is not a walk.
function parseWalk(words) {
    const w = words.split(' ').map(x => ({ forward: 'north', backward: 'south', backwards: 'south', left: 'west', right: 'east' }[x] || x));
    const steps = [];
    let asked = 0;
    const far = /\b(all the way|far|until)\b/.test(words);
    const number = x => /^\d+$/.test(x) ? Number(x) : NUMBERS[x] || 0;
    let used = -1;
    w.forEach((x, i) => {
        if (!DIRECTIONS[x]) return;
        let n = number(w[i + 1] || '');
        if (n) used = i + 1;
        else {
            // "three spaces north"
            let j = i - 1;
            while (j > used && /^(spaces?|rooms?|steps?|the)$/.test(w[j])) j--;
            if (j > used && !/^(to|too|for)$/.test(w[j])) n = number(w[j] || '');
            used = Math.max(used, i);
        }
        n = n || (far ? MAX_STEPS : 1);
        asked += n;
        for (let k = 0; k < n && steps.length < MAX_STEPS; k++) steps.push(x);
    });
    if (!steps.length) return null;
    steps.tooFar = asked > MAX_STEPS;
    return steps;
}

// ------------------------------------------------------------
// THE FRONT DOOR
// V16's microphone calls processCommand with what it heard.
// ------------------------------------------------------------

const coreCommand = processCommand;

processCommand = function (command) {
    const text = String(command || '').trim();
    if (!text) return;
    let lines;
    if (lastSaid.length && /\b(say again|repeat|again please|what did you say)\b/i.test(text)) {
        lines = lastSaid;
    } else {
        lines = capture(() => {
            if (party.stage === 'playing') playOrder(text); else setupOrder(text.toLowerCase());
        });
        saveParty();
    }
    sayAll(lines);
    drawMap();
};

// ------------------------------------------------------------
// BEFORE THE ADVENTURE
// ------------------------------------------------------------

const OFFER = 'Say quick start to play with Bruno the dwarf warrior, Violet the elf sorceress, and Jasper the halfling rogue. Or say make my own.';

const NEW_PLAYER = /\bnew (player|party|hero|game)\b|\bstart over\b/;

// Asks who is playing, before a new party is made.
function askPlayer() {
    party.stage = 'name';
    speak('What is your name? Your party is saved under it.');
}

function loadParty(save) {
    const s = readSave(save.key);
    if (!s) { speak('That save could not be opened.'); return; }
    resumeParty(s);
    speak(`Welcome back, ${party.player}!`);
    tellParty();
}

// Load, list saves and delete save work at any time.
// Returns true when the words were one of these.
let deleting = null;
function saveOrder(cmd) {
    if (deleting) {
        const save = deleting;
        deleting = null;
        if (/\b(yes|yeah|yep|sure)\b/.test(cmd)) {
            try { localStorage.removeItem(save.key); } catch (e) {}
            speak(`${save.name} is erased.`);
            if (party.stage === 'resume' && !savedParties().length) askPlayer();
        } else speak(`${save.name} is kept.`);
        return true;
    }
    if (/\b(list|what|which|hear)\b.*\b(saves?|saved|parties)\b/.test(cmd)) { tellSaves(); return true; }
    const wants = /\b(delete|erase|load)\b/.exec(cmd);
    if (!wants) return false;
    const who = plainName(cmd.slice(wants.index + wants[0].length).replace(/'s?\b/g, '').replace(/\b(saves?|saved|party|game|the|for)\b/g, ' '));
    if (!who) {
        if (wants[1] === 'load') tellSaves(); else speak('Say delete save, then the player\'s name.');
        return true;
    }
    const save = findSave(who);
    if (!save) { speak(`There is no saved party for ${who}. Say list saves to hear them.`); return true; }
    const current = party.stage === 'playing' && save.plain === plainName(party.player);
    if (wants[1] === 'load') {
        if (current) speak(`You are already playing ${save.name}'s party.`); else loadParty(save);
    } else if (current) {
        speak('That is the party you are playing now. Load another one, or say new player, before you delete it.');
    } else {
        deleting = save;
        speak(`This erases ${save.line.replace(':', ',').replace(/\.$/, '')}. It cannot be undone. Say yes to erase, or no to keep ${save.name}.`);
    }
    return true;
}

// "Save Bob" puts this party under the name Bob. Plain "save" changes
// nothing, and neither does "save Violet", which means the hero.
function renameParty(cmd) {
    const name = plainName(cmd.split(/\bsave\b/)[1].replace(/\b(game|party|as|the|my|our|it|now|this|progress)\b/g, ' '));
    if (!name || name === plainName(party.player) || name.split(' ').some(w => heroNamed(w) || GAME_WORDS.has(w))) return;
    if (findSave(name)) { speak(`You already have a saved game named ${findSave(name).name}, so your party keeps its name.`); return; }
    const old = SAVE_KEY + plainName(party.player);
    party.player = titleCase(name);
    saveParty();
    try { if (localStorage.getItem(SAVE_KEY + name)) localStorage.removeItem(old); } catch (e) {}
}
const titleCase = name => name.replace(/\b[a-z]/g, c => c.toUpperCase());

function tellSaves() {
    const saves = savedParties();
    if (!saves.length) { speak('There are no saved parties yet.'); return; }
    speakSequence([`${saves.length} saved ${saves.length > 1 ? 'parties' : 'party'}.`,
        ...saves.map(p => p.line), 'Say load, then a player\'s name.']);
}

const YES = /\b(yes|yeah|yep|yup|sure|okay|ok|please|correct|right)\b/;
const NO = /\b(no|nope|nah|next|not)\b/;

function realSize(text) {
    const found = /\b(2|3|4|two|three|four)\b/.exec(text);
    return found ? NUMBERS[found[1]] || Number(found[1]) : 0;
}

// How many heroes, or 0. Phones often mishear a short word like "four", so
// each number also answers to the words it tends to be heard as. A real
// number anywhere wins, so "I want to have four" is 4 and not "to".
function partySize(text) {
    const t = ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    if (realSize(t)) return realSize(t);
    if (/ (for|fore|forth|fourth|fours|foursome|ford|fort|force|form|foe|foes|fall|full|floor|phone|door|more|pour|poor|far|fur|all|everyone|max|maximum) /.test(t)) return 4;
    if (/ (tree|trees|threes|free|freeze|third|trio) /.test(t)) return 3;
    if (/ (to|too|tu|toe|second|pair|couple|both) /.test(t)) return 2;
    return 0;
}

// Not understood: offer one size at a time, so a yes or no is enough.
let sizeOffer = 0;
function offerSize(n, first) {
    sizeOffer = n;
    speak(`${first}Would you like ${['two', 'three', 'four'][n - 2]} heroes? Say yes please, or no thank you.`);
}

function makeParty(n) {
    resetParty();
    party.toMake = n;
    party.stage = 'making';
    nextHeroToMake();
}

// The phone gave back no words at all, which it does with short ones like
// "four". So ask for more words, or go one at a time. Returns true when it
// asked something, so nobody is left repeating a word that never works.
function askAfterMiss() {
    let lines = [];
    if (party.stage === 'count') {
        lines = capture(() => offerSize(sizeOffer || MAX_HEROES,
            'I did not catch that. Short words are hard for the phone, so try a few more, like: I want four heroes. Or answer this. '));
    } else if (party.stage === 'making' && game.needsRace) {
        lines = capture(() => coreCommand(''));     // V16 offers each race in turn
    }
    sayAll(lines);
    return lines.length > 0;
}

function setupOrder(cmd) {
    if (saveOrder(cmd)) return;
    if (party.stage === 'resume') {
        const saves = savedParties();
        if (NEW_PLAYER.test(cmd) || cmd === 'new') { askPlayer(); return; }
        const named = findSave(cmd);
        if (named) { loadParty(named); return; }
        if (saves.length === 1 && /\b(continue|yes|yeah|yep|play|resume|carry on|ok|okay)\b/.test(cmd)) { loadParty(saves[0]); return; }
        speak(`I heard ${cmd}. ` + (saves.length === 1 ? `Say load ${saves[0].name}, or say new player to start fresh.`
            : saves.length ? 'Say load and your name, list saves to hear them, or new player.' : 'Say new player.'));
        return;
    }
    if (party.stage === 'name') {
        const name = plainName(cmd.replace(/^(my name is|the name is|name|call me|i am|i'm|this is|it's|it is)\s+/, '').replace(/'/g, ''));
        if (!name || /^(new|list|load|save|delete|yes|no|help|continue|party|new party)$/.test(name)) {
            speak('I need a name to save your party under. What is your name?');
            return;
        }
        const taken = savedParties().find(p => p.plain === name) || findSave(name);
        if (taken) {
            speak(`You already have a saved game named ${taken.name}. Say load ${taken.name} to play it, or say a different name.`);
            return;
        }
        party.player = titleCase(name);
        party.stage = 'offer';
        speakSequence([`Hello, ${party.player}.`, OFFER]);
        return;
    }
    if (party.stage === 'offer') {
        if (NEW_PLAYER.test(cmd) || /\b(wrong|change|not my) name\b/.test(cmd)) { askPlayer(); return; }
        if (/\b(quick|start|ready)\b/.test(cmd)) quickStart();
        else if (/\b(make|own|create|new|custom)\b/.test(cmd)) {
            // "Make my own party of four" answers the next question too.
            if (realSize(cmd)) { makeParty(realSize(cmd)); return; }
            party.stage = 'count';
            sizeOffer = 0;
            speak('How many heroes? Say: I want two heroes, I want three heroes, or I want four heroes.');
        } else speak(OFFER);
        return;
    }
    if (party.stage === 'count') {
        let n = partySize(cmd);
        if (!n && sizeOffer && YES.test(cmd)) n = sizeOffer;
        if (!n && sizeOffer && NO.test(cmd)) { offerSize(sizeOffer > 2 ? sizeOffer - 1 : MAX_HEROES, ''); return; }
        if (!n) { offerSize(MAX_HEROES, `I heard ${cmd}. `); return; }
        makeParty(n);
        return;
    }
    // Making a hero: V16 asks gender, race and class. We check the name.
    const h = party.making;
    if (h.class && !h.name) {
        const name = cmd.replace(/^(my name is|her name is|his name is|the name is|name|call (me|her|him)|i am|i'm|it's|it is)\s+/, '')
            .replace(/[^a-z' ]/g, '').trim().split(' ')[0] || '';
        if (!name) { speak('I did not catch a name.'); return; }
        if (GAME_WORDS.has(name) || NUMBERS[name] || EVERYONE.test(name) || POINTING.test(name)) {
            speak(`I use the word ${name} for something else. Please choose another name.`);
            return;
        }
        const like = party.heroes.find(x => distance(x.name.toLowerCase(), name) <= 2);
        if (like) { speak(`${name} sounds too much like ${like.name}. Please choose another name.`); return; }
        coreCommand(name);
        return;
    }
    coreCommand(cmd);
}

// ------------------------------------------------------------
// DURING THE ADVENTURE
// ------------------------------------------------------------

function playOrder(text) {
    const cmd = tidy(text).trim();

    if (saveOrder(text.toLowerCase())) return;
    if (NEW_PLAYER.test(cmd)) {
        speak(`${party.player}'s party stays saved. Say load ${party.player} to come back to it.`);
        askPlayer();
        return;
    }
    if (/^help$|\b(commands|help me)$/.test(cmd)) { tellHelp(); return; }
    if (/\bhint\b/.test(cmd)) { tellHint(); return; }
    if (/\b(experience|xp)\b/.test(cmd) && !/\b(crystal|buy|sell|examine)\b/.test(cmd)) { tellExperience(); return; }
    if (/\bsave\b/.test(cmd)) { renameParty(cmd); saveGame(); return; }
    if (/^(party|everyone|everybody|party status|status of (the )?party|(everyone|everybody|all) status|how is everyone)$/.test(cmd)) { tellParty(); return; }
    if (gearQuestion(cmd)) return;
    if (/\bwhere\b.*\b(everyone|everybody|party|we|all|they)\b/.test(cmd)) { tellWhere(party.heroes); return; }
    if (/\bwhere\b/.test(cmd)) {
        const h = pointedHero(cmd);
        if (h) { tellWhere([h]); return; }
    }
    if (/\b(what have (we|i|you) found|found|left behind|still waiting)\b/.test(cmd)) { tellPrizes(); return; }
    if (/^(next|switch|next hero|switch hero|change hero)$/.test(cmd)) {
        const up = party.heroes.filter(isUp);
        selectHero(up[(up.indexOf(game.player) + 1) % up.length]);
        return;
    }
    if (game.merchantOpen && shopOrder(cmd)) return;

    // A name we cannot place must never send the wrong hero, so ask.
    const [first, ...rest] = cmd.split(' ');
    if (first.length > 2 && !GAME_WORDS.has(first) && !heroNamed(first) && !EVERYONE.test(first) &&
        (parseWalk(rest.join(' ')) || /^(attack|fight|defend|special|cast|flee|go)\b/.test(rest.join(' ')))) {
        speak(`I heard ${first}, and nobody here has that name. The heroes are ${names(party.heroes)}. You can also say hero one, hero two, and so on.`);
        return;
    }

    // Where each fight stood before this order, for tickFights.
    const before = {};
    for (const key in party.fights) before[key] = fighters(key).map(h => h.name);

    let timePassed = false;
    speakSequence(lastTurnOnly(capture(() => {
        for (const order of splitOrders(text)) {
            if (runOrder(order)) timePassed = true;
            if (party.heroes.every(h => !isUp(h))) return;
        }
        if (timePassed) speakSequence(tickFights(before));
    })));
}

// "Everyone attack" passes the turn along several times. Only the last
// "Violet's turn" still matters, and only if she has not acted since.
function lastTurnOnly(lines) {
    const isTurn = l => typeof l === 'string' && /'s turn\./.test(l);
    let last = lines.map(isTurn).lastIndexOf(true);
    const who = last >= 0 && lines[last].split("'s turn.")[0] + ' ';
    if (who && lines.slice(last + 1).some(l => typeof l === 'string' && l.startsWith(who))) last = lines.length + 1;
    // The hero's two notes come before the line, and the first hints after it.
    return lines.filter((l, i) => i >= last - 1 || !(isTurn(l) || l.sound && isTurn(lines[i + 1]) ||
        i && isTurn(lines[i - 1]) && /^Say attack, defend/.test(l)));
}

// Returns true when it took time (walking or meditating).
function runOrder({ who, all, words }) {
    let heroes = who.length ? who : [game.player];

    // "Violet" on its own: hear how she is, and she acts next.
    if (!words) { selectHero(heroes[0]); return false; }

    if (/\b(give|hand)\b/.test(words)) { giveItem(heroes[0], words); return false; }
    if (/\b(help|revive|rescue|pick up|wake)\b/.test(words)) {
        const target = pointedHero(words) || party.heroes.find(h => !isUp(h) && roomKey(h) === roomKey(heroes[0]));
        if (target) {
            const helper = heroes.find(h => h !== target && isUp(h)) || party.heroes.find(isUp);
            setActive(helper);
            speakSequence(helpUp(helper, target));
            return false;
        }
    }

    const down = heroes.filter(h => !isUp(h));
    heroes = heroes.filter(isUp);
    if (down.length && !all) speak(`${names(down)} ${down.length > 1 ? 'are' : 'is'} down and cannot act. Say help ${down[0].name} from the same room.`);
    if (!heroes.length) return false;

    // Everyone comes to the hero who is acting: "group up"
    const gather = /\b(group up|gather|regroup|come here|come to|to me|on me|join up|meet up)\b/.test(words);
    let steps = parseWalk(words);
    if (/^go back$|^back$|^walk back$/.test(words)) {
        const h = heroes[0];
        steps = h.from ? findRoute(h.position, h.from).slice(0, MAX_STEPS) : null;
        if (!steps || !steps.length) { speak('Say which way: north, south, east or west.'); return false; }
    }
    const goTo = /\b(go|walk|move|run|head|join|follow|return|reach)\b/.test(words) &&
        (pointedHero(words, heroes.length === 1 ? heroes[0] : null) || findPlace(words, heroes[0].position));

    if (gather || steps || goTo) return walkOrder(heroes, all, { gather, steps, goTo, words });

    // Anything else is done one hero at a time, in order.
    if (/^(attack|fight|defend|block|guard|special|cast.*|flee|run)$/.test(words) && !heroes.some(fightOf)) {
        speak(heroes.length > 1 ? 'Nobody is in a fight right now.' : `${heroes[0].name} is not in a fight.`);
        return false;
    }
    let time = false;
    const one = heroes.length === 1;
    for (const h of heroes) {
        if (!isUp(h)) continue;
        if (fightOf(h)) { speakSequence(fightAction(h, words)); continue; }
        // "everyone attack": heroes who are not fighting just stay put.
        if (/^(attack|fight|defend|block|guard|special|cast.*|flee|run)$/.test(words)) {
            continue;
        }
        setActive(h);
        if (!one && /\b(gear|equipment|equipped|wearing)\b/.test(words)) { speakSequence(gearLines(h)); continue; }
        if (!one && /\b(inventory|items|bag)\b/.test(words)) {
            speak(bagLine(h));
            if (h === heroes[heroes.length - 1]) tellShares();
            continue;
        }
        if (!one) speak(`${h.name}:`);
        exploreAction(h, words);
        if (/\b(meditate|rest)\b/.test(words)) time = true;
    }
    return time;
}

function walkOrder(heroes, all, { gather, steps, goTo, words }) {
    let target = goTo, label = goTo && (goTo.name || goTo.label);
    if (goTo && goTo.missing) { speak(`The party has not found a ${goTo.missing} that is still waiting.`); return false; }
    if (gather) {
        const named = pointedHero(words);
        target = named || (all || heroes.length === 1 ? game.player : heroes[0]);
        if (!isUp(target)) target = party.heroes.find(isUp);
        label = target.name;
        heroes = party.heroes.filter(h => h !== target && isUp(h) && roomKey(h) !== roomKey(target));
        if (!heroes.length) { speak(`Everyone who can walk is already with ${label}.`); return false; }
    }
    if (goTo && goTo.name) heroes = heroes.filter(h => h !== goTo);

    const busy = heroes.filter(fightOf);
    const free = heroes.filter(h => !fightOf(h));
    if (busy.length) speak(`${names(busy)} ${busy.length > 1 ? 'are' : 'is'} in a fight. Say flee to get out.`);
    if (!free.length) return false;

    // Heroes standing together walk together.
    const groups = {};
    free.forEach(h => { (groups[roomKey(h)] = groups[roomKey(h)] || []).push(h); });
    const spot = target && (target.position || target);
    const goal = spot && { x: spot.x, y: spot.y };
    if (steps && steps.tooFar) speak('Five rooms is the farthest anyone can walk on one order.');
    const start = game.player;
    let fighting = null;
    Object.values(groups).forEach(group => {
        if (group.some(fightOf)) return;      // cannot happen, but never walk out of a fight
        speakSequence(goal ? walkTo(group, goal, label) : walkTogether(group, steps));
        if (!fighting && fightOf(group[0])) fighting = game.player;
    });
    // Afterwards the hero in a new fight acts, or else whoever led the walk.
    setActive(fighting || (gather ? target : free.includes(start) ? start : free[0]));
    return true;
}

// ------------------------------------------------------------
// ONE HERO, OUTSIDE A FIGHT
// ------------------------------------------------------------

function exploreAction(h, words) {
    // These come before V16's own list. V16 hears the "use" in "use
    // stairs" and the "drink" in "drink fountain" as asking for a potion.
    if (/\b(stairs?|go down|descend)\b/.test(words)) return useStairs();
    if (/\bfountain|drink water\b/.test(words)) return useFountain();
    if (/\block ?picks?\b|\bpick the lock\b/.test(words)) return useLockpicks();
    if (/^(buy|purchase)\b/.test(words)) return speak('You are not in a shop. Find a merchant, and say merchant.');
    if (TAKE_OFF.test(words)) return takeOffOrder(h, words);
    if (WEAR.test(words)) return wearOrder(h, words);
    if (/\b(spells?|abilities|skills)\b/.test(words)) return speakSequence(spellReport(h));
    if (/\b(look|where am i)\b/.test(words) && !/look at/.test(words)) {
        describeRoom();
        speakSequence(companyLine([h]));
        return;
    }
    const lines = capture(() => coreCommand(words));
    if (lines[0] === 'Unknown command. Say help for options.') lines[0] = `I heard ${words}. Say help to hear what you can do.`;
    speakSequence(lines);
}

// A fountain serves everybody standing at it, fallen heroes too.
const coreFountain = useFountain;
useFountain = function () {
    const room = game.currentRoom;
    if (room.type !== 'special' || room.content !== 'fountain' || room.used) { coreFountain(); return; }
    room.used = true;
    const here = heroesAt(roomKey(game.player));
    here.forEach(h => { h.health = h.maxHealth; h.mana = h.maxMana; });
    speak(`${names(here)} drink${here.length > 1 ? '' : 's'} deep. Health and mana are full again!`);
};

// A shrine blesses every hero, wherever they are. The blessings and
// amounts are V16's.
const coreShrine = useShrine;
useShrine = function () {
    const room = game.currentRoom;
    if (room.type !== 'special' || room.content !== 'shrine' || room.used) { coreShrine(); return; }
    room.used = true;
    const all = party.heroes;
    const gift = ['health', 'mana', 'gold', 'experience'][Math.floor(Math.random() * 4)];
    const blessed = 'The shrine blesses the whole party!';
    if (gift === 'health') {
        // More room for health, but a fallen hero still needs helping up.
        all.forEach(h => { h.maxHealth += 50; if (isUp(h)) h.health += 50; });
        speak(`${blessed} Everyone's maximum health goes up by 50.`);
    } else if (gift === 'mana') {
        all.forEach(h => { h.maxMana += 50; h.mana += 50; });
        speak(`${blessed} Everyone's maximum mana goes up by 50.`);
    } else if (gift === 'gold') {
        // Into each purse, so heroes who are apart keep what they had.
        all.forEach((h, i) => { h.purse += Math.floor(100 / all.length) + (i < 100 % all.length ? 1 : 0); });
        speak(`${blessed} You find 100 gold, shared by everyone.`);
    } else {
        speakSequence([`${blessed} ${experienceLine(all, 50, 1)}`, ...shareExperience(all, 50)]);
    }
};

// V16 lets a hero wear any class's gear. With three classes sharing
// loot, say who it is meant for instead.
const coreEquipItem = equipItem;
equipItem = function (command) {
    const me = game.player;
    const item = me.inventory.filter(i => command.includes(i.toLowerCase())).sort((a, b) => b.length - a.length)[0];
    const gear = item && gearInfo(item);
    if (gear && gear.data.class && gear.data.class !== me.class) {
        const right = party.heroes.find(h => h.class === gear.data.class);
        speak(`${item} is for a ${gear.data.class}.` + (right ? ` Say ${me.name} give ${right.name} the ${item}.` : ' A merchant would buy it.'));
        return;
    }
    coreEquipItem(command);
};

// ------------------------------------------------------------
// THE SHOP
// ------------------------------------------------------------

function shopOrder(cmd) {
    const keeper = game.player;
    // "buy health potion for Violet" or "Violet buy ...": she shops.
    const other = cmd.split(' ').map(w => heroNamed(w, true)).find(Boolean);
    if (parseWalk(cmd) && !/\b(buy|sell)\b/.test(cmd)) { game.merchantOpen = false; return false; }
    if (other && other !== keeper) {
        if (roomKey(other) !== roomKey(keeper) || !isUp(other) || !/\b(buy|sell|what)\b/.test(cmd)) {
            game.merchantOpen = false;
            return false;
        }
        setActive(other);
    }
    const words = cmd.split(' ').filter(w => !heroNamed(w, true)).join(' ').replace(/ for$/, '');
    if (/^(help)$/.test(words)) return false;
    const buyer = game.player;
    const bought = buyer.inventory.length;
    coreCommand(words);
    // V16 sells these six, but they only sit in the bag there. Here they work.
    const last = buyer.inventory[bought];
    const item = buyer.inventory.length > bought && merchantItems.find(i => i.name === last);
    if (item && PARTY_GOODS.includes(item.effect || item.stat) || item && PARTY_GOODS.includes(item.stat)) {
        buyer.inventory.splice(bought, 1);
        if (item.type === 'special_potion') {
            buyer.activeEffects.push({ type: item.effect, duration: item.duration });
            speak(`${buyer.name} drinks it. ${item.description}.`);
        } else {
            buyer.specialItems.push(item.name);
            speak(`${buyer.name} puts it on. ${item.effect}.`);
        }
    }
    return true;
}
const PARTY_GOODS = ['haste', 'stoneskin', 'lucky', 'arcanemaster', 'fortune', 'spellcost'];

// ------------------------------------------------------------
// SHARING THINGS
// ------------------------------------------------------------

function giveItem(giver, words) {
    const taker = pointedHero(words, giver);
    if (!taker) { speak('Say who gets it. Like: Bruno give Violet a mana potion.'); return; }
    if (!isUp(giver)) { speak(`${giver.name} is down and cannot do that.`); return; }
    if (roomKey(giver) !== roomKey(taker)) {
        speak(`${giver.name} and ${taker.name} must be in the same room.`);
        return;
    }
    // The item with the most of its words said wins.
    const said = new Set(words.split(' ').filter(w => !/^(of|the|a|an|give|hand|to)$/.test(w)));
    let best = null, score = 0;
    [...new Set(giver.inventory)].forEach(item => {
        const parts = item.toLowerCase().split(/[^a-z]+/).filter(w => !/^(of|the)$/.test(w));
        const hits = parts.filter(w => said.has(w) || said.has(w + 's')).length;
        const s = hits / parts.length + hits / 10;
        if (hits && s > score) { best = item; score = s; }
    });
    if (best && isDrink(best)) {
        speak(`${giver.name} and ${taker.name} are together, so they already share potions. Say ${taker.name} ${/Mana/.test(best) ? 'mana' : 'health'} potion to drink one.`);
        return;
    }
    if (!best) { speak(`${giver.name} does not carry that. Say ${giver.name} inventory to hear the bag.`); return; }
    giver.inventory.splice(giver.inventory.indexOf(best), 1);
    taker.inventory.push(best);
    speak(`${giver.name} gives ${taker.name} the ${best}.`);
    const owns = h => wearing(h).map(([, name]) => name).concat(h.inventory).filter(i => i === best).length;
    if (owns(giver) || owns(taker) > 1) speak(`${giver.name} has ${owns(giver) || 'none'} left, and ${taker.name} has ${owns(taker)}.`);
    if (canWear(best)) speak(`${taker.name} is not wearing it yet.`);
    if (howToUse(taker, best)) speak(howToUse(taker, best));
}

// ------------------------------------------------------------
// REPORTS AND HELP
// ------------------------------------------------------------

function selectHero(h) {
    game.merchantOpen = false;
    if (!isUp(h)) { speakSequence([`${h.name} is down, ${relation(game.player.position, h.position) || 'right'} ${roomKey(h) === roomKey(game.player) ? 'here' : `of ${game.player.name}`}.`]); return; }
    setActive(h);
    const f = fightOf(h);
    const fromStart = relation({ x: 6, y: 6 }, h.position);
    speakSequence([heroCue(h), `${h.name}. ${h.health} of ${h.maxHealth} health, ${h.mana} mana.`,
        f ? `Fighting ${foeList(f.foes)}.` : fromStart ? `${fromStart} of the entrance.` : 'At the entrance.']);
}

function tellParty() {
    speakSequence(party.heroes.map(h => isUp(h)
        ? `${h.name}, level ${h.level}: ${h.health} of ${h.maxHealth} health, ${h.mana} mana.`
        : `${h.name} is down.`));
    tellWhere(party.heroes);
    tellShares();
    speak(`Floor ${game.dungeon.currentLevel}. ${game.player.name} acts next.`);
}

function tellExperience() {
    speakSequence([...party.heroes.map(h => `${h.name}, level ${h.level}: ${h.experience} of ${h.experienceToNext} experience.`),
        party.heroes.some(h => has(h, CRYSTAL)) ? 'The Crystal of Experience is doubling what everyone earns.' : ''].filter(Boolean));
}

function tellHelp() {
    const [a, b] = party.heroes;
    speakSequence([
        `Say who, then what. ${b.name} north 3. ${a.name} and ${b.name} south east 2. Everyone east 5.`,
        'A hero walks up to 5 rooms on one order, and stops if a fight starts.',
        `You can give several orders at once: ${a.name} north 2, ${b.name} west 4.`,
        `Say group up to call everyone to the hero who is acting. Or say ${a.name} go to ${b.name}.`,
        'In a fight: attack, defend, special, cast and a spell, health potion, or flee. Everyone attack is quickest.',
        'When someone walks while others fight, the enemies get a turn.',
        `If a hero falls, reach them and say help ${b.name}.`,
        'In rooms: open chest, use fountain, use shrine, merchant, search, use stairs, meditate.',
        `Say party to hear how everyone is, where is ${b.name}, or what have we found.`,
        'Heroes in the same room share gold and potions. One who leaves takes an equal share, and it goes back together when you meet again.',
        'Say how much gold do we have, how many potions do we have, or experience.',
        `Other things are handed over in the same room: ${a.name} give ${b.name} the ring.`,
        `Say who is wearing what, or who has the ring. To put something on, say ${a.name} wear, and the item.`,
        'Say rings, or how many and an item, to hear how many each hero has.',
        'To go back over what was said, say story back, story forward, story start, or story end. Say open story or close story to show or hide it on the screen.',
        'Say inventory, gear, spells, or read book. Say repeat to hear the last thing again.',
        `Your party is saved after every order. To change players, say load and a name, list saves, or new player. Save Bob gives your party the name Bob.`,
        ...(window.EchoHubLink ? [window.EchoHubLink.helpLine()] : [])
    ]);
}

const HINTS = [
    'Splitting up finds treasure faster, and a lone winner keeps all the experience. Together is safer.',
    'A hero who defends draws most of the blows. Let a warrior defend while the others attack.',
    'Heroes within 5 rooms of each other can reach a fight in one order.',
    'Nobody can flee from the boss, so gather first. It strikes twice when it faces a group.',
    'A fountain heals everyone standing in the room.',
    'A shrine blesses the whole party, wherever they are.',
    'Enemies near the entrance are weak. The outer rooms are far more dangerous.',
    'Found gear or a book for another class? Carry it to the right hero and give it to them.',
    'Rogues can say use lockpicks at a chest for extra loot.',
    'Walking diagonally, like south east, covers ground fastest.'
];
function tellHint() { speak('Hint: ' + HINTS[Math.floor(Math.random() * HINTS.length)]); }
