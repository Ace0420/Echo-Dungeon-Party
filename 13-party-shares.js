// ============================================================
// ECHO DUNGEON: THE PARTY - PART 13
// Sharing gold and potions
//
// Ace's rule: the party shares potions and gold, and a separated
// member takes a third of both. So:
//   - Heroes in the same room use one pool.
//   - One who leaves takes an equal share: a third of three heroes'
//     pool, half of two heroes', a quarter of four heroes'.
//   - When heroes meet again, their shares go back together.
//
// HOW IT WORKS
// After every order, the gold and potions in each room are dealt out
// evenly to the heroes standing there. Everybody is then already
// holding their own share, so walking away needs no extra step.
// ============================================================

const isDrink = (name, type) => !!POTION_AMOUNTS[name] && (!type || POTION_AMOUNTS[name].endsWith(type));
const drinkPower = name => Number(/\d+/.exec(POTION_AMOUNTS[name])[0]);
const drinksOf = (heroes, type) => heroes.flatMap(h => h.inventory.filter(i => isDrink(i, type)));

// The heroes, grouped by the room they stand in
function groups() {
    return [...new Set(party.heroes.map(roomKey))].map(heroesAt);
}

function shareOut() {
    groups().forEach(group => {
        if (group.length < 2) return;
        splitGold(group, group[0].gold);
        // Strongest first, health then mana, like dealing cards.
        const deck = ['health', 'mana'].flatMap(type =>
            drinksOf(group, type).sort((a, b) => drinkPower(b) - drinkPower(a)));
        group.forEach((h, i) => {
            h.inventory = h.inventory.filter(x => !isDrink(x)).concat(deck.filter((x, n) => n % group.length === i));
        });
    });
}

// ------------------------------------------------------------
// SAYING WHAT IS SHARED
// ------------------------------------------------------------

function sharesLine(group) {
    const drinks = drinksOf(group);
    const things = [`${group[0].gold} gold`];
    if (drinks.length) things.push(...[...new Set(drinks)].map(i => counted(drinks.filter(x => x === i)).replace(/^the /, '1 ')));
    const all = group.length === party.heroes.length;
    return `${all ? 'The party' : names(group)} ${all ? 'shares' : group.length > 1 ? 'share' : 'has'} ${andList(things)}${drinks.length ? '' : ', and no potions'}.`;
}
function tellShares() { speakSequence(groups().map(sharesLine)); }

// What a hero carries that is theirs alone
function bagLine(h) {
    const own = h.inventory.filter(i => !isDrink(i));
    return own.length ? `${h.name} is carrying ${counted(own)}.` : `${h.name}'s own bag is empty.`;
}
listInventory = function () {
    const h = game.player;
    speakSequence([bagLine(h), sharesLine(heroesAt(roomKey(h)))]);
};

// "how much gold do we have", "who has the potions", "gold"
function sharesQuestion(cmd) {
    if (game.merchantOpen && /\b(you|buy|sell|cost|costs|price)\b/.test(cmd)) return false;
    const about = /\b(gold|money)\b(?! (bracelet|ring))/.test(cmd) || /\bpotions?\b/.test(cmd);
    const asks = /\b(who|who's|how many|how much|what|which|where|any|anyone|list|count)\b/.test(cmd) &&
        /\b(has|have|got|left|share|shares|sharing|there|carry|carries|carrying|holds|our|my)\b/.test(cmd);
    if (!(about && asks) && !/^(gold|money|how much (gold|money)|how many potions)$/.test(cmd)) return false;
    tellShares();
    return true;
}
const partyGearQuestion = gearQuestion;
gearQuestion = cmd => sharesQuestion(cmd) || partyGearQuestion(cmd);

// ------------------------------------------------------------
// DRINKING
// ------------------------------------------------------------

const coreUsePotion = usePotion;
usePotion = function (type) {
    const h = game.player;
    if (type === 'health' ? h.health >= h.maxHealth : h.mana >= h.maxMana) {
        speak(`${h.name}'s ${type} is already full, so the potion is saved.`);
        return;
    }
    const group = heroesAt(roomKey(h));
    const best = drinksOf(group, type).sort((a, b) => drinkPower(b) - drinkPower(a))[0];
    if (!best) {
        const others = party.heroes.filter(x => drinksOf([x], type).length);
        speak(`There is no ${type} potion here.` + (others.length ? ` ${names(others)} ${others.length > 1 ? 'have' : 'has'} some. Meet up to share.` : ' Nobody in the party has one.'));
        return;
    }
    // V16 drinks from this hero's own bag, so the best one goes there first.
    const from = group.find(x => x.inventory.includes(best));
    from.inventory.splice(from.inventory.indexOf(best), 1);
    h.inventory.push(best);
    speakSequence(capture(() => coreUsePotion(type)).map(l => l
        .replace(/^You drink ([^!]+)! You restored/, `${h.name} drinks a $1 and gets back`)
        .replace('a Ultimate', 'an Ultimate')));
    const left = drinksOf(group, type).length;
    speak(left ? `${left} ${type} potion${left > 1 ? 's' : ''} left here.` : `That was the last ${type} potion here.`);
};

// ------------------------------------------------------------
// PARTING AND MEETING
// ------------------------------------------------------------

const partyRunOrder = runOrder;
runOrder = function (order) {
    const timePassed = partyRunOrder(order);
    shareOut();
    return timePassed;
};

const potionCount = n => n ? ` and ${n} potion${n > 1 ? 's' : ''}` : '';

const partyPlayOrder = playOrder;
playOrder = function (text) {
    const heroes = party.heroes;
    const before = groups();
    const held = new Map(heroes.map(h => [h, { gold: h.purse, drinks: drinksOf([h]).length }]));
    const lines = capture(() => partyPlayOrder(text));
    if (party.heroes !== heroes || party.stage !== 'playing') { speakSequence(lines); return; }   // another party was loaded
    shareOut();

    const parted = [], met = [];
    const after = groups();
    before.forEach(old => {
        const parts = after.map(g => g.filter(h => old.includes(h))).filter(g => g.length);
        if (parts.length < 2) return;
        const most = Math.max(...parts.map(g => g.length));
        const stayed = parts.filter(g => g.length === most);
        parts.filter(g => stayed.length > 1 || g !== stayed[0]).forEach(g => {
            const gold = g.reduce((sum, h) => sum + held.get(h).gold, 0);
            const drinks = g.reduce((sum, h) => sum + held.get(h).drinks, 0);
            if (gold || drinks) parted.push(`${names(g)} take${g.length > 1 ? '' : 's'} ${gold} gold${potionCount(drinks)}.`);
        });
    });
    after.forEach(g => {
        if (before.some(old => g.every(h => old.includes(h)))) return;
        met.push(`${names(g)} share again: ${g[0].gold} gold${potionCount(drinksOf(g).length)}.`);
    });
    const fell = lines.some(l => /^The whole party is down/.test(l));
    speakSequence([...(fell ? [] : parted), ...lines, ...met]);
};

const partyBegin = beginAdventure;
beginAdventure = function () { shareOut(); partyBegin(); };

const partyResumeShares = resumeParty;
resumeParty = function (s) { partyResumeShares(s); shareOut(); };
