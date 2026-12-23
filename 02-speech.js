                // ============================================================
        // ECHO DUNGEON V16 - PART 2 (FIXED SPEECH RECOGNITION)
        // Merchant Items, Speech Systems, Character Creation
        // ============================================================

        // ============================================================
        // MERCHANT ITEMS - Complete V10.5 shop system
        // ============================================================
        
        const merchantItems = [
            { name: 'Health Potion', type: 'potion', price: 50 },
            { name: 'Mana Potion', type: 'potion', price: 40 },
            { name: 'Greater Health Potion', type: 'potion', price: 100, healing: 100 },
            { name: 'Greater Mana Potion', type: 'potion', price: 80, mana: 75 },
            { name: 'Supreme Health Potion', type: 'potion', price: 300, healing: 300, minLevel: 10 },
            { name: 'Supreme Mana Potion', type: 'potion', price: 250, mana: 200, minLevel: 10 },
            { name: 'Ultimate Health Potion', type: 'potion', price: 800, healing: 800, minLevel: 20 },
            { name: 'Ultimate Mana Potion', type: 'potion', price: 700, mana: 500, minLevel: 20 },
            { name: 'Elixir of Immortality', type: 'special_potion', price: 400, effect: 'revive', description: 'Auto-revive on death with 50% health' },
            { name: 'Potion of Giant Strength', type: 'special_potion', price: 300, effect: 'strength', duration: 3, description: 'Double attack damage for 3 battles' },
            { name: 'Elixir of Clarity', type: 'special_potion', price: 350, effect: 'clarity', description: 'All spells cost 50% less mana for 3 battles' },
            { name: "Merchant's Lucky Coin", type: 'special_item', price: 500, effect: '+50% gold from all sources', stat: 'goldBonus', value: 0.5 },
            { name: 'Crystal of Experience', type: 'special_item', price: 600, effect: '+100% experience gain', stat: 'expBonus', value: 1.0 },
            { name: 'Ring of Regeneration', type: 'special_ring', price: 400, effect: 'Restore 50 health per turn in combat', stat: 'regen', value: 50 },
            { name: 'Amulet of the Arcane Master', type: 'special_amulet', price: 700, effect: '+50 Max Mana and +10 spell damage', stat: 'arcane', manaValue: 50, damageValue: 10 },
            
            { name: 'Legendary Warhammer', type: 'weapon', price: 3500, attack: 65, class: 'warrior', description: 'Crushes all opposition' },
            { name: 'Staff of Ultimate Power', type: 'weapon', price: 4000, attack: 40, mana: 100, class: 'mage', description: 'Limitless arcane potential' },
            { name: 'Blades of the Phantom King', type: 'weapon', price: 3800, attack: 55, class: 'rogue', description: 'Strike from any shadow' },
            
            { name: 'Fortress Armor', type: 'armor', price: 4500, defense: 80, class: 'warrior', description: 'Impenetrable defense' },
            { name: 'Robes of Ultimate Magic', type: 'armor', price: 5000, defense: 60, mana: 120, class: 'mage', description: 'Channel infinite power' },
            { name: 'Suit of the Shadow Emperor', type: 'armor', price: 4800, defense: 70, class: 'rogue', description: 'One with darkness' },
            
            { name: 'Shield of the Immortal', type: 'shield', price: 5500, defense: 90, class: 'warrior', description: 'Nothing can harm you', minLevel: 10 },
            
            { name: 'Crown of Absolute Power', type: 'helmet', price: 6000, defense: 100, mana: 150, description: 'Ultimate authority', minLevel: 10 },
            
            { name: 'Gauntlets of the God Slayer', type: 'gloves', price: 5500, attack: 100, mana: 100, description: 'Destroy the divine', minLevel: 10 },
            
            { name: 'Boots of Infinity', type: 'boots', price: 5000, defense: 80, mana: 120, health: 150, description: 'Walk forever', minLevel: 10 },
            
            { name: 'Bracelet of the Cosmos', type: 'bracelet', price: 8000, attack: 80, mana: 200, description: 'Harness cosmic power', minLevel: 10 },
            { name: 'Bracelet of Annihilation', type: 'bracelet', price: 15000, attack: 150, mana: 350, description: 'Destroy all creation', minLevel: 20 }
        ];

        // ============================================================
        // SPEECH SYNTHESIS
        // ============================================================
        
        // A tap stops the narrator mid-sentence (see stopSpeech below).
        // speechToken goes up by one on every tap that interrupts. Lines
        // that were queued behind the interrupted one are skipped, but
        // anything the game does after speaking (like the enemy's turn)
        // still happens, so a fight never gets stuck.
        let speechToken = 0;
        let skippingStale = false;

        function speak(text, callback) {
            // Lines that come straight after an interrupted line are skipped.
            if (skippingStale) {
                if (callback) callback();
                return;
            }

            if (!window.speechSynthesis) {
                if (callback) callback();
                return;
            }
            
            try {
                window.speechSynthesis.cancel();
            } catch(e) {
                // Ignore
            }
            
            const token = speechToken;
            let finished = false;
            const finish = function() {
                if (finished) return;
                finished = true;
                if (!callback) return;
                if (token !== speechToken) {
                    // The player tapped over this line. Do what comes next
                    // without saying the rest of it.
                    skippingStale = true;
                    try { callback(); } finally { skippingStale = false; }
                } else {
                    callback();
                }
            };

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1.0;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;
            
            utterance.onend = finish;
            utterance.onerror = finish;
            
            try {
                window.speechSynthesis.speak(utterance);
            } catch(e) {
                finish();
            }
        }

        // Stops whatever is being said, and skips the lines queued after it.
        function stopSpeech() {
            speechToken++;
            try {
                if (window.speechSynthesis) window.speechSynthesis.cancel();
            } catch(e) {
                // Ignore
            }
        }

        function speakSequence(messages, callback) {
            if (!messages || messages.length === 0) {
                if (callback) callback();
                return;
            }
            
            const message = messages.shift();

            // A sound in the list, like { sound: 'levelUp' }, plays in full
            // before the next line is spoken, so the two never overlap.
            if (message && typeof message === 'object' && message.sound) {
                const next = function() { speakSequence(messages, callback); };
                if (skippingStale) { next(); return; }
                const token = speechToken;
                playSound(message.sound, function() {
                    if (token !== speechToken) {
                        skippingStale = true;
                        try { next(); } finally { skippingStale = false; }
                    } else {
                        next();
                    }
                });
                return;
            }

            speak(message, function() {
                speakSequence(messages, callback);
            });
        }

        // ============================================================
        // SPEECH RECOGNITION - V10.5 Pattern (Create fresh each time)
        // ============================================================

        // ============================================================
        // LISTENING CHIRP
        // ============================================================

        // A short chirp so the player knows when the microphone opens and closes.
        // 'start' rises, 'stop' falls. Made in the browser, no sound file needed.
        let chirpContext = null;
        function chirp(kind) {
            try {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (!AudioContextClass) return;
                if (!chirpContext) chirpContext = new AudioContextClass();
                if (chirpContext.state === 'suspended') chirpContext.resume();
                const now = chirpContext.currentTime;
                const tone = chirpContext.createOscillator();
                const volume = chirpContext.createGain();
                tone.type = 'sine';
                tone.frequency.setValueAtTime(kind === 'start' ? 660 : 880, now);
                tone.frequency.exponentialRampToValueAtTime(kind === 'start' ? 990 : 520, now + 0.12);
                volume.gain.setValueAtTime(0.0001, now);
                volume.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
                volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
                tone.connect(volume);
                volume.connect(chirpContext.destination);
                tone.start(now);
                tone.stop(now + 0.16);
            } catch (e) {
                // A missing chirp must never stop the game.
            }
        }

        // LEVEL UP TA-DAA
        // A short brass-style fanfare: a quick "ta", then a held "daa"
        // chord. Made in the browser like the chirp, no sound file needed.
        // done() runs when it has finished, or at once if sound is off.
        function playSound(kind, done) {
            let length = 0;
            try {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass && kind === 'levelUp') {
                    if (!chirpContext) chirpContext = new AudioContextClass();
                    if (chirpContext.state === 'suspended') chirpContext.resume();
                    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
                    const ctx = chirpContext;
                    const now = ctx.currentTime + 0.03;
                    const master = ctx.createGain();
                    master.gain.value = 0.32;
                    const soften = ctx.createBiquadFilter();
                    soften.type = 'lowpass';
                    soften.frequency.value = 2600;
                    soften.connect(master);
                    master.connect(ctx.destination);
                    // note(start, end, frequencies)
                    const note = function(start, end, freqs) {
                        freqs.forEach(function(f) {
                            ['sawtooth', 'triangle'].forEach(function(type) {
                                const osc = ctx.createOscillator();
                                const vol = ctx.createGain();
                                osc.type = type;
                                osc.frequency.setValueAtTime(f, now + start);
                                const peak = (type === 'sawtooth' ? 0.18 : 0.3) / freqs.length;
                                vol.gain.setValueAtTime(0.0001, now + start);
                                vol.gain.exponentialRampToValueAtTime(peak, now + start + 0.02);
                                vol.gain.setValueAtTime(peak, now + end - 0.12);
                                vol.gain.exponentialRampToValueAtTime(0.0001, now + end);
                                osc.connect(vol);
                                vol.connect(soften);
                                osc.start(now + start);
                                osc.stop(now + end + 0.02);
                            });
                        });
                    };
                    note(0, 0.14, [392.0, 523.25]);                        // ta  (G4 + C5)
                    note(0.19, 1.05, [523.25, 659.25, 783.99, 1046.5]);   // daa (C major chord)
                    length = 1150;
                }
            } catch (e) {
                // A missing sound must never stop the game.
                length = 0;
            }
            setTimeout(done, length);
        }

        // Every way listening can end is said out loud: a word that was
        // not understood, silence, a blocked microphone, a lost connection,
        // or a phone that never reports back. Each tap gets its own number,
        // so a late message from an older tap can never stop a newer one.
        let listenSession = 0;
        let listenTimer = null;
        const LISTEN_LIMIT_MS = 15000;
        const MIC_HELP = 'Echo Dungeon needs your permission to use the microphone. In Chrome, tap the icon at the left end of the address bar, choose Permissions, and turn on Microphone. If Chrome itself is not allowed, open your phone settings, then Apps, Chrome, Permissions, Microphone, and choose Allow. Then tap the screen and try again.';

        // MICROPHONE ACCESS, BLIND FRIENDLY
        // The first time, Chrome pops up a small question asking whether this
        // page may use the microphone. Before that happens, say what is coming
        // and how to answer it with TalkBack. If the microphone is blocked,
        // say how to turn it on instead of trying and failing.
        let micPermission = 'unknown'; // 'granted', 'denied', 'prompt' or 'unknown'
        let micAskExplained = false;
        try {
            if (navigator.permissions && navigator.permissions.query) {
                navigator.permissions.query({ name: 'microphone' }).then(function (status) {
                    micPermission = status.state;
                    status.onchange = function () { micPermission = status.state; };
                }).catch(function () {});
            }
        } catch (e) {}
        const MIC_ASK = 'Before I can listen, your phone will ask whether Echo Dungeon may use the microphone. ' +
            'When it asks, choose the option that starts with Allow. With TalkBack on, swipe right until you hear Allow, then double tap. ' +
            'Tap the screen again when you are ready to talk.';
        // True when listening can start now. Otherwise it has said why not.
        function micReady() {
            if (micPermission === 'denied') { speak(MIC_HELP); return false; }
            if (micPermission === 'prompt' && !micAskExplained) {
                micAskExplained = true;
                speak(MIC_ASK);
                return false;
            }
            return true;
        }
        // A short buzz when the microphone opens, felt as well as heard.
        function listenBuzz() {
            try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
        }
        // A Bluetooth keyboard or switch: Space or Enter talks, like a tap.
        document.addEventListener('keydown', function (event) {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            const focused = document.activeElement;
            if (focused && focused !== document.body && focused !== micButton) return;
            if (focused === micButton) return; // the button handles its own keys
            event.preventDefault();
            micButton.click();
        });

        function startListening() {
            if (!browserSupport.speechRecognition || !browserSupport.https) {
                speak('Voice recognition requires HTTPS and a compatible browser like Chrome or Edge.');
                return;
            }
            
            if (game.listening || recognition) {
                stopListening();
                speak('Stopped listening.');
                return;
            }

            if (!micReady()) return;

            // A tap while the game is talking stops the talking first,
            // so the player can cut in and the mic doesn't hear the voice.
            stopSpeech();

            const session = ++listenSession;
            const isCurrent = () => session === listenSession;
            let settled = false;
            const missed = (text) => speak(text + ' Tap to try again.');
            
            try {
                const Recognition = window.webkitSpeechRecognition || window.SpeechRecognition;
                recognition = new Recognition();
                recognition.continuous = false;
                recognition.lang = 'en-US';
                recognition.maxAlternatives = 5;
                
                recognition.onstart = () => {
                    if (!isCurrent()) return;
                    game.listening = true;
                    micButton.classList.add('listening');
                    listenBuzz();
                };
                
                recognition.onresult = (event) => {
                    if (!isCurrent()) return;
                    settled = true;
                    // The phone offers a few guesses at what was said. At the race step,
                    // use the first guess that names a race, not only the top guess.
                    const guesses = [];
                    const heard = event.results[0];
                    for (let i = 0; i < heard.length; i++) {
                        guesses.push(heard[i].transcript.toLowerCase().trim());
                    }
                    let command = guesses[0] || '';
                    if (!command) {
                        stopListening();
                        missed('I did not catch that.');
                        return;
                    }
                    if (game.needsRace) {
                        const offering = game.raceOffer !== null && game.raceOffer !== undefined;
                        const answerGuess = offering ? guesses.find(g => /\b(yes|yeah|yep|yup|sure|no|nope|nah|next)\b/.test(g)) : null;
                        const raceGuess = guesses.find(g => findRace(g));
                        if (answerGuess) command = answerGuess;
                        else if (raceGuess) command = raceGuess;
                    }
                    displayText(`You said: "${command}"`);
                    stopListening();
                    setTimeout(() => processCommand(command), 500);
                };

                recognition.onnomatch = () => {
                    if (!isCurrent()) return;
                    settled = true;
                    stopListening();
                    missed('I did not catch that.');
                };

                recognition.onerror = (event) => {
                    if (!isCurrent()) return;
                    settled = true;
                    stopListening();
                    const error = event && event.error;
                    if (error === 'not-allowed' || error === 'service-not-allowed') {
                        speak(MIC_HELP);
                    } else if (error === 'no-speech') {
                        missed('I did not hear anything.');
                    } else if (error === 'no-match') {
                        missed('I did not catch that.');
                    } else if (error === 'network') {
                        missed('Listening needs an internet connection, and it dropped.');
                    } else if (error === 'audio-capture') {
                        missed('I could not find a working microphone.');
                    } else if (error !== 'aborted') {
                        missed('Listening stopped before I caught that.');
                    }
                };
                
                // Some phones end without a result or an error when they do not understand.
                recognition.onend = () => {
                    if (!isCurrent()) return;
                    stopListening();
                    if (!settled) {
                        settled = true;
                        missed('I did not catch that.');
                    }
                };

                listenTimer = setTimeout(() => {
                    if (!isCurrent()) return;
                    const micOpened = game.listening;
                    stopListening();
                    if (micOpened) missed('I stopped listening because I did not catch anything.');
                    else speak(MIC_HELP);
                }, LISTEN_LIMIT_MS);
                
                chirp('start');
                recognition.start();
                
            } catch (e) {
                console.error('Recognition error:', e);
                stopListening();
                speak('Could not start listening. Please try again.');
            }
        }

        function stopListening() {
            if (game.listening) chirp('stop');
            game.listening = false;
            listenSession++;
            if (listenTimer) {
                clearTimeout(listenTimer);
                listenTimer = null;
            }
            micButton.classList.remove('listening');
            if (recognition) {
                const old = recognition;
                recognition = null;
                try {
                    if (old.abort) old.abort(); else old.stop();
                } catch (e) {}
            }
        }

        // ============================================================
        // COMMAND PROCESSOR
        // ============================================================
        
        // ============================================================
        // RACE WORDS
        // Phones often mishear a short word like "orc", so each race also
        // answers to the words it tends to be heard as, and to a number.
        // Returns 'human', 'elf', 'dwarf', 'orc', 'halfling', or null.
        // ============================================================

        function findRace(text) {
            const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ') + ' ';
            if (t.includes('human')) return 'human';
            if (/half ?l[iy]ng|half ?lin|half link|half lane|halfing|hobbit|hobbits/.test(t)) return 'halfling';
            if (t.includes('dwarf') || / (dwarves|dwarfs|wharf|dorf) /.test(t)) return 'dwarf';
            if (/ (elf|elves|elk|self) /.test(t)) return 'elf';
            if (/ (orc|orcs|orc's|ork|orks|orca|orcas|orcish|org|or|ore|oar|oars|arc|ark|oak|work|fork|pork|ok|okay|oc|och|orch|arch|awk|auk|hawk|hork|york|orb) /.test(t)) return 'orc';
            // Numbers, in the order the races are read out.
            if (/ (4|four|for|fourth|fore) /.test(t)) return 'orc';
            if (/ (1|one|won|first) /.test(t)) return 'human';
            if (/ (2|two|to|too|second) /.test(t)) return 'elf';
            if (/ (3|three|tree|free|third) /.test(t)) return 'dwarf';
            if (/ (5|five|fifth|fife|hive) /.test(t)) return 'halfling';
            return null;
        }

        function raceOfferQuestion(race) {
            const name = races[race].name;
            const article = /^[aeiou]/i.test(name) ? 'an' : 'a';
            return `Would you like to be ${article} ${name}? ${races[race].description}. Say yes or no.`;
        }

        function processCommand(command) {
            const cmd = command.toLowerCase().trim();
            
            // Start of play when saved heroes exist: load one, or make a new one.
            if (game.needsStartChoice) {
                const heroes = savedHeroes();
                const hero = matchSavedHero(cmd);
                if (/\b(new|create|fresh)\b/.test(cmd)) {
                    game.needsStartChoice = false;
                    game.needsGender = true;
                    speakSequence([
                        'Let us create a new hero!',
                        'First, what is your gender? Say male, or female.'
                    ]);
                } else if (hero) {
                    loadGame(hero.name);
                } else if (/\b(list|saves|who)\b/.test(cmd)) {
                    listSavedCharacters();
                } else if (heroes.length === 1 && /\b(load|continue|resume|yes|play|back|old)\b/.test(cmd)) {
                    loadGame(heroes[0].name);
                } else {
                    speakSequence([
                        cmd ? `I heard ${cmd}.` : 'I did not catch that.',
                        heroes.length === 1
                            ? `Say load ${heroes[0].name}, or say new hero.`
                            : 'Say load and a hero\'s name, list saves to hear them, or new hero.'
                    ]);
                }
                return;
            }
            
            // A saved hero can be loaded at any point while making a new one.
            if (!game.initialized && /\b(load|continue|resume)\b/.test(cmd)) {
                const hero = matchSavedHero(cmd);
                if (hero) {
                    loadGame(hero.name);
                } else {
                    listSavedCharacters();
                }
                return;
            }
            
            // Gender selection with flexible recognition
            if (game.needsGender) {
                if ((cmd.includes('male') || cmd.includes('dude')) && !cmd.includes('female')) {
                    game.player.gender = 'male';
                    game.needsGender = false;
                    game.needsRace = true;
                    speakSequence([
                        'Male selected!',
                        'Now, what is your race?',
                        'You can be a Human, Elf, Dwarf, Orc, or Halfling.',
                        'Humans are balanced. Elves have more mana. Dwarves have more health. Orcs are strong warriors. Halflings are lucky and hard to hit.',
                        'You can also say a number: one for Human, two for Elf, three for Dwarf, four for Orc, five for Halfling.'
                    ]);
                } else if (cmd.includes('female')) {
                    game.player.gender = 'female';
                    game.needsGender = false;
                    game.needsRace = true;
                    speakSequence([
                        'Female selected!',
                        'Now, what is your race?',
                        'You can be a Human, Elf, Dwarf, Orc, or Halfling.',
                        'Humans are balanced. Elves have more mana. Dwarves have more health. Orcs are strong warriors. Halflings are lucky and hard to hit.',
                        'You can also say a number: one for Human, two for Elf, three for Dwarf, four for Orc, five for Halfling.'
                    ]);
                } else {
                    speak('Please say male, or female.');
                }
                return;
            }
            
            // Race selection
            if (game.needsRace) {
                const raceOrder = ['human', 'elf', 'dwarf', 'orc', 'halfling'];
                let race = null;
                
                // Answering yes or no to "Would you like to be ...?"
                if (game.raceOffer !== null && game.raceOffer !== undefined) {
                    if (/\b(yes|yeah|yep|yup|sure|okay|ok|please|correct|right|that one)\b/.test(cmd)) {
                        race = raceOrder[game.raceOffer];
                    } else if (/\b(no|nope|nah|next|not|skip)\b/.test(cmd) && !findRace(cmd.replace(/\b(no|not)\b/g, ''))) {
                        game.raceOffer = (game.raceOffer + 1) % raceOrder.length;
                        speak(raceOfferQuestion(raceOrder[game.raceOffer]));
                        return;
                    }
                }
                
                if (!race) race = findRace(cmd);
                
                if (race && races[race]) {
                    game.raceOffer = null;
                    game.player.race = race;
                    game.needsRace = false;
                    game.needsClass = true;
                    speakSequence([
                        `${races[race].name} chosen! ${races[race].description}.`,
                        'Now choose your class!',
                        'Warrior: Strong melee fighter with high health.',
                        'Mage: Master of magic with powerful spells.',
                        'Rogue: Agile and cunning with special abilities.'
                    ]);
                } else {
                    // Not understood: go through the races one at a time, so a yes or no is enough.
                    if (game.raceOffer === null || game.raceOffer === undefined) game.raceOffer = 0;
                    speakSequence([
                        cmd ? `I heard ${cmd}.` : 'I did not catch that.',
                        'Let us go one at a time.',
                        raceOfferQuestion(raceOrder[game.raceOffer])
                    ]);
                }
                return;
            }
            
            // Class selection
            if (game.needsClass) {
                if (cmd.includes('warrior')) {
                    game.player.class = 'warrior';
                    game.needsClass = false;
                    speak('Excellent! What is your name, brave warrior?');
                } else if (cmd.includes('mage') || cmd.includes('wizard')) {
                    game.player.class = 'mage';
                    game.needsClass = false;
                    speak(`Wonderful! What is your name, wise ${heroTitle()}?`);
                } else if (cmd.includes('rogue') || cmd.includes('thief')) {
                    game.player.class = 'rogue';
                    game.needsClass = false;
                    speak('Perfect! What is your name, cunning rogue?');
                } else {
                    speak('Please choose Warrior, Mage, or Rogue.');
                }
                return;
            }
            
            // Name input
            if (game.player.class && !game.player.name) {
                // Never let a new hero take a saved hero's name: the new one
                // would save over the old one.
                command = command.replace(/[.!?,;:]+$/, '').trim();
                const clash = savedHeroes().find(h => h.plain && h.plain === plainName(command));
                if (clash) {
                    speakSequence([
                        `You already have a saved hero named ${clash.name}.`,
                        `Say load ${clash.name} to play that hero, or say a different name for this one.`
                    ]);
                    return;
                }
                game.player.name = command.charAt(0).toUpperCase() + command.slice(1);
                initializeCharacter();
                return;
            }
            
            // Merchant mode
            if (game.merchantOpen) {
                if (handleSellCommand(cmd)) {
                    // sold, or listed what can be sold
                } else if (cmd.includes('leave') || cmd.includes('exit') || cmd.includes('close')) {
                    game.merchantOpen = false;
                    speak('You leave the merchant.');
                } else if (cmd.includes('buy') || cmd.includes('purchase')) {
                    buyFromMerchant(cmd);
                } else if (cmd.includes('what') || cmd.includes('wares') || cmd.includes('stock') || cmd.includes('list')) {
                    listMerchantWares(cmd);
                } else if (merchantItems.some(item => cmd.includes(item.name.toLowerCase()))) {
                    // The microphone often hears "buy" as "by" or "bye".
                    // In the shop, naming an item is enough to buy it.
                    buyFromMerchant(cmd);
                } else if (merchantGroupFor(cmd) || /\b(everything|all)\b/.test(cmd)) {
                    // "potions", "weapons", "gear", "magic items" or "everything"
                    listMerchantWares(cmd);
                } else {
                    speak('Say what do you have, a group like potions, buy and an item name, sell junk, or leave.');
                }
                return;
            }
            
            // Combat mode
            if (game.combat) {
                if (/\b(enemies|enemy|who is left|how many|foes)\b/.test(cmd) && !cmd.includes('attack')) {
                    listFoes();
                } else if (cmd.includes('attack') || cmd.includes('fight')) {
                    playerAttack();
                } else if (cmd.includes('defend') || cmd.includes('block') || cmd.includes('guard')) {
                    playerDefend();
                } else if (cmd.includes('special') || cmd.includes('ability')) {
                    playerSpecial();
                } else if (cmd.includes('cast') || cmd.includes('spell')) {
                    castSpell(cmd);
                } else if (cmd.includes('potion') || cmd.includes('use') || cmd.includes('drink') || cmd.includes('heal')) {
                    processPotionCommand(cmd);
                } else if (cmd.includes('flee') || cmd.includes('run') || cmd.includes('escape')) {
                    attemptFlee();
                } else {
                    speak('Say attack, defend, special, cast spell, use potion, or flee. Say enemies to hear who is left.');
                }
                return;
            }
            
            // Exploration commands
            if (game.initialized && isSellCommand(cmd)) {
                // checked first so 'sell healing ring' or 'sell chest plate' can't drink a potion or open a chest
                speak('Only a merchant buys loot. Find a merchant room, say merchant, then say sell junk.');
            } else if (game.initialized &&
                       /\b(examine|inspect|look at|describe|what does|what do|what is|what's|whats|tell me about|check)\b/.test(cmd) &&
                       examineItem(cmd)) {
                // said what an item does
            } else if (game.initialized && /\b(gear|equipment|equipped|wearing)\b/.test(cmd)) {
                describeEquipment();
            } else if (cmd.includes('status') || cmd.includes('stats') || cmd.includes('check')) {
                characterStatus();
            } else if (cmd.includes('inventory') || cmd.includes('items') || cmd.includes('bag')) {
                listInventory();
            } else if (cmd.includes('remove ring') || cmd.includes('unequip ring')) {
                removeRing(cmd);
            } else if (cmd.includes('shrine') || cmd.includes('pray') || cmd.includes('blessing')) {
                useShrine();
            } else if (cmd.includes('potion') || cmd.includes('use') || cmd.includes('drink') || cmd.includes('heal')) {            
                processPotionCommand(cmd);
            } else if (cmd.includes('north') || cmd.includes('forward')) {
                move('north');
            } else if (cmd.includes('south') || cmd.includes('back')) {
                move('south');
            } else if (cmd.includes('east') || cmd.includes('right')) {
                move('east');
            } else if (cmd.includes('west') || cmd.includes('left')) {
                move('west');
            } else if (cmd.includes('meditate') || cmd.includes('rest')) {
                meditate();
            } else if (cmd.includes('look') || cmd.includes('around') || cmd.includes('where')) {
                describeRoom();
            } else if (cmd.includes('search') || cmd.includes('examine')) {
                searchRoom();
            } else if (cmd.includes('open chest') || cmd.includes('chest') || cmd.includes('loot')) {
                openChest();
            } else if (cmd.includes('fountain') || cmd.includes('drink water')) {
                useFountain();
            } else if (cmd.includes('stairs') || cmd.includes('go down') || cmd.includes('descend')) {
                useStairs();
            } else if (cmd.includes('merchant') || cmd.includes('shop') || cmd.includes('trade')) {
                talkToMerchant();
            } else if (cmd.includes('wear ring') || cmd.includes('equip ring') || cmd.includes('put on ring')) {
                equipRing(cmd);
            } else if (cmd.includes('equip amulet') || cmd.includes('wear amulet')) {
                equipAmulet(cmd);
            } else if (cmd.includes('equip bracelet') || cmd.includes('wear bracelet')) {
                equipBracelet(cmd);
            } else if (cmd.includes('equip') || cmd.includes('wear')) {
                equipItem(cmd);
            } else if (cmd.includes('read book') || cmd.includes('read') || cmd.includes('learn')) {
                readBook(cmd);
            } else if (cmd.includes('save')) {
                saveGame(cmd.replace('save', '').replace('game', '').trim() || null);
            } else if (cmd.includes('load')) {
                loadGame(cmd.replace('load', '').replace('game', '').trim() || null);
            } else if (cmd.includes('list') && cmd.includes('save')) {
                listSavedCharacters();
            } else if (cmd.includes('delete') && cmd.includes('save')) {
                deleteSave(cmd.replace('delete', '').replace('save', '').trim());
            } else if (cmd.includes('help')) {
                showHelp();
            } else if (cmd.includes('hint')) {
                giveHint();
            } else if (cmd.includes('junk') && (cmd.includes('add') || cmd.includes('put'))) {
                addToJunk(cmd);
            } else if (cmd.includes('view junk') || cmd.includes('check junk')) {
                viewJunk();
            } else if (cmd.includes('lockpicks') || cmd.includes('lockpick')) {
                useLockpicks();
            } else {
                speak('Unknown command. Say help for options.');
            }
        }

        // ============================================================
        // INITIALIZE CHARACTER
        // ============================================================
        
        function initializeCharacter() {
            const classData = classes[game.player.class];
            const raceData = races[game.player.race];
            
            // Apply class stats with race bonuses
            game.player.health = classData.health + raceData.healthBonus;
            game.player.maxHealth = classData.maxHealth + raceData.healthBonus;
            game.player.mana = classData.mana + raceData.manaBonus;
            game.player.maxMana = classData.maxMana + raceData.manaBonus;
            game.player.gold = classData.gold;
            
            // Equip starting gear
            for (let item of classData.items) {
                if (item === 'Steel Sword' || item === 'Mystic Staff' || item === 'Shadow Daggers') {
                    game.player.weapon = item;
                } else if (item === 'Chainmail' || item === 'Enchanted Robes' || item === 'Shadow Leather') {
                    game.player.armor = item;
                } else if (item === 'Iron Shield') {
                    game.player.shield = item;
                } else {
                    game.player.inventory.push(item);
                }
            }
            
            // Add class special
            game.player.learnedAbilities.push(classData.special.name);
            
            // Calculate defense
            updateDefense();
            
            // Initialize
            game.initialized = true;
            game.phase = 'exploration';
            
            // Generate dungeon
            generateDungeon();
            
            // Welcome
            speakSequence([
                `Excellent! ${game.player.name} the ${game.player.race} ${heroTitle()} is ready for adventure!`,
                `You start with ${game.player.health} health, ${game.player.mana} mana, and ${game.player.gold} gold.`,
                `You are equipped with ${game.player.weapon}.`,
                `You stand at the entrance of the dungeon. A welcome chest awaits you!`,
                `The boss lurks in the far southeast corner at position 11, 11.`,
                `Tap anywhere and say help for commands. Good luck, brave hero!`
            ], () => {
                describeRoom();
            });
        }

        function updateDefense() {
            // Chest gear and merchant gear both count.
            const p = game.player;
            p.defense = gearStat(p.armor, 'defense') + gearStat(p.shield, 'defense') +
                        gearStat(p.helmet, 'defense') + gearStat(p.boots, 'defense');
        }

        // ============================================================
        // END OF PART 2 (FIXED)
        // Continue with Part 3...
        // ============================================================
        // Continue with Part 3...
        // ============================================================
