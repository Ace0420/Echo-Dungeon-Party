// ============================================================
// ECHO DUNGEON: THE PARTY - PART 8
// Splitting up and walking, up to 5 rooms in any of 8 directions
// ============================================================

const DIRECTIONS = {
    north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0],
    northeast: [1, -1], northwest: [-1, -1], southeast: [1, 1], southwest: [-1, 1]
};
const sayDirection = d => d.replace(/^(north|south)(east|west)$/, '$1 $2');

// "3 north and 2 east" from one place to another
function relation(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const parts = [];
    if (dy) parts.push(`${Math.abs(dy)} ${dy < 0 ? 'north' : 'south'}`);
    if (dx) parts.push(`${Math.abs(dx)} ${dx > 0 ? 'east' : 'west'}`);
    return parts.join(' and ');
}

// What is worth coming back for in a room, or ''
function roomPrize(room) {
    if (room.type === 'treasure' && !room.looted) return room.content === 'boss_chest' ? 'the great chest' : 'a chest';
    if (room.type !== 'special' || room.used) return '';
    return { fountain: 'a fountain', shrine: 'a shrine', merchant: 'the merchant', stairs: 'the stairs' }[room.content] || '';
}

// "2 north, then 3 east"
function sayRoute(steps) {
    const legs = [];
    steps.forEach(d => {
        const last = legs[legs.length - 1];
        if (last && last.d === d) last.n++; else legs.push({ d, n: 1 });
    });
    return legs.map(l => `${l.n} ${sayDirection(l.d)}`).join(', then ');
}

// Heroes who start in the same room and get the same order walk as one.
// They stop early for a wall, a fight, or the boss's door.
function walkTogether(group, steps, toward) {
    const who = names(group);
    const s = group.length === 1 ? 's' : '';
    const walked = [];
    const passed = [];
    let stop = '';
    for (const d of steps) {
        const x = group[0].position.x + DIRECTIONS[d][0];
        const y = group[0].position.y + DIRECTIONS[d][1];
        const room = game.dungeon.grid[`${x},${y}`];
        if (!room) { stop = 'wall'; break; }
        if (room.type === 'boss' && !party.bossWarned && !party.fights[`${x},${y}`]) {
            party.bossWarned = true;
            stop = 'boss';
            break;
        }
        const here = game.dungeon.grid[roomKey(group[0])];
        if (walked.length && roomPrize(here)) passed.push({ what: roomPrize(here), at: walked.length });
        if (!here.visited) {                // rooms walked through count as found
            here.visited = true;
            group.forEach(h => { h.roomsExplored++; });
        }
        group.forEach(h => { h.from = h.position; h.position = { x, y }; });
        walked.push(d);
        if (room.type === 'combat' || room.type === 'boss') { stop = 'fight'; break; }
    }

    setActive(group[0]);
    const lines = [];
    if (walked.length) {
        lines.push(`${who} walk${s} ${toward ? `${walked.length} ${walked.length > 1 ? 'rooms' : 'room'} toward ${toward}` : sayRoute(walked)}.`);
    }
    if (passed.length) {
        lines.push(`On the way: ${andList(passed.map(p => `${p.what} ${walked.length - p.at} back`))}.`);
    }
    if (stop === 'wall') lines.push(walked.length ? 'The dungeon wall stops the walk there.' : `${who} cannot go that way. That is the dungeon wall.`);
    if (stop === 'boss') {
        lines.push(`A whisper comes from every wall. The boss is in the next room, to the ${sayDirection(directionTo(group[0].position, { x: 11, y: 11 }))}.`,
            'Nobody can flee from the boss. Gather the party first, then walk in when you are ready.');
    }
    if (walked.length) lines.push(...arrive(group, stop === 'fight'));
    return lines;
}

function directionTo(a, b) {
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    return Object.keys(DIRECTIONS).find(d => DIRECTIONS[d][0] === dx && DIRECTIONS[d][1] === dy);
}

function arrive(group, fight) {
    const room = game.currentRoom;
    const seen = room.visited;
    room.visited = true;
    if (!seen) group.forEach(h => { h.roomsExplored++; });
    if (fight) return enterFight(group);
    // V16 describes the room, in short when the party has been here before.
    const lines = capture(() => describeRoom(seen ? 'brief' : undefined));
    return lines.concat(companyLine(group));
}

// Who else is in this room
function companyLine(group) {
    const others = heroesAt(roomKey(group[0])).filter(h => !group.includes(h));
    const up = others.filter(isUp), down = others.filter(h => !isUp(h));
    const lines = [];
    if (up.length) lines.push(`${names(up)} ${up.length > 1 ? 'are' : 'is'} here.`);
    down.forEach(h => lines.push(`${h.name} is lying here. Say help ${h.name}.`));
    return lines;
}

// V16's own move() is one room at a time for one hero. Send it here.
move = function (direction) { speakSequence(walkTogether([game.player], [direction])); };

// ------------------------------------------------------------
// FINDING THE WAY
// "Violet, go to Bruno" and "group up". Prefers rooms already
// known to be safe, and never goes through the boss.
// ------------------------------------------------------------

