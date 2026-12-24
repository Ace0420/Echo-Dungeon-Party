// ============================================================
// ECHO DUNGEON: THE PARTY - PART 12
// Who has it, and who wears it
//
// V16 has one hero, so "You found a Shadow Mask" says it all there.
// With a party the player also needs to hear whose bag it went in,
// whether anyone is wearing it, and what to say to put it on.
// ============================================================

// ------------------------------------------------------------
// FINDING THINGS BY NAME
// ------------------------------------------------------------

const wearing = h => asHero(h, equippedItemList);          // [[where, name], ...]
const isRing = name => rings.some(r => r.name === name) || name === 'Ring of Regeneration';
// Bracelets go on when they are bought, and V16 has no way to put one on later.
const canWear = name => isRing(name) || !!gearInfo(name) && gearInfo(name).slot !== 'bracelet';
const WHERE_WORN = { helmet: 'head', gloves: 'hands', boots: 'feet' };

// Which of these items were meant? "mask" finds the Shadow Mask, and
// "ring" finds every ring. A whole name beats part of one.
function itemsSaid(list, words) {
    const items = [...new Set(list)];
    const full = items.filter(i => ` ${words} `.includes(` ${i.toLowerCase()} `)).sort((a, b) => b.length - a.length);
    if (full.length) return [full[0]];

    const plain = w => w.replace(/'s$/, '').replace(/([^s])s$/, '$1');
    const said = new Set(words.split(' ').map(plain));
    const hits = i => i.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 1 && !/^(of|the)$/.test(w) && said.has(plain(w))).length;
    const most = Math.max(0, ...items.map(hits));
    if (most) return items.filter(i => hits(i) === most);

    // No word of the name, so try the kind of thing: a "hat" may be a hood.
    const kind = SLOT_WORDS.find(([, pattern]) => pattern.test(words));
    return kind ? items.filter(i => {
        const gear = gearInfo(i);
        return gear && (WHERE_WORN[gear.slot] || gear.slot) === kind[0];
    }) : [];
}

// "the Ring of Vitality" or "2 Rings of Vitality"
function counted(list) {
    return andList([...new Set(list)].map(i => {
        const n = list.filter(x => x === i).length;
        const many = / of /.test(i) ? i.replace(/s? of /, 's of ') : i.replace(/s?$/, 's');
        return n > 1 ? `${n} ${many}` : `the ${i}`;
    }));
}

const isBook = name => name.startsWith('Book of ');
// The class an item is meant for, or '' when anyone can use it
function classFor(name) {
    const data = isBook(name) ? abilities.find(a => `Book of ${a.name}` === name) : gearInfo(name) && gearInfo(name).data;
    return data && data.class || '';
}

// "2 Rings of Regeneration and 1 Ring of Vitality"
const numbered = list => counted(list).replace(/(^|, | and )the /g, '$11 ');
const REGEN = 'Ring of Regeneration';
const healsBy = list => 50 * list.filter(i => i === REGEN).length;
const healNote = list => healsBy(list) ? `, healing ${healsBy(list)} every round of a fight` : '';

function ringCount(h) {
    const on = h.equippedRings;
    return on.length ? `${h.name} is wearing ${numbered(on)}${healNote(on)}.` : `${h.name} is wearing no rings.`;
}

// "how many rings do we have", "how many boots does Violet have", "rings"
function tellCounts(items, heroes) {
    speakSequence(heroes.map(h => {
        const on = wearing(h).map(([, name]) => name).filter(i => items.includes(i));
        const bag = h.inventory.concat(h.junkBag).filter(i => items.includes(i));
        const parts = [on.length ? `wearing ${numbered(on)}${healNote(on)}` : '',
            bag.length ? `${numbered(bag)} in the bag` : ''].filter(Boolean);
        return `${h.name}: ${parts.join('. Also ') || 'none'}.`;
    }));
}

