// ============================================================
// ECHO DUNGEON: THE PARTY - PART 11
// Starting up, tapping, the microphone, and the screen
// ============================================================

// The merchant goods V16 keeps in its own 07 file.
merchantItems.push(
    { name: 'Elixir of Haste', type: 'special_potion', price: 350, effect: 'haste', duration: 3, description: 'Attack twice per turn for 3 battles' },
    { name: 'Potion of Stone Skin', type: 'special_potion', price: 400, effect: 'stoneskin', duration: 3, description: 'Take 50% less damage for 3 battles' },
    { name: 'Elixir of Lucky Strikes', type: 'special_potion', price: 450, effect: 'lucky', duration: 3, description: 'All attacks are critical hits for 3 battles' },
    { name: 'Potion of Arcane Mastery', type: 'special_potion', price: 500, effect: 'arcanemaster', duration: 3, description: 'Spells deal double damage for 3 battles' },
    { name: 'Charm of Fortune', type: 'special_item', price: 1500, effect: 'Double gold and experience', stat: 'fortune' },
    { name: 'Ring of Spell Storing', type: 'special_item', price: 2000, effect: 'Reduces all spell costs by 25%', stat: 'spellcost' },
    { name: 'Bracelet of Shielding', type: 'bracelet', price: 300, attack: 5, mana: 20, description: 'Reduces incoming damage by 20%' }
);

// ------------------------------------------------------------
// VOICE, OR TYPING WHERE A PAGE MAY NOT USE THE MICROPHONE
// ------------------------------------------------------------

browserSupport.https = location.protocol === 'https:' || location.hostname === 'localhost';
browserSupport.speechSynthesis = !!window.speechSynthesis;
browserSupport.speechRecognition = !!(window.webkitSpeechRecognition || window.SpeechRecognition);

const typeForm = document.getElementById('typeForm');
const typeBox = document.getElementById('typeBox');
function canTalk() {
    const policy = document.permissionsPolicy || document.featurePolicy;
    const allowed = !policy || !policy.allowsFeature || policy.allowsFeature('microphone');
    return allowed && browserSupport.https && browserSupport.speechRecognition && location.hash !== '#type';
}
const talking = canTalk();
if (!talking) document.body.classList.add('typing');

typeForm.addEventListener('submit', e => {
    e.preventDefault();
    const text = typeBox.value.trim();
    typeBox.value = '';
    if (party.stage === 'start') { begin(); return; }
    if (text) order(text);
});
document.querySelectorAll('#quick button').forEach(b => b.addEventListener('click', () => {
    if (party.stage === 'start') begin(); else order(b.dataset.say || b.textContent);
}));
function order(text) {
    showLines([text], 'you');
    processCommand(text);
}

// ------------------------------------------------------------
// BACK TO THE HUB
// Say "hub" to leave, or "donate". The party is always saved, so
// there is nothing to lose by leaving.
// ------------------------------------------------------------

const hubLink = window.EchoHubLink || null;
if (hubLink) {
    hubLink.init({ say: text => speak(text) });
    const partyCommand = processCommand;
    processCommand = function (command) {
        if (hubLink.isCommand(command)) hubLink.handleCommand(command);
        else partyCommand(command);
    };
}

// ------------------------------------------------------------
// TAPPING
// ------------------------------------------------------------

handleClick = function () {
    if (party.stage === 'start') { begin(); return; }
    if (talking) listen(); else typeBox.focus();
};

function begin() {
    micButton.classList.remove('start-button');
    document.body.classList.add('started');
    game.started = true;
    const saves = savedParties();
    if (saves.length) {
        party.stage = 'resume';
        sayAll(['Welcome back to Echo Dungeon Party.', ...(saves.length === 1
            ? [`One party is saved. ${saves[0].line}`, `Tap and say load ${saves[0].name} to carry on, or say new player to start fresh.`]
            : [`${saves.length} parties are saved.`, ...saves.map(p => p.line), 'Tap and say load, then the name. Or say new player to start fresh.'])]);
    } else {
        party.stage = 'name';
        sayAll(['Welcome to Echo Dungeon Party.', 'You lead a group of heroes. They can split up, explore on their own, and come to each other\'s aid.',
            talking ? 'Tap anywhere to talk.' : 'Type your answers in the box.', 'First, what is your name? Your party is saved under it.']);
    }
}