function findRoute(from, to) {
    const goal = `${to.x},${to.y}`;
    const best = { [`${from.x},${from.y}`]: { cost: 0, steps: [] } };
    const open = [{ x: from.x, y: from.y, cost: 0 }];
    while (open.length) {
        open.sort((a, b) => a.cost - b.cost);
        const at = open.shift();
        const key = `${at.x},${at.y}`;
        if (key === goal) return best[key].steps;
        for (const d in DIRECTIONS) {
            const x = at.x + DIRECTIONS[d][0], y = at.y + DIRECTIONS[d][1];
            const k = `${x},${y}`;
            const room = game.dungeon.grid[k];
            if (!room) continue;
            const danger = room.type === 'boss' ? 5000 : room.type === 'combat' && room.visited ? 500 : 0;
            const cost = at.cost + (k === goal ? 10 : danger || (room.visited ? 10 : 25));
            if (!best[k] || cost < best[k].cost) {
                best[k] = { cost, steps: best[key].steps.concat(d) };
                open.push({ x, y, cost });
            }
        }
    }
    return [];
}

function walkTo(group, target, label) {
    const route = findRoute(group[0].position, target);
    if (!route.length) { return [`${names(group)} ${group.length > 1 ? 'are' : 'is'} already there.`]; }
    const lines = walkTogether(group, route.slice(0, MAX_STEPS), label);
    const left = findRoute(group[0].position, target).length;
    if (left && !fightOf(group[0])) lines.push(`${left} more ${left > 1 ? 'rooms' : 'room'} to ${label}.`);
    return lines;
}

// A place someone asked to go to: a hero, or a kind of room already found.
function findPlace(words, from) {
    const wanted = [
        [/\bstairs?\b/, 'stairs'], [/\bfountain\b/, 'fountain'], [/\bshrine\b/, 'shrine'],
        [/\b(merchant|shop|trader|tob)\b/, 'merchant'], [/\b(chest|treasure)\b/, 'chest'],
        [/\b(entrance|start)\b/, 'entrance'], [/\bboss\b/, 'boss']
    ].find(w => w[0].test(words));
    if (!wanted) return null;
    const kind = wanted[1];
    // The core tells everyone where these are from the start.
    if (kind === 'entrance') return { x: 6, y: 6, label: 'the entrance' };
    if (kind === 'boss') return { x: 11, y: 11, label: 'the boss room' };
    if (kind === 'stairs') return { x: 11, y: 10, label: 'the stairs' };
    const found = knownPrizes(from).find(p => p.what.includes(kind));
    return found ? { x: found.x, y: found.y, label: found.what.replace(/^a /, 'the ') } : { missing: kind };
}

// Everything found and not used yet, nearest first
function knownPrizes(from) {
    const list = [];
    for (const k in game.dungeon.grid) {
        const room = game.dungeon.grid[k];
        const what = room.visited && roomPrize(room);
        if (!what) continue;
        const [x, y] = k.split(',').map(Number);
        list.push({ what, x, y, far: Math.max(Math.abs(x - from.x), Math.abs(y - from.y)) });
    }
    return list.sort((a, b) => a.far - b.far);
}

function tellPrizes() {
    const me = game.player;
    const list = knownPrizes(me.position).slice(0, 6);
    if (!list.length) { speak('Nothing found is waiting for you right now.'); return; }
    speakSequence([`From ${me.name}, still waiting:`].concat(
        list.map(p => p.far ? `${p.what}, ${relation(me.position, p)}.` : `${p.what}, right here.`)));
}

function tellWhere(heroes) {
    const me = game.player;
    speakSequence(heroes.map(h => {
        const f = fightOf(h);
        const state = !isUp(h) ? ', and is down' : f ? `, fighting ${foeList(f.foes)}` : '';
        if (h === me) {
            const fromStart = relation({ x: 6, y: 6 }, h.position);
            return `${h.name} is ${fromStart ? fromStart + ' of the entrance' : 'at the entrance'}${state}.`;
        }
        const rel = relation(me.position, h.position);
        return `${h.name} is ${rel ? `${rel} of ${me.name}` : `with ${me.name}`}${state}.`;
    }));
}

// ------------------------------------------------------------
// STAIRS - the whole party goes down together
// ------------------------------------------------------------

useStairs = function () {
    const room = game.currentRoom;
    if (room.type !== 'special' || room.content !== 'stairs') {
        speak(`There are no stairs here. They are one room north of the boss, ${relation(game.player.position, { x: 11, y: 10 })} of ${game.player.name}. Say go to the stairs.`);
        return;
    }
    if (!floorBossDefeated()) {
        speak('The stairs are sealed. They open when the boss falls. The boss is one room south of here.');
        return;
    }
    const away = party.heroes.filter(h => !isUp(h) || roomKey(h) !== roomKey(game.player));
    if (away.length) {
        speak(`The party goes down together. Still missing: ${names(away)}. Say group up to call everyone here.`);
        return;
    }
    game.dungeon.currentLevel++;
    party.heroes.forEach(h => { h.position = { x: 6, y: 6 }; });
    party.fights = {};
    party.bossWarned = false;
    generateDungeon();
    game.dungeon.grid['6,6'].visited = true;
    speakSequence([`The party goes down to floor ${game.dungeon.currentLevel}!`,
        'The air grows colder, and everything here hits harder.',
        ...capture(() => describeRoom())]);
};
