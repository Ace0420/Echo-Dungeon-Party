// ============================================================
// ECHO DUNGEON: THE PARTY - PART 9
// Fighting side by side
//
// HOW A FIGHT RUNS
// - A fight belongs to a room. Whoever is in that room is in it.
// - Each hero there acts once, in any order you like. Then every
//   enemy acts once. That is one round.
// - Heroes elsewhere stay free. They can walk in to help, but each
//   time you walk or meditate elsewhere, the enemies get a round.
// - Damage uses V16's own numbers, stats and gear.
// ============================================================

// V16 made the enemies (see the combat setter in 07-party.js).
function openFight(v) {
    const f = party.fights[roomKey(game.player)] = {
        foes: [v.enemy].concat(v.pack || []),
        isBoss: !!v.isBoss,
        gold: 0, exp: 0,
        acted: [], guard: [], hidden: [], shadow: []   // hero names
    };
    // V16 reads game.combat.enemy. A getter like this is not saved.
    Object.defineProperty(f, 'enemy', { get: () => f.foes[0] });
}

const fighters = key => heroesAt(key).filter(isUp);

// Enemies are tougher against a group, or three heroes would flatten
// everything before it could move. The boss counts the whole party,
// so walking in alone does not make it weaker.
function toughen(f, group) {
    const share = f.isBoss ? 0.4 * (party.heroes.length - 1) : 0.5 * (group.length - 1);
    f.foes.forEach(e => { e.health = e.maxHealth = Math.round(e.maxHealth * (1 + share)); });
}

let fightHints = 0;

function enterFight(group) {
    const key = roomKey(group[0]);
    let f = party.fights[key];
    if (f) {
        return [`${names(group)} join${group.length > 1 ? '' : 's'} the fight beside ${names(fighters(key).filter(h => !group.includes(h)))}!`]
            .concat(promptTurn(f, key));
    }
    capture(() => describeRoom());        // V16 builds the enemies for this room
    f = party.fights[key];
    toughen(f, group);
    const lines = [];
    if (f.isBoss) {
        lines.push('The boss chamber!', `The ${f.foes[0].name} rises, with ${f.foes[0].health} health!`);
    } else if (f.foes.length > 1) {
        lines.push(`A fight! ${foeList(f.foes).replace(/^a/, 'A')}.`, `The ${f.foes[0].name} comes first, with ${f.foes[0].health} health.`);
    } else {
        lines.push(`A fight! ${aName(f.foes[0].name).replace(/^a/, 'A')} with ${f.foes[0].health} health.`);
    }
    heroesAt(key).filter(h => !isUp(h)).forEach(h => lines.push(`${h.name} is lying here.`));
    return lines.concat(promptTurn(f, key));
}

// Health and mana together, short, because it is heard every round.
const vitals = h => `${h.health} health, ${h.mana} mana`;
let justTold = [];      // names whose numbers were said a moment ago

// Hands control to the next hero in this fight who has not acted.
// Nothing is said here: one order can touch several fights, so
// tellTurn() names whoever has the turn once everything is settled.
let turnDue = false;    // someone acted in a fight, or walked into one
const waiting = h => isUp(h) && !!fightOf(h) && !fightOf(h).acted.includes(h.name);

function promptTurn(f, key) {
    turnDue = true;
    const next = fighters(key).find(waiting);
    if (next) setActive(next);
    return [];
}

// Decides who has the turn after an order, and says so when it is not
// simply the hero the player just named. start: who had it before.
function tellTurn(start, orders, timePassed) {
    const last = orders[orders.length - 1];
    const many = last.who.length > 1;
    const expected = last.who.length === 1 ? last.who[0] : start;
    let h = game.player;
    if (!turnDue && !timePassed && last.words && waiting(start)) {
        h = start;          // reading a bag or drinking a potion does not take the turn
    } else if (many && !timePassed && !fightOf(h)) {
        // An order to several heroes: a fight comes first, or else nothing changes.
        h = [start, ...last.who].find(waiting) || (isUp(start) ? start : h);
    }
    if (!isUp(h)) h = party.heroes.find(waiting) || party.heroes.find(isUp);
    if (fightOf(h) && !waiting(h)) h = fighters(roomKey(h)).find(waiting) || h;
    setActive(h);

    const fighting = !!fightOf(h);
    const news = (turnDue || timePassed) && Object.keys(party.fights).length > 0;
    if (h === expected && !news) return [];
    const lines = [heroCue(h), `${h.name}'s turn.${!fighting || justTold.includes(h.name) ? '' : ` ${vitals(h)}.`}`];
    if (fighting && fightHints < 2) {
        fightHints++;
        lines.push('Say attack, defend, special, cast and a spell, health potion, or flee. Or say everyone attack.');
    }
    return lines;
}