// What to say so that the right hero puts it on, or reads it
function howToUse(owner, item) {
    if (!canWear(item) && !isBook(item)) return '';
    const cls = classFor(item);
    if (!cls || cls === owner.class) return `Say ${owner.name} ${isBook(item) ? 'read' : 'wear'} ${item}.`;
    const right = party.heroes.find(h => h.class === cls);
    if (!right) return `The ${item} is for a ${cls}, and nobody here is one. A merchant would buy it.`;
    const first = roomKey(owner) === roomKey(right) ? 'Say' : `Bring ${owner.name} and ${right.name} together, then say`;
    return `The ${item} is for a ${cls}. ${first} ${owner.name} give ${right.name} the ${item}.`;
}

// ------------------------------------------------------------
// ASKING
// "Who is wearing the ring?" "Who has the mask?" "Where is my ring?"
// "Who is wearing what?" "What is Bruno wearing?"
// ------------------------------------------------------------

function gearLines(h) {
    const worn = wearing(h).map(([, name]) => name);
    return [worn.length ? `${h.name} is wearing ${counted(worn)}.` : `${h.name} is wearing nothing.`];
}

function tellWhoHas(items) {
    const worn = [], carried = [], advice = [];
    let anyWorn = false;
    party.heroes.forEach(h => {
        const on = wearing(h).map(([, name]) => name).filter(i => items.includes(i));
        const bag = h.inventory.filter(i => items.includes(i));
        const junk = h.junkBag.filter(i => items.includes(i));
        if (on.length) { worn.push(`${h.name} is wearing ${items.every(isRing) ? numbered(on) + healNote(on) : counted(on)}.`); anyWorn = true; }
        if (bag.length) {
            carried.push(`${h.name} has ${counted(bag)} in the bag${bag.some(canWear) ? ', not worn' : ''}.`);
            [...new Set(bag)].forEach(i => advice.push(howToUse(h, i)));
        }
        if (junk.length) carried.push(`${h.name} has ${counted(junk)} in the junk bag.`);
    });
    speakSequence([...worn, ...carried,
        !anyWorn && items.some(canWear) ? `Nobody is wearing ${items.length > 1 ? 'them' : 'it'}.` : '',
        ...advice.filter(Boolean).slice(0, 2)].filter(Boolean));
}

