// ============================================================
// ECHO DUNGEON: THE PARTY - PART 7
// The party itself: who is in it, who is acting, saving
//
// BLIND FIRST. ALWAYS.
//
// Files 01 to 06 are exact copies of Echo Dungeon V16. Nothing
// in them is changed, so a V16 fix can be copied straight in.
//
// THE ONE IDEA THAT MAKES THIS WORK
// V16 always asks for game.player, game.currentRoom and
// game.combat. Here those three are "getters": small functions
// that run each time they are read. They answer with whichever
// hero is acting right now. V16's chests, shops, books and potions
// work for a whole party without knowing there is one.
// ============================================================

const MAX_STEPS = 5;      // how far a hero can walk on one order
const MAX_HEROES = 4;
const SAVE_KEY = 'echoParty_save_';  // then the player's name. V16's saved heroes are never touched

const party = {
    player: '',       // who is playing. The party is saved under this name
    heroes: [],
    active: 0,        // which hero is acting
    // Each hero holds a purse. Heroes in one room spend from all of theirs.
    get gold() { return party.heroes.reduce((sum, h) => sum + h.purse, 0); },
    set gold(v) { splitGold(party.heroes, v); },
    fights: {},       // a fight belongs to a room: fights['7,6']
    bossWarned: false,
    making: null,     // a hero still being created
    toMake: 0,
    stage: 'start'    // start, resume, name, offer, count, making, playing
};

// Gold in equal shares. An odd coin goes to the first in line.
function splitGold(heroes, total) {
    const n = heroes.length;
    heroes.forEach((h, i) => { h.purse = Math.floor(total / n) + (i < total % n ? 1 : 0); });
}

const BLANK_HERO = JSON.stringify(game.player);

function newHero(saved) {
    const h = Object.assign(JSON.parse(BLANK_HERO), saved || {});
    delete h.gold;
    h.purse = h.purse || 0;
    // To V16, a hero's gold is all the gold in the room with them.
    const sharers = () => party.heroes.includes(h) ? heroesAt(roomKey(h)) : [h];
    Object.defineProperty(h, 'gold', {
        enumerable: true,
        get: () => sharers().reduce((sum, x) => sum + x.purse, 0),
        set: v => splitGold(sharers(), v)
    });
    return h;
}

const nobody = newHero();
Object.defineProperty(game, 'player', {
    get: () => party.making || party.heroes[party.active] || nobody
});
Object.defineProperty(game, 'currentRoom', {
    get: () => game.dungeon.grid[roomKey(game.player)],
    set: () => {}     // the room always follows the hero's position
});
Object.defineProperty(game, 'combat', {
    get: () => party.fights[roomKey(game.player)] || null,
    set: v => { if (v) openFight(v); }   // V16 builds the enemies, we take them over
});

// ------------------------------------------------------------
// SMALL HELPERS
// ------------------------------------------------------------

function roomKey(h) { return `${h.position.x},${h.position.y}`; }
function isUp(h) { return h.health > 0; }
function heroesAt(key) { return party.heroes.filter(h => roomKey(h) === key); }
function fightOf(h) { return party.fights[roomKey(h)] || null; }
function setActive(h) { party.active = party.heroes.indexOf(h); }
function has(h, item) { return h.specialItems.includes(item); }
function hasEffect(h, type) { return h.activeEffects.some(e => e.type === type); }

// Runs something as one hero, then hands control back.
function asHero(h, fn) {
    const before = party.active;
    setActive(h);
    try { return fn(); } finally { party.active = before; }
}