// ------------------------------------------------------------
// ONE HERO ACTS
// Returns the lines to say. fightAction() reads the words.
// ------------------------------------------------------------

function fightAction(h, words) {
    const key = roomKey(h);
    const f = party.fights[key];
    setActive(h);

    // These are free and do not use the turn, as in V16.
    if (/\b(enemies|enemy|foes|who is left|how many)\b/.test(words) && !/attack|fight/.test(words)) return foeReport(f);
    if (/\b(status|stats)\b/.test(words)) return capture(characterStatus);
    if (/\b(inventory|items|bag)\b/.test(words)) return capture(listInventory);
    if (/\b(spells?|abilities|skills)\b/.test(words) && !/cast/.test(words)) return spellReport(h);
    const spell = h.learnedAbilities.find(a => words.includes(a.toLowerCase()));
    if (!spell && /\b(potion|drink|heal)\b/.test(words)) {
        return capture(() => usePotion(/mana/.test(words) ? 'mana' : 'health'));
    }

    if (f.acted.includes(h.name)) {
        const wait = fighters(key).filter(x => !f.acted.includes(x.name));
        return [`${h.name} has already acted this round. Waiting for ${names(wait)}.`].concat(promptTurn(f, key));
    }

    let lines;
    if (spell) lines = castInFight(h, f, spell);
    else if (/\b(attack|fight|hit|strike|a tack|attic)\b/.test(words)) lines = attackInFight(h, f);
    else if (/\b(defend|block|guard|protect)\b/.test(words)) {
        f.guard.push(h.name);
        lines = [`${h.name} stands guard and draws the enemies in.`];
    } else if (/\b(special|ability)\b/.test(words)) lines = castInFight(h, f, classes[h.class].special.name);
    else if (/\bcast|spell\b/.test(words)) return spellReport(h);
    else if (/\b(flee|run|escape|retreat)\b/.test(words)) lines = fleeFight(h, f);
    else if (/\b(wait|pass|nothing)\b/.test(words)) lines = [`${h.name} waits.`];
    else return [`I heard ${words}. ${h.name} is in a fight. Say attack, defend, special, cast and a spell, health potion, or flee.`];
    if (lines.free) return lines;         // not enough mana, or fled from the boss
    f.acted.push(h.name);
    return lines.concat(afterAction(f, key));
}

// Checks who fell, then passes the turn or lets the enemies act.
function afterAction(f, key) {
    turnDue = true;
    const lines = buryFoes(f);
    if (!f.foes.length) {
        // The enemies fell before their turn, but the round still counts for the rings.
        lines.push(...endOfRound(key, []));
        return lines.concat(winFight(f, key));
    }
    const here = fighters(key);
    if (!here.length) { delete party.fights[key]; return lines; }   // everyone got away
    if (here.every(h => f.acted.includes(h.name))) lines.push(...enemyRound(f, key));
    return party.fights[key] ? lines.concat(promptTurn(f, key)) : lines;
}

function buryFoes(f) {
    const lines = [];
    f.foes.filter(e => e.health <= 0).forEach(e => {
        f.gold += e.gold;
        f.exp += e.exp;
        lines.push(`The ${e.name} falls!`);
    });
    f.foes = f.foes.filter(e => e.health > 0);
    if (lines.length && f.foes.length) lines.push(`The ${f.foes[0].name} steps up, with ${f.foes[0].health} health.`);
    return lines;
}

function hurtFoe(e, damage) {
    const dealt = Math.floor(damage * (e.marked ? 1.5 : 1));
    e.health -= dealt;
    return dealt;
}
const leftLine = e => e.health > 0 ? `${e.name} has ${e.health} left.` : '';
const drop = (list, name) => { const i = list.indexOf(name); if (i >= 0) list.splice(i, 1); return i >= 0; };

function attackInFight(h, f) {
    const e = f.foes[0];
    let damage = heroAttack();
    if (hasEffect(h, 'strength')) damage *= 2;
    if (hasEffect(h, 'lucky')) damage *= 2;
    if (hasEffect(h, 'haste')) damage *= 2;
    if (drop(f.shadow, h.name)) damage *= 2;
    return [`${h.name} hits the ${e.name} for ${hurtFoe(e, damage)}.`, leftLine(e)].filter(Boolean);
}