// V16's microphone takes the phone's first guess. The phone offers five,
// so pick the first one with a hero's name in it, or a saved player's
// name when loading.
function listen() {
    startListening();
    if (!recognition) return;
    const coreResult = recognition.onresult;
    recognition.onresult = event => {
        const guesses = Array.from(event.results[0]);
        const loading = /^(resume|name)$/.test(party.stage) || guesses.some(g => /\b(load|delete)\b/i.test(g.transcript));
        const named = loading ? guesses.find(g => findSave(g.transcript, true))
            : party.stage === 'playing' && guesses.find(g => tidy(g.transcript).trim().split(' ').some(w => heroNamed(w, true)));
        const best = named || guesses[0];
        if (best) showLines([best.transcript], 'you');
        coreResult(named ? { results: [[named].concat(guesses)] } : event);
    };
}

// ------------------------------------------------------------
// THE SCREEN
// For sighted friends and for testing. Screen readers skip it,
// because the game already says everything out loud.
// ------------------------------------------------------------

const log = document.getElementById('log');
function showLines(lines, who) {
    if (who !== 'you') log.querySelectorAll('.new').forEach(p => p.classList.remove('new'));
    lines.forEach(l => {
        const p = document.createElement('p');
        p.textContent = l;
        p.className = who || 'new';
        log.append(p);
    });
    while (log.children.length > 60) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
}

const map = document.getElementById('map');
function drawMap() {
    if (!party.heroes.length || party.stage !== 'playing') return;
    document.getElementById('quickStart').hidden = true;     // quick start is done with
    const cells = [];
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
        const key = `${x},${y}`;
        const room = game.dungeon.grid[key];
        const here = heroesAt(key);
        const cls = [room.visited ? 'seen' : '', party.fights[key] ? 'fight' : '', room.type === 'boss' ? 'boss' : ''].join(' ');
        const dot = room.visited && !here.length && roomPrize(room) ? '<i></i>' : '';
        cells.push(`<div class="${cls}">${dot}${here.map(h =>
            `<b class="h${party.heroes.indexOf(h)}${isUp(h) ? '' : ' down'}${h === game.player ? ' now' : ''}"></b>`).join('')}</div>`);
    }
    map.innerHTML = cells.join('');
    const list = document.getElementById('heroes');
    list.replaceChildren(...party.heroes.map((h, i) => {
        const p = document.createElement('p');
        const b = document.createElement('b');
        b.className = `h${i}`;
        p.className = h === game.player ? 'now' : '';
        const rings = document.createElement('small');
        const n = h.equippedRings.length;
        if (n) rings.textContent = ` ${n} ring${n > 1 ? 's' : ''}`;
        // The words "Violet's turn" as well as the color, so nobody has to
        // tell colors apart to see who acts.
        const name = document.createElement('strong');
        name.append(b, h === game.player ? `${h.name}'s turn` : h.name, rings);
        p.append(name, meter('health', h.health, h.maxHealth), meter('mana', h.mana, h.maxMana));
        return p;
    }));
}

// "Mana 120/140" with a bar under it, as full as the hero's mana
function meter(kind, now, max) {
    const line = document.createElement('span');
    line.className = kind;
    line.style.setProperty('--full', `${Math.round(100 * now / max)}%`);
    line.textContent = `${kind === 'mana' ? 'Mana' : 'Health'} ${now}/${max}`;
    return line;
}

micButton.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { if (party.stage === 'start') coreSpeak('Echo Dungeon Party, is ready. Tap the screen to begin.'); }, 1000);
});