// "Bruno", "Bruno and Violet", "Bruno, Violet and Jasper"
function andList(list) {
    return list.length < 2 ? (list[0] || '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}
function names(heroes) { return andList(heroes.map(h => h.name)); }
function heroCue(h) { return { sound: 'hero' + party.heroes.indexOf(h) }; }

// ------------------------------------------------------------
// SPEAKING
// While a command runs, nothing is spoken. Lines are collected,
// and the whole answer is said once at the end. The game's facts
// are already settled by then, so tapping over the voice can never
// skip a turn or leave a fight stuck.
// ------------------------------------------------------------

let sink = null;
let lastSaid = [];
const coreSpeak = speak;
const coreSpeakSequence = speakSequence;
const corePlaySound = playSound;

speak = function (text, callback) {
    if (sink) { sink.push(text); if (callback) callback(); return; }
    showLines([text]);
    coreSpeak(text, callback);
};
speakSequence = function (messages, callback) {
    if (sink) { sink.push(...messages); if (callback) callback(); return; }
    coreSpeakSequence(messages, callback);
};
// Collects what a V16 function would have said, as a list.
function capture(fn) {
    const before = sink;
    const lines = sink = [];
    try { fn(); } finally { sink = before; }
    return lines;
}
function sayAll(lines) {
    if (!lines.length) return;
    lastSaid = lines.slice();
    showLines(lines.filter(l => typeof l === 'string'));
    voiceLines(lines);
}
// Says lines one by one. They are in the story already, so this goes
// straight to V16's voice and adds nothing to it.
function voiceLines(lines) {
    stopSpeech();
    (function next(i) {
        if (i >= lines.length) return;
        const l = lines[i];
        const token = speechToken;
        const go = () => { if (token === speechToken) next(i + 1); };
        if (l.sound) playSound(l.sound, go); else { showCaption(l); coreSpeak(l, go); }
    })(0);
}

// Each hero has two notes of their own, so you know who is up
// before the name is spoken.
playSound = function (kind, done) {
    const m = /^hero(\d)$/.exec(kind);
    if (!m) return corePlaySound(kind, done);
    let length = 0;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
            if (!chirpContext) chirpContext = new Ctx();
            if (chirpContext.state === 'suspended') chirpContext.resume();
            const notes = [[196, 262], [523, 659], [392, 330], [262, 392]][m[1]];
            notes.forEach((f, i) => {
                const at = chirpContext.currentTime + 0.02 + i * 0.11;
                const osc = chirpContext.createOscillator();
                const vol = chirpContext.createGain();
                osc.type = 'triangle';
                osc.frequency.value = f;
                vol.gain.setValueAtTime(0.0001, at);
                vol.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
                vol.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
                osc.connect(vol); vol.connect(chirpContext.destination);
                osc.start(at); osc.stop(at + 0.13);
            });
            length = 260;
        }
    } catch (e) { length = 0; }   // a missing sound must never stop the game
    setTimeout(done, length);
};

// ------------------------------------------------------------
// MAKING HEROES
// ------------------------------------------------------------

const READY_MADE = [
    { name: 'Bruno', gender: 'male', race: 'dwarf', class: 'warrior' },
    { name: 'Violet', gender: 'female', race: 'elf', class: 'mage' },
    { name: 'Jasper', gender: 'male', race: 'halfling', class: 'rogue' }
];

function resetParty() {
    Object.assign(party, { heroes: [], active: 0, fights: {}, bossWarned: false, making: null, toMake: 0 });
    game.dungeon.currentLevel = 1;
    game.merchantOpen = false;
}

function nextHeroToMake() {
    party.making = newHero();
    game.needsGender = true;
    speak(`Hero ${party.heroes.length + 1} of ${party.toMake}. Male, or female?`);
}

// V16 calls this after the name is given. Its own version still sets
// the health, gear and first skill; we add the hero to the party.
const coreInitializeCharacter = initializeCharacter;
initializeCharacter = function () {
    const h = party.making;
    capture(coreInitializeCharacter);
    party.heroes.push(h);
    party.making = null;
    if (party.heroes.length < party.toMake) {
        speak(`${h.name} the ${h.race} ${heroTitle(h)} joins the party!`);
        nextHeroToMake();
    } else {
        beginAdventure();
    }
};

function quickStart() {
    resetParty();
    party.toMake = READY_MADE.length;
    capture(() => READY_MADE.forEach(r => {
        party.making = newHero(r);
        initializeCharacter();
    }));
    game.needsGender = false;       // nobody is left to ask
    introduceParty();
}

function beginAdventure() {
    party.stage = 'playing';
    party.active = 0;
    game.dungeon.currentLevel = 1;
    game.initialized = true;
    generateDungeon();
    game.dungeon.grid['6,6'].visited = true;
    party.heroes.forEach(h => { h.position = { x: 6, y: 6 }; });
    introduceParty();
}