function spellCost(h, data) {
    return Math.floor(data.cost * (hasEffect(h, 'clarity') ? 0.5 : 1) * (has(h, 'Ring of Spell Storing') ? 0.75 : 1));
}
function abilityData(h, name) {
    const special = classes[h.class].special;
    return special.name === name ? special : abilities.find(a => a.name === name);
}

function castInFight(h, f, name) {
    const data = abilityData(h, name);
    const cost = spellCost(h, data);
    const refuse = text => { const l = [text]; l.free = true; return l; };
    if (h.mana < cost) return refuse(`${name} costs ${cost} mana, and ${h.name} has ${h.mana}. Try attack, or mana potion.`);
    h.mana -= cost;

    const e = f.foes[0];
    const perLevel = { damage: 6, aoe: 6, freeze: 6, poison: 3 }[data.type] || 5;
    let power = (data.damage + (h.level - 1) * perLevel) * skillPower();
    if (h.equippedAmulet === 'Amulet of the Arcane Master') power += 10;
    if (hasEffect(h, 'arcanemaster')) power *= 2;
    if (hasEffect(h, 'lucky')) power *= 2;

    const lines = [`${h.name} uses ${name}! ${h.mana} mana left.`];
    if (data.type === 'timestop') {
        f.foes.forEach(x => { x.held = 2; });
        return lines.concat('Time stops. No enemy can act for 2 rounds!');
    }
    if (data.type === 'vanish') {
        f.shadow.push(h.name);
        f.hidden.push(h.name);
        return lines.concat(`${h.name} melts into the shadows. The next attack hits twice as hard.`);
    }
    if (data.type === 'aoe') {
        const hit = f.foes.map(x => hurtFoe(x, power));
        lines.push(f.foes.length > 1 ? `Every enemy takes ${hit[0]}!` : `${hit[0]} damage!`);
        return lines.concat(leftLine(e)).filter(Boolean);
    }
    if (data.type === 'rage') power = heroAttack() * 3;
    if ((data.type === 'sneak' || data.type === 'rage') && drop(f.shadow, h.name)) power *= 2;
    lines.push(`${hurtFoe(e, power)} damage!`);
    if (e.health > 0) {
        if (data.type === 'freeze') { e.held = 1; lines.push(`The ${e.name} is frozen and will miss its turn.`); }
        if (data.type === 'stun') { e.held = 1; lines.push(`The ${e.name} is stunned and will miss its turn.`); }
        if (data.type === 'mark') { e.marked = true; lines.push(`The ${e.name} is marked. Every hit hurts it half again as much.`); }
        if (data.type === 'poison') {
            e.poisonTurns = data.duration || 3;
            e.poisonHit = 15 + Math.floor(heroStats().dex / 2);
            lines.push(`The ${e.name} is poisoned.`);
        }
        if (data.type === 'sneak') { f.hidden.push(h.name); lines.push(`Nothing can strike back at ${h.name} this round.`); }
    }
    return lines.concat(leftLine(e)).filter(Boolean);
}

function fleeFight(h, f) {
    if (f.isBoss) {
        const lines = ['Nobody can flee from the boss!'];
        lines.free = true;
        return lines;
    }
    if (Math.random() >= Math.min(0.95, f.foes[0].fleeChance + fleeBonus())) return [`${h.name} tries to get away, but cannot!`];
    const back = h.from && !party.fights[`${h.from.x},${h.from.y}`] ? h.from : { x: 6, y: 6 };
    h.position = { x: back.x, y: back.y };
    return [`${h.name} gets away, back to the room before.`];
}

// ------------------------------------------------------------
// THE ENEMIES ACT
// only: the names of heroes who can be hit. Used when help walked
// in during the round, so the newcomer is not hit for arriving.
// ------------------------------------------------------------