// Returns true when the words were a question about who has what.
function gearQuestion(cmd) {
    const owned = party.heroes.flatMap(h => [...wearing(h).map(([, name]) => name), ...h.inventory, ...h.junkBag]);
    const wear = /\b(wear|wears|wearing|equipped|put on|has on|have on)\b/.test(cmd);
    const hold = /\b(has|have|got|carries|carrying|holds|holding|owns|bought|found|bag|inventory|gear)\b/.test(cmd);

    if (/\bhow many\b/.test(cmd) && !/\b(rooms?|enemies|enemy|steps|heroes)\b/.test(cmd) || !game.merchantOpen && /^(our |my |the )?rings$/.test(cmd)) {
        const items = itemsSaid(owned, cmd);
        const one = pointedHero(cmd);
        if (items.length) { tellCounts(items, one ? [one] : party.heroes); return true; }
        speak(/\brings?\b/.test(cmd) ? 'Nobody in the party has a ring yet.' : `I heard ${cmd}. Nobody in the party has any.`);
        return true;
    }
    if (/\b(who|who's|whos|whose|anyone|anybody|someone|somebody|nobody)\b/.test(cmd) && (wear || hold)) {
        const items = itemsSaid(owned, cmd);
        if (items.length) { tellWhoHas(items); return true; }
        const thing = cmd.replace(/\b(who|who's|whos|whose|anyone|anybody|someone|somebody|nobody|does|do|did|is|are|am|has|have|got|the|a|an|my|our|it|of|on|in|i|we|that|which|can|tell|me|know|don't|if|put|wear|wears|wearing|equipped|carries|carrying|holds|holding|owns|bought|found|bag|inventory|gear|what|anything|everything|something|stuff)\b/g, ' ')
            .replace(/\s+/g, ' ').trim();
        if (thing) speak(`I heard ${cmd}. Nobody in the party has that.`);
        if (thing && !wear) speak('Say who is wearing what, or everyone inventory, to hear what there is.');
        else speakSequence(party.heroes.flatMap(gearLines));
        return true;
    }
    if (/\bwhere\b/.test(cmd) && !/\b(merchant|shop|chests?|fountain|shrine|stairs|boss|entrance|am i)\b/.test(cmd)) {
        const items = itemsSaid(owned, cmd);
        if (items.length) { tellWhoHas(items); return true; }
    }
    // "what is Bruno wearing", "what does Violet have", "is Bruno wearing the ring"
    const h = /^(what|what's|whats|is|does|has)\b/.test(cmd) && (wear || hold) && pointedHero(cmd);
    if (!h) return false;
    if (!/^what/.test(cmd)) {
        const items = itemsSaid(owned, cmd);
        if (items.length) { tellWhoHas(items); return true; }
    }
    if (wear || !/\b(bag|inventory)\b/.test(cmd)) speakSequence(gearLines(h));
    if (!wear) speakSequence([bagLine(h), sharesLine(heroesAt(roomKey(h)))]);
    return true;
}

// ------------------------------------------------------------
// PUTTING ON AND TAKING OFF
// ------------------------------------------------------------

const WEAR = /\b(equip|wear|put on)\b|^put .* on$/;
const TAKE_OFF = /\b(remove|unequip|take off)\b|^take .* off$/;

function wearOrder(h, words) {
    const found = itemsSaid(h.inventory.filter(canWear), words);
    if (found.length > 1) {
        speak(`${h.name} has ${counted(found)}. Say ${h.name} wear, and which one.`);
        return;
    }
    if (found.length) {
        const name = found[0].toLowerCase();
        if (isRing(found[0])) equipRing(name); else equipItem(name);
        return;
    }
    const on = itemsSaid(wearing(h).map(([, name]) => name), words);
    if (on.length) { speak(`${h.name} is already wearing ${counted(on)}.`); return; }
    const all = party.heroes.flatMap(x => [...wearing(x).map(([, name]) => name), ...x.inventory]);
    const other = itemsSaid(all, words);
    if (other.length) { speak(`${h.name} does not have that.`); tellWhoHas(other); return; }
    const spare = h.inventory.filter(canWear);
    speak(`I heard ${words}. ${h.name} has ${spare.length ? counted(spare) : 'nothing'} to put on.`);
}

function takeOffOrder(h, words) {
    const on = itemsSaid(h.equippedRings, words);
    if (on.length === 1) { removeRing(on[0].toLowerCase()); return; }
    if (on.length || /\brings?\b/.test(words)) { removeRing(words); return; }
    const gear = itemsSaid(wearing(h).map(([, name]) => name), words);
    speak(gear.length ? `Only rings come off on their own. ${h.name} takes off ${counted(gear)} by wearing something else there.`
        : `${h.name} is not wearing that.`);
}

// A book teaches only its own class. V16 never had to check, because
// a book is always for the hero who finds it. Here it can be handed on.
const coreReadBook = readBook;
readBook = function (command) {
    const h = game.player;
    const books = h.inventory.filter(isBook);
    const mine = books.filter(b => classFor(b) === h.class);
    const said = itemsSaid(books, command.replace(/\bbooks?\b/g, ' ').replace(/\s+/g, ' '));
    const pick = said.length === 1 ? said[0] : mine.length === 1 ? mine[0] : !mine.length && books[0];
    if (!pick) { named(coreReadBook)(command); return; }     // no books, or several to choose from
    if (classFor(pick) !== h.class) { speak(howToUse(h, pick)); return; }
    named(coreReadBook)(`read ${pick.toLowerCase()}`);
};

// The same words V16 says, but with the hero's name in them.
function named(fn) {
    return function (...args) {
        const n = game.player.name;
        speakSequence(capture(() => fn(...args)).map(l => typeof l !== 'string' ? l : l
            .replace(/^You equip(ped)? /, `${n} is now wearing the `)
            .replace(/^You read (.*?) and learned /, `${n} reads the $1 and learns `)
            .replace(/^You have (\d+ books)/, `${n} has $1`)
            .replace(/^You do not have any books/, `${n} does not have any books`)
            .replace(/^You already know /, `${n} already knows `)
            .replace(/^You need to be /, `${n} needs to be `)
            .replace(/You now heal (\d+) per turn in combat!/, `${n} now heals $1 every round of a fight!`)
            .replace(/^You remove /, `${n} takes off the `)
            .replace(/^You have no rings equipped/, `${n} is not wearing a ring`)
            .replace(/You have (\d+) rings? equipped\./, (all, count) => `${n} is wearing ${count} ring${count === '1' ? '' : 's'}.`)));
    };
}
// Then the count, so it is always clear who has how many.
const withCount = fn => function (command) {
    const h = game.player, before = h.equippedRings.length;
    const lines = capture(() => named(fn)(command));
    if (h.equippedRings.length !== before) {
        speakSequence([...lines.map(l => l.replace(/ ?\S+ now heals \d+ every round of a fight!/, '').replace(/ ?\S+ is wearing \d+ rings?\./, '')), ringCount(h)]);
    } else speakSequence(lines);
};
equipRing = withCount(equipRing);
removeRing = withCount(removeRing);

const coreItemEffectText = itemEffectText;
itemEffectText = name => name === CRYSTAL ? 'It doubles the experience of the whole party.'
    : name === 'Ring of Regeneration' ? 'It heals whoever wears it by 50 every round of a fight.' : coreItemEffectText(name);

const coreDescribeEquipment = describeEquipment;
describeEquipment = function () {
    const lines = capture(coreDescribeEquipment);
    lines[0] = lines.length > 1 ? `${game.player.name} is wearing:` : `${game.player.name} is wearing nothing.`;
    speakSequence(lines);
};

// ------------------------------------------------------------
// MANA AND HEALTH FROM GEAR
// V16 says "It gives plus 30 mana" when a mask from a chest goes on,
// but only gear from a merchant really adds it, and that is never
// taken away again. Here every hero remembers how much their gear is
// giving, so changing gear always adds or removes the right amount.
// ------------------------------------------------------------

const WORN_SLOTS = ['weapon', 'armor', 'shield', 'helmet', 'gloves', 'boots', 'leftBracelet', 'rightBracelet'];

function gearGives(h, slots) {
    const total = { mana: 0, health: 0 };
    slots.forEach(s => {
        const gear = h[s] && gearInfo(h[s]);
        if (gear) { total.mana += gear.data.mana || 0; total.health += gear.data.health || 0; }
    });
    return total;
}

function fitGear(h) {
    // A party saved before this was added: what its shop gear gave is
    // already counted, except on weapons and armor.
    if (!h.gearBonus) {
        h.gearBonus = gearGives(h, WORN_SLOTS.slice(3).filter(s => merchantItems.some(i => i.name === h[s])));
    }
    const now = gearGives(h, WORN_SLOTS);
    const mana = now.mana - h.gearBonus.mana, health = now.health - h.gearBonus.health;
    h.maxMana += mana;
    h.mana = Math.max(0, Math.min(h.maxMana, h.mana + Math.max(0, mana)));
    h.maxHealth += health;
    // Gear never wakes a fallen hero, and taking it off never fells one.
    if (isUp(h)) h.health = Math.max(1, Math.min(h.maxHealth, h.health + Math.max(0, health)));
    h.gearBonus = now;
}

const partyEquipItem = named(equipItem);
equipItem = function (command) {
    const h = game.player;
    partyEquipItem(command);
    fitGear(h);
};

const partyInitializeCharacter = initializeCharacter;
initializeCharacter = function () {
    const h = party.making;
    h.gearBonus = { mana: 0, health: 0 };
    partyInitializeCharacter();
    fitGear(h);
};

const partyResume = resumeParty;
resumeParty = function (s) {
    partyResume(s);
    party.heroes.forEach(fitGear);
};

// ------------------------------------------------------------
// BUYING
// ------------------------------------------------------------

const coreTalkToMerchant = talkToMerchant;
talkToMerchant = function () {
    coreTalkToMerchant();
    if (!game.merchantOpen) return;
    const me = game.player;
    const other = heroesAt(roomKey(me)).find(h => h !== me && isUp(h));
    speak(`${me.name} is shopping, and puts on any ring or gear you buy.` + (other ? ` For someone else, say ${other.name} buy, and the item.` : ''));
};

const coreBuy = buyFromMerchant;
buyFromMerchant = function (command) {
    const h = game.player, n = h.name;
    const owner = party.heroes.find(x => has(x, CRYSTAL));
    if (owner && command.includes(CRYSTAL.toLowerCase())) {
        speak(`${owner.name} already has a ${CRYSTAL}, and one is enough for the whole party.`);
        return;
    }
    const bag = h.inventory.length;
    const slots = WORN_SLOTS.map(s => h[s]).join();
    const before = { maxMana: h.maxMana, mana: h.mana, maxHealth: h.maxHealth, health: h.health };
    const lines = capture(() => coreBuy(command)).map(l => typeof l !== 'string' || !/^You (bought|drink)/.test(l) ? l : l
        .replace(/^You bought and equipped /, `${n} bought and is now wearing the `)
        .replace(/^You bought (the )?/, `${n} bought the `)
        .replace(/^You drink/, `${n} drinks`)
        .replace('You now gain double experience', 'The whole party now gains double experience')
        .replace(/ You now heal 50 health per turn in combat!/, '')
        .replace(/You now (heal|gain)/, `${n} now $1s`)
        .replace(/You will/, `${n} will`)
        .replace(/You have (\d+) Rings of Regeneration equipped\. /, ringCount(h) + ' '));
    speakSequence(lines);
    if (slots !== WORN_SLOTS.map(s => h[s]).join()) {
        Object.assign(h, before);       // fitGear adds the bonus, so V16's own adding must not count too
        fitGear(h);
    }
    // Something new in the bag: the old gear, or a thing that is not worn.
    // shopOrder puts PARTY_GOODS to use straight away and says so itself.
    const added = h.inventory.slice(bag).filter(name => !isDrink(name)).filter(name => {
        const item = merchantItems.find(i => i.name === name);
        return !item || !(PARTY_GOODS.includes(item.effect) || PARTY_GOODS.includes(item.stat));
    });
    if (added.length) speak(`Now in ${n}'s bag: ${counted(added)}.`);
};

// "Sell junk" must not sell the mask Bruno is carrying to Jasper.
const coreIsSpareGear = isSpareGear;
isSpareGear = function (name) {
    const gear = gearInfo(name);
    const right = gear && gear.data.class && gear.data.class !== game.player.class &&
        party.heroes.find(h => h.class === gear.data.class);
    return right ? asHero(right, () => coreIsSpareGear(name)) : coreIsSpareGear(name);
};

// ------------------------------------------------------------
// FINDING
// ------------------------------------------------------------

function sayWhoseBag(find) {
    return function () {
        const h = game.player;
        const before = h.inventory.length;
        const welcome = game.currentRoom.content === 'welcome_chest' && !game.currentRoom.looted;
        find();
        if (welcome) speak('Heroes in the same room share their gold and potions. One who leaves takes an equal share.');
        const added = h.inventory.slice(before).filter(name => !isDrink(name));
        if (!added.length) return;
        speak(`Now in ${h.name}'s bag: ${counted(added)}.`);
        const gear = added.filter(canWear);
        if (gear.length) speak(`Nobody is wearing ${counted(gear)} yet.`);
        speakSequence(added.map(i => howToUse(h, i)).filter(Boolean));
    };
}
openChest = sayWhoseBag(openChest);
searchRoom = sayWhoseBag(searchRoom);