function introduceParty() {
    speakSequence([
        'Your party is ready!',
        ...party.heroes.map(h => `${h.name}, the ${h.race} ${heroTitle(h)}.`),
        `You stand together at the entrance, with ${party.gold} gold between you and a welcome chest at your feet.`,
        `Start an order with a name. Try: ${party.heroes[0].name} open chest. Or: ${party.heroes[1] ? party.heroes[1].name : party.heroes[0].name} north 3. Or: everyone east 5.`,
        `The boss waits far to the south east. Say help any time.`
    ]);
}

// ------------------------------------------------------------
// SAVING
// Each player has a party of their own, saved under their name, so
// a family can share one phone. It is saved after every order, so a
// closed browser or a phone call never loses anything.
// The spoken words are the same as in V16: load, list saves,
// delete save.
// ------------------------------------------------------------

function saveParty() {
    if (party.stage !== 'playing') return;
    try {
        localStorage.setItem(SAVE_KEY + plainName(party.player), JSON.stringify({
            version: 2, player: party.player, timestamp: Date.now(),
            heroes: party.heroes, active: party.active, gold: party.gold,
            fights: party.fights, bossWarned: party.bossWarned,
            grid: game.dungeon.grid, floor: game.dungeon.currentLevel
        }));
    } catch (e) { /* private browsing: play on without saving */ }
}

function readSave(key) {
    try {
        const s = JSON.parse(localStorage.getItem(key) || 'null');
        return s && s.heroes && s.heroes.length && s.grid ? s : null;
    } catch (e) { return null; }
}

// Every saved party on this phone, newest first
function savedParties() {
    keepOldSave();
    const list = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            const s = key.startsWith(SAVE_KEY) && readSave(key);
            if (s) list.push({ key, name: s.player, plain: plainName(s.player), time: s.timestamp || 0,
                line: `${s.player}: ${andList(s.heroes.map(h => h.name))}, floor ${s.floor}.` });
        }
    } catch (e) {}
    return list.sort((a, b) => b.time - a.time);
}

// The first version kept one party with no player's name. Keep it,
// as Player One, the name every Echo game gives an unnamed save.
function keepOldSave() {
    const s = readSave('echoParty_save');
    if (!s) return;
    try {
        s.player = 'Player One';
        const key = SAVE_KEY + plainName(s.player);
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.removeItem('echoParty_save');
    } catch (e) {}
}

// The saved party whose player was named, or null. The exact name
// wins. Otherwise a near miss counts, if only one name is that near.
function findSave(text, strict) {
    const said = plainName(text).replace(/\bplayer 1\b/, 'player one');
    const list = savedParties();
    const exact = list.find(p => ` ${said} `.includes(` ${p.plain} `));
    if (exact || strict || said.length < 3) return exact || null;
    const near = list.map(p => ({ p, off: distance(p.plain, said) }))
        .filter(x => x.off <= (x.p.plain.length >= 6 ? 2 : 1)).sort((a, b) => a.off - b.off);
    return near.length === 1 || (near[1] && near[0].off < near[1].off) ? near[0].p : null;
}

function resumeParty(s) {
    resetParty();
    party.player = s.player;
    party.heroes = s.heroes.map(h => newHero(h));
    if (s.heroes.some(h => h.purse === undefined)) party.gold = s.gold;   // saved when there was one purse
    party.active = s.active;
    party.fights = s.fights || {};
    party.bossWarned = !!s.bossWarned;
    game.dungeon.grid = s.grid;
    game.dungeon.currentLevel = s.floor;
    game.initialized = true;
    party.stage = 'playing';
}

// V16 saves on its own at level up. Ours happens after every order.
saveGame = function (name, quiet) {
    if (!quiet) speak(`Game saved! Say load ${party.player} to continue later. Your party is also saved after every order.`);
};
savedHeroes = function () { return []; };

// ------------------------------------------------------------
// LEVELS, said shorter, because three heroes may level at once
// ------------------------------------------------------------

const coreLevelUp = levelUp;
levelUp = function (levels, expLine, then) {
    capture(() => coreLevelUp(levels));
    const h = game.player;
    speakSequence([expLine, { sound: 'levelUp' },
        `${h.name} is now level ${h.level}, with ${h.maxHealth} health and ${h.maxMana} mana, fully restored!`].filter(Boolean), then);
};