function enemyRound(f, key, only) {
    const lines = [];
    const hurt = [];
    const targets = () => fighters(key).filter(h => !f.hidden.includes(h.name) && (!only || only.includes(h.name)));

    f.foes.forEach(e => {
        if (e.poisonTurns > 0) {
            e.poisonTurns--;
            e.health -= e.poisonHit;
            if (e.health <= 0) return;      // buryFoes tells of it below
            lines.push(`Poison burns the ${e.name}.`);
        }
        if (e.held > 0) { e.held--; lines.push(`The ${e.name} cannot act.`); return; }
        if (e.regenerate) e.health = Math.min(e.maxHealth, e.health + e.regenerate);
        // The boss strikes twice when it faces more than one hero.
        const blows = f.isBoss && fighters(key).length > 1 ? 2 : 1;
        for (let i = 0; i < blows; i++) {
            const open = targets();
            if (!open.length) { if (fighters(key).length) lines.push(`The ${e.name} finds nobody to hit.`); return; }
            const guards = open.filter(h => f.guard.includes(h.name));
            const pool = guards.length && Math.random() < 0.75 ? guards : open;
            strike(e, pool[Math.floor(Math.random() * pool.length)], f, lines, hurt);
        }
    });

    lines.push(...endOfRound(key, hurt));
    f.acted = []; f.guard = []; f.hidden = [];

    lines.push(...buryFoes(f));
    if (!f.foes.length) return lines.concat(winFight(f, key));
    if (!fighters(key).length) {
        delete party.fights[key];
        const up = party.heroes.filter(isUp);
        if (!up.length) return lines.concat(partyFalls());
        setActive(up[0]);
        const down = heroesAt(key);
        lines.push(`Nobody is left standing there. Send someone to ${names(down)}, win the fight, and say help ${down[0].name}.`);
    }
    return lines;
}

// Every round, a Ring of Regeneration heals the hero who wears it by
// 50, and each further ring by 50 more, whether or not they were hit.
// Then everyone who was hurt or healed reads out one short line.
function endOfRound(key, hurt) {
    const lines = [];
    justTold = [];
    fighters(key).forEach(h => {
        const count = h.equippedRings.filter(r => r === 'Ring of Regeneration').length;
        const healed = Math.min(50 * count, h.maxHealth - h.health);
        if (healed > 0) h.health += healed;
        else if (!hurt.includes(h)) return;
        lines.push(`${h.name}: ${healed > 0 ? `ring${count > 1 ? 's heal' : ' heals'} ${healed}, ` : ''}${vitals(h)}.`);
        justTold.push(h.name);
    });
    return lines;
}

function strike(e, h, f, lines, hurt) {
    asHero(h, () => {
        if (Math.random() < dodgeChance()) { lines.push(`${h.name} dodges the ${e.name}.`); return; }
        let damage = e.damage;
        if (f.guard.includes(h.name)) damage *= 0.5;
        if (hasEffect(h, 'stoneskin')) damage *= 0.5;
        if ([h.leftBracelet, h.rightBracelet].includes('Bracelet of Shielding')) damage *= 0.8;
        damage = Math.max(1, Math.floor(damage) - h.defense);
        h.health = Math.max(0, h.health - damage);
        lines.push(`The ${e.name} hits ${h.name} for ${damage}.`);
        if (h.health === 0 && hasEffect(h, 'revive')) {
            h.activeEffects = h.activeEffects.filter(x => x.type !== 'revive');
            h.health = Math.floor(h.maxHealth / 2);
            lines.push(`The Elixir of Immortality brings ${h.name} straight back!`);
        }
        if (h.health === 0) lines.push(`${h.name} is down!`);
        else if (!hurt.includes(h)) hurt.push(h);
    });
}

// Time passes for fights nobody is attending to.
// before: { roomKey: [names who were there] }, taken before the order.
function tickFights(before) {
    const lines = [];
    const keep = game.player;
    for (const key in before) {
        const f = party.fights[key];
        if (!f) continue;
        const there = names(fighters(key).filter(h => before[key].includes(h.name)));
        if (!there) continue;
        const round = enemyRound(f, key, before[key]);
        lines.push(`Meanwhile, where ${there} ${there.includes(' and ') ? 'are' : 'is'} fighting:`, ...round);
    }
    // If this hero fell just now, tellTurn() passes to someone standing.
    setActive(keep);
    return lines;
}

// ------------------------------------------------------------
// WINNING AND LOSING
// ------------------------------------------------------------

// One Crystal of Experience doubles it for the whole party, whoever
// carries it and wherever they are. V16's own version only looks at
// the hero who is gaining, so with a party most heroes got nothing.
const CRYSTAL = 'Crystal of Experience';
const experienceFor = amount => party.heroes.some(h => has(h, CRYSTAL)) ? amount * 2 : amount;

const coreGainExperience = gainExperience;
gainExperience = function (amount, then) {
    // V16 doubles it by itself for the hero who carries the crystal.
    coreGainExperience(has(game.player, CRYSTAL) ? amount : experienceFor(amount), then);
};

// "200 experience each for Bruno and Violet." When something multiplied it:
// "Experience times 2, 200 total each for Bruno and Violet."
function experienceLine(heroes, amount, times) {
    const total = experienceFor(amount);
    times *= total / amount;
    const who = `${heroes.length > 1 ? 'each ' : ''}for ${names(heroes)}.`;
    return times > 1 ? `Experience times ${times}, ${total} total ${who}` : `${total} experience ${who}`;
}

// Gives every one of these heroes the same experience. Returns the
// lines to say: only who levels up, as the caller says the amount.
function shareExperience(heroes, amount) {
    const lines = [];
    heroes.forEach(h => asHero(h, () => {
        const fallen = !isUp(h);
        const said = capture(() => gainExperience(amount)).filter(l => !/^You gained \d+ exp/.test(l));
        // A shrine can reach a fallen hero. A new level does not wake them.
        if (fallen) h.health = 0;
        lines.push(...said.map(l => fallen && typeof l === 'string' ? l.replace(/, with .*/, ', but still down.') : l));
    }));
    return lines;
}

function winFight(f, key) {
    const here = fighters(key);
    const room = game.dungeon.grid[key];
    delete party.fights[key];
    let gold = f.gold, exp = f.exp, times = 1;
    if (here.some(h => has(h, "Merchant's Lucky Coin"))) gold = Math.floor(gold * 1.5);
    if (here.some(h => has(h, 'Charm of Fortune'))) { gold *= 2; exp *= 2; times = 2; }
    here[0].gold += gold;           // for everyone in the room
    // Experience is shared by whoever fought. Alone is riskier but teaches more.
    const share = Math.ceil(exp / here.length);
    const lines = [`Victory! ${gold} gold. ${experienceLine(here, share, times)}`];
    lines.push(...shareExperience(here, share));
    here.forEach(h => {
        // Special potions last three battles.
        h.activeEffects.forEach(x => { if (x.duration) x.duration--; });
        h.activeEffects = h.activeEffects.filter(x => x.duration !== 0);
    });
    if (f.isBoss) {
        Object.assign(room, { type: 'treasure', content: 'boss_chest', looted: false });
        lines.push('The boss is beaten! It leaves a great chest. Say open chest.',
            'The stairs are open, one room north of here. The whole party must be there to go down.');
    } else {
        room.type = 'empty';
    }
    heroesAt(key).filter(h => !isUp(h)).forEach(h => lines.push(`${h.name} is still down. Say help ${h.name}.`));
    if (!here.includes(game.player)) setActive(here[0]);
    return lines;
}

// Losing costs gold, never the party.
function partyFalls() {
    const lost = Math.floor(party.gold / 2);
    party.gold -= lost;
    party.fights = {};
    party.heroes.forEach(h => {
        h.position = { x: 6, y: 6 };
        h.health = Math.ceil(h.maxHealth / 2);
        h.mana = Math.max(h.mana, Math.ceil(h.maxMana / 2));
    });
    party.active = 0;
    return ['The whole party is down, and the dungeon goes quiet.',
        `Then a hum, and a few calm words. You wake together at the entrance, at half health${lost ? `, with ${lost} gold missing` : ''}.`,
        'Nothing else is lost. Rest a moment, then carry on.'];
}

function helpUp(h, target) {
    if (isUp(target)) return [`${target.name} is on their feet.`];
    if (roomKey(h) !== roomKey(target)) {
        return [`${h.name} must be in the same room. ${target.name} is ${relation(h.position, target.position)} of ${h.name}. Say ${h.name} go to ${target.name}.`];
    }
    const f = fightOf(h);
    if (f && f.acted.includes(h.name)) return [`${h.name} has already acted this round.`];
    target.health = Math.ceil(target.maxHealth / 4);
    const lines = [`${h.name} helps ${target.name} up, with ${target.health} health.`];
    if (!f) return lines;
    f.acted.push(h.name, target.name);      // both spend the round on it
    return lines.concat(afterAction(f, roomKey(h)));
}

// ------------------------------------------------------------
// REPORTS
// ------------------------------------------------------------

function foeReport(f) {
    return [`${f.foes.length > 1 ? `${f.foes.length} enemies` : 'One enemy'} left.`]
        .concat(f.foes.map(e => `${e.name}, ${e.health} health${e.held ? ', held' : ''}${e.poisonTurns ? ', poisoned' : ''}${e.marked ? ', marked' : ''}.`));
}
function spellReport(h) {
    return [`${h.name} has ${h.mana} mana and knows:`]
        .concat(h.learnedAbilities.map(a => `${a}, ${spellCost(h, abilityData(h, a))} mana.`));
}
