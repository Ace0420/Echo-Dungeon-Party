                // ============================================================
        // ECHO DUNGEON V16 - PART 3
        // Dungeon Generation, Movement, Rooms, Loot
        // ============================================================

        // ============================================================
        // DUNGEON GENERATION - V10.5 Distance-Based System
        // Boss always at 11,11. Enemy difficulty scales from center 6,6
        // ============================================================
        
        // How many times the hero has walked into each room on this floor.
        // Kept only while the page is open, never in saved games. From the
        // third visit on, a room gets a short description.
        let roomVisits = {};
        let briefHintGiven = false;

        // The floor boss waits in the far south east corner, and the only
        // stairs down are in the room just north of it. The stairs stay
        // sealed until the boss is beaten, so every floor's boss is a must.
        // (Older versions kept the stairs here too.)
        function bossRoomKey() {
            return `${game.dungeon.size - 1},${game.dungeon.size - 1}`;
        }
        function stairsRoomKey() {
            return `${game.dungeon.size - 1},${game.dungeon.size - 2}`;
        }
        function floorBossDefeated() {
            const bossRoom = game.dungeon.grid[bossRoomKey()];
            return !bossRoom || bossRoom.type !== 'boss';
        }

        // Puts a loaded floor in the same shape as a new one. Saves made
        // before December 23 could have stairs anywhere, or none at all.
        // Those floors get the stairs next to the boss, and any other
        // stairs become plain rooms. Nothing else on the floor changes.
        function settleFloorLayout() {
            const grid = game.dungeon.grid;
            if (!grid) return;
            const stairsKey = stairsRoomKey();
            for (const key in grid) {
                const room = grid[key];
                if (key !== stairsKey && room && room.type === 'special' && room.content === 'stairs') {
                    grid[key] = { type: 'empty', visited: room.visited };
                }
            }
            const here = grid[stairsKey];
            if (!here || here.type !== 'special' || here.content !== 'stairs') {
                grid[stairsKey] = { type: 'special', content: 'stairs', visited: !!(here && here.visited), used: false };
            }
        }

        function generateDungeon() {
            roomVisits = {};
            game.dungeon.grid = {};
            const center = { x: 6, y: 6 };
            
            for (let x = 0; x < game.dungeon.size; x++) {
                for (let y = 0; y < game.dungeon.size; y++) {
                    const key = `${x},${y}`;
                    
                    // Starting position - welcome chest
                    if (x === 6 && y === 6) {
                        game.dungeon.grid[key] = {
                            type: 'treasure',
                            content: 'welcome_chest',
                            visited: false,
                            looted: false
                        };
                        continue;
                    }
                    
                    // Boss room
                    if (key === bossRoomKey()) {
                        game.dungeon.grid[key] = {
                            type: 'boss',
                            content: 'lichKing',
                            visited: false
                        };
                        continue;
                    }

                    // The only stairs down, right next to the boss
                    if (key === stairsRoomKey()) {
                        game.dungeon.grid[key] = {
                            type: 'special',
                            content: 'stairs',
                            visited: false,
                            used: false
                        };
                        continue;
                    }
                    
                    // Calculate distance from center for scaling
                    const distance = Math.abs(x - center.x) + Math.abs(y - center.y);
                    
                    // 50% combat, 30% treasure, 20% special
                    const roll = Math.random() * 100;
                    
                    if (roll < 50) {
                        const leader = getEnemyByDistance(distance);
                        game.dungeon.grid[key] = {
                            type: 'combat',
                            content: leader,
                            visited: false
                        };
                        const crew = makeEnemyCrew(leader, game.dungeon.currentLevel);
                        if (crew.length) game.dungeon.grid[key].crew = crew;
                    } else if (roll < 80) {
                        game.dungeon.grid[key] = {
                            type: 'treasure',
                            content: 'chest',
                            visited: false,
                            looted: false
                        };
                    } else {
                        const specialTypes = ['fountain', 'shrine', 'merchant'];
                        game.dungeon.grid[key] = {
                            type: 'special',
                            content: specialTypes[Math.floor(Math.random() * specialTypes.length)],
                            visited: false,
                            used: false
                        };
                    }
                }
            }
            
            game.currentRoom = game.dungeon.grid['6,6'];
        }

        // MIXED GROUPS - from floor 3 down, some fights are a big creature
        // hanging out with smaller ones, like a troll with a few goblins.
        // The room keeps its group, so it is the same if you flee and come
        // back, and saves made before this simply have no groups.
        const ENEMY_SIZES = ['goblin', 'skeleton', 'orc', 'troll', 'demon', 'dragon'];

        function makeEnemyCrew(leader, floor) {
            if (floor < 3) return [];
            const rank = ENEMY_SIZES.indexOf(leader);
            if (rank < 1) return [];                // goblins are the smallest, so no crew
            const chance = floor >= 8 ? 0.45 : floor >= 5 ? 0.35 : 0.25;
            if (Math.random() >= chance) return [];
            const most = floor >= 8 ? 3 : floor >= 5 ? 2 : 1;
            const count = 1 + Math.floor(Math.random() * most);
            // The crew is one kind of smaller creature, one to three sizes down.
            const lowest = Math.max(0, rank - 3);
            const kind = ENEMY_SIZES[lowest + Math.floor(Math.random() * (rank - lowest))];
            const crew = [];
            for (let i = 0; i < count; i++) crew.push(kind);
            return crew;
        }

        function getEnemyByDistance(distance) {
            if (distance <= 2) return 'goblin';
            if (distance <= 4) return 'skeleton';
            if (distance <= 6) return 'orc';
            if (distance <= 8) return 'troll';
            if (distance <= 10) return 'demon';
            return 'dragon';
        }

        // ============================================================
        // MOVEMENT
        // ============================================================
        
        function move(direction) {
            const pos = game.player.position;
            let newX = pos.x;
            let newY = pos.y;
            
            if (direction === 'north') newY--;
            if (direction === 'south') newY++;
            if (direction === 'east') newX++;
            if (direction === 'west') newX--;
            
            if (newX < 0 || newX >= game.dungeon.size || newY < 0 || newY >= game.dungeon.size) {
                speak('You cannot go that way. You are at the edge of the dungeon.');
                return;
            }
            
            game.player.position.x = newX;
            game.player.position.y = newY;
            
            const key = `${newX},${newY}`;
            game.currentRoom = game.dungeon.grid[key];
            
            if (!game.currentRoom.visited) {
                game.currentRoom.visited = true;
                game.player.roomsExplored++;
                
                // Auto-save every 5 rooms
                if (game.player.roomsExplored % 5 === 0) {
                    saveGame();
                }
            }
            
            const visitKey = `${game.dungeon.currentLevel}:${key}`;
            roomVisits[visitKey] = (roomVisits[visitKey] || 0) + 1;
            describeRoom(roomVisits[visitKey] > 2 ? 'brief' : undefined);
        }

        // ============================================================
        // DESCRIBE ROOM
        // ============================================================
        
        // Short versions for rooms the hero has already been in twice.
        // Returns '' for rooms that should always get the full version.
        function briefRoomLine(room) {
            if (room.type === 'treasure') {
                if (room.content === 'welcome_chest') return room.looted ? 'The dungeon entrance.' : '';
                if (room.content === 'boss_chest') return room.looted ? 'The quiet boss chamber. The stairs are one room north.' : 'The boss chamber. Its great chest waits. Say open chest.';
                return room.looted ? 'Empty chest room.' : 'Chest room. Say open chest.';
            }
            if (room.type === 'special') {
                if (room.content === 'fountain') return room.used ? 'Dried fountain.' : 'Fountain room. Say drink fountain.';
                if (room.content === 'shrine') return room.used ? 'Silent shrine.' : 'Shrine room. Say use shrine.';
                if (room.content === 'merchant') return 'The merchant. Say merchant to trade.';
                if (room.content === 'stairs') return floorBossDefeated() ? 'The stairs down. Say use stairs.' : 'The sealed stairs. The boss is one room south.';
                return '';
            }
            if (room.type === 'combat' || room.type === 'boss') return '';
            return 'Empty room.';
        }

        // describeRoom('brief') gives the short version when there is one.
        // "Look around" always calls it plain, for the full description.
        function describeRoom(detail) {
            const room = game.currentRoom;
            const pos = game.player.position;

            if (detail === 'brief') {
                const brief = briefRoomLine(room);
                if (brief) {
                    if (!briefHintGiven) {
                        briefHintGiven = true;
                        speak(brief + ' You have been here before. Say look around any time for the full description.');
                    } else {
                        speak(brief);
                    }
                    return;
                }
            }
            
            if (room.type === 'combat') {
                startCombat(room.content, room.crew);
            } else if (room.type === 'boss') {
                startBossCombat();
            } else if (room.type === 'treasure') {
                if (room.content === 'welcome_chest') {
                    speak('You are at the dungeon entrance. A shiny welcome chest sits before you! Say open chest to claim your starting gift.');
                } else if (room.content === 'boss_chest') {
                    if (room.looted) {
                        speak('The boss chamber is quiet now. You already emptied the great chest. The stairs down are one room north.');
                    } else {
                        speak('The boss lies defeated. Its great chest waits here for you. Say open chest to claim the treasure.');
                    }
                } else if (room.looted) {
                    speak('This room has an empty chest. You already took the treasure.');
                } else {
                    speak('You enter a room with a treasure chest! Say open chest to see what is inside.');
                }
            } else if (room.type === 'special') {
                if (room.content === 'fountain') {
                    if (room.used) {
                        speak('You find a dried fountain. Its magic has been spent.');
                    } else {
                        speak('You find a magical fountain! Crystal clear water flows from it. Say drink fountain to restore your health and mana.');
                    }
                } else if (room.content === 'shrine') {
                    if (room.used) {
                        speak('You find a silent shrine. Its blessing has been given.');
                    } else {
                        speak('You discover an ancient shrine! Divine energy radiates from it. Say use shrine to receive a blessing.');
                    }
                } else if (room.content === 'merchant') {
                    speak('A friendly merchant greets you! Say merchant to browse their wares.');
                } else if (room.content === 'stairs') {
                    if (floorBossDefeated()) {
                        speak('You find a descending staircase! The boss is beaten, so the way is open. Say use stairs to descend to the next floor.');
                    } else {
                        speak('You find a descending staircase, but a dark power seals it shut. The floor boss guards it from the next room, one step south. Beat the boss to open the stairs.');
                    }
                }
            } else {
                speak('The room is empty now.');
            }
        }

        function searchRoom() {
            const room = game.currentRoom;
            
            if (room.type === 'treasure' && !room.looted) {
                speak('You find a chest! Say open chest to loot it.');
            } else if (room.type === 'special') {
                describeRoom();
            } else {
                const searchRoll = Math.random();
                if (searchRoll < 0.3) {
                    const goldFound = Math.floor(Math.random() * 20 + 10) * game.dungeon.currentLevel;
                    game.player.gold += goldFound;
                    speak(`You search carefully and find ${goldFound} hidden gold!`);
                } else if (searchRoll < 0.5) {
                    const potionTypes = ['Health Potion', 'Mana Potion'];
                    const potion = potionTypes[Math.floor(Math.random() * potionTypes.length)];
                    game.player.inventory.push(potion);
                    speak(`You find a hidden ${potion}!`);
                } else {
                    speak('You search the room but find nothing of value.');
                }
            }
        }

        // ============================================================
        // OPEN CHEST - Floor-appropriate loot
        // ============================================================
        
        // A book for one of this hero's own class abilities that they can
        // learn now and do not already know or carry. Null if there is none.
        function pickAbilityBook() {
            const carried = game.player.inventory.filter(i => typeof i === 'string' && i.indexOf('Book of ') === 0);
            const available = abilities.filter(a =>
                a.class === game.player.class &&
                (!a.minLevel || game.player.level >= a.minLevel) &&
                !game.player.learnedAbilities.includes(a.name) &&
                !carried.includes(`Book of ${a.name}`)
            );
            if (available.length === 0) return null;
            const ability = available[Math.floor(Math.random() * available.length)];
            return `Book of ${ability.name}`;
        }

        // The best gear for this hero's class that this floor allows,
        // picked from the top few they are not already carrying or wearing.
        function pickBossGear(floor) {
            const cls = game.player.class;
            const fits = item => (!item.class || item.class === cls) && (!item.minLevel || item.minLevel <= floor);
            const owned = new Set(game.player.inventory.filter(i => typeof i === 'string'));
            for (const slot of ['weapon', 'armor', 'shield', 'helmet', 'gloves', 'boots']) {
                if (game.player[slot]) owned.add(game.player[slot]);
            }
            const lists = [equipment.weapons, equipment.armor, equipment.helmets, equipment.gloves, equipment.boots];
            if (cls === 'warrior') lists.push(equipment.shields);
            const pool = [].concat(...lists).filter(fits).filter(i => !owned.has(i.name));
            if (pool.length === 0) return null;
            pool.sort((a, b) => b.value - a.value);
            const top = pool.slice(0, 4);
            return top[Math.floor(Math.random() * top.length)];
        }

        // What the boss leaves behind: far better than an ordinary chest.
        function fillBossChest(floor, loot) {
            const gold = 300 + 200 * floor;
            game.player.gold += gold;
            loot.push(`${gold} gold`);

            const potions = floor >= 20
                ? ['Ultimate Health Potion', 'Ultimate Mana Potion']
                : ['Supreme Health Potion', 'Supreme Mana Potion'];
            for (const potion of potions) {
                game.player.inventory.push(potion);
                loot.push(potion);
            }

            const gear = pickBossGear(floor);
            if (gear) {
                game.player.inventory.push(gear.name);
                loot.push(gear.name);
            }

            const gem = treasures[Math.floor(Math.random() * treasures.length)];
            game.player.inventory.push(gem.name);
            loot.push(gem.name);

            if (Math.random() < 0.5) {
                const availableRings = rings.filter(r => !r.minLevel || game.player.level >= r.minLevel);
                if (availableRings.length > 0) {
                    const ring = availableRings[Math.floor(Math.random() * availableRings.length)];
                    game.player.inventory.push(ring.name);
                    loot.push(ring.name);
                }
            }

            const book = pickAbilityBook();
            if (book) {
                game.player.inventory.push(book);
                loot.push(`${book}. Say read book to learn it`);
            }
        }

        function openChest() {
            const room = game.currentRoom;
            
            if (room.type !== 'treasure') {
                speak('There is no chest here.');
                return;
            }
            
            if (room.looted) {
                speak('This chest is empty. You already took everything.');
                return;
            }
            
            room.looted = true;
            
            // Welcome chest
            if (room.content === 'welcome_chest') {
                const gold = 50;
                game.player.gold += gold;
                game.player.inventory.push('Health Potion');
                game.player.inventory.push('Mana Potion');
                
                speakSequence([
                    'You open the welcome chest!',
                    `You found ${gold} gold!`,
                    'You found a Health Potion!',
                    'You found a Mana Potion!',
                    'Your adventure begins!'
                ]);
                return;
            }
            
            // Regular chest - scales with floor
            const floor = game.dungeon.currentLevel;
            const loot = [];
            const bossChest = room.content === 'boss_chest';

            if (bossChest) {
                fillBossChest(floor, loot);
            } else {
            
            // Gold
            const gold = Math.floor((20 + Math.random() * 30) * floor);
            game.player.gold += gold;
            loot.push(`${gold} gold`);
            
            // Potions based on floor
            const potionRoll = Math.random();
            if (floor < 5) {
                if (potionRoll < 0.6) {
                    game.player.inventory.push('Health Potion');
                    loot.push('Health Potion');
                }
                if (potionRoll > 0.4) {
                    game.player.inventory.push('Mana Potion');
                    loot.push('Mana Potion');
                }
            } else if (floor < 10) {
                if (potionRoll < 0.5) {
                    game.player.inventory.push('Greater Health Potion');
                    loot.push('Greater Health Potion');
                }
                if (potionRoll > 0.5) {
                    game.player.inventory.push('Greater Mana Potion');
                    loot.push('Greater Mana Potion');
                }
            } else if (floor < 20) {
                game.player.inventory.push('Supreme Health Potion');
                game.player.inventory.push('Supreme Mana Potion');
                loot.push('Supreme Health Potion');
                loot.push('Supreme Mana Potion');
            } else {
                game.player.inventory.push('Ultimate Health Potion');
                game.player.inventory.push('Ultimate Mana Potion');
                loot.push('Ultimate Health Potion');
                loot.push('Ultimate Mana Potion');
            }
            
            // Equipment chance (15%)
            if (Math.random() < 0.15) {
                const equipTypes = ['weapon', 'armor', 'helmet', 'gloves', 'boots'];
                const equipType = equipTypes[Math.floor(Math.random() * equipTypes.length)];
                
                let equipList = [];
                if (equipType === 'weapon') equipList = equipment.weapons.filter(w => w.class === game.player.class);
                else if (equipType === 'armor') equipList = equipment.armor.filter(a => a.class === game.player.class);
                else if (equipType === 'helmet') equipList = equipment.helmets;
                else if (equipType === 'gloves') equipList = equipment.gloves;
                else if (equipType === 'boots') equipList = equipment.boots;
                
                if (equipList.length > 0) {
                    const item = equipList[Math.floor(Math.random() * equipList.length)];
                    game.player.inventory.push(item.name);
                    loot.push(item.name);
                }
            }
            
            // Ring chance (10%)
            if (Math.random() < 0.1) {
                const availableRings = rings.filter(r => !r.minLevel || game.player.level >= r.minLevel);
                if (availableRings.length > 0) {
                    const ring = availableRings[Math.floor(Math.random() * availableRings.length)];
                    game.player.inventory.push(ring.name);
                    loot.push(ring.name);
                }
            }
            
            // Treasure chance (8%)
            if (Math.random() < 0.08) {
                const treasure = treasures[Math.floor(Math.random() * treasures.length)];
                game.player.inventory.push(treasure.name);
                loot.push(treasure.name);
            }
            }   // end of the regular chest
            
            // A picked lock opens the chest more carefully, so it gives more.
            const pickedLock = game.lockpickBonus === true;
            game.lockpickBonus = false;
            if (pickedLock) {
                const bonusGold = Math.floor((25 + Math.random() * 25) * floor);
                game.player.gold += bonusGold;
                loot.push(`${bonusGold} bonus gold from the hidden compartment`);
                const gem = treasures[Math.floor(Math.random() * treasures.length)];
                game.player.inventory.push(gem.name);
                loot.push(gem.name);
                if (Math.random() < 0.3) {
                    const availableRings = rings.filter(r => !r.minLevel || game.player.level >= r.minLevel);
                    if (availableRings.length > 0) {
                        const ring = availableRings[Math.floor(Math.random() * availableRings.length)];
                        game.player.inventory.push(ring.name);
                        loot.push(ring.name);
                    }
                }
            }
            
            // Ability book chance, for every class, on every floor.
            // 15% from a chest, 40% from a chest whose lock was picked.
            // The boss chest always has one already, when there is one to find.
            if (!bossChest && Math.random() < (pickedLock ? 0.4 : 0.15)) {
                const book = pickAbilityBook();
                if (book) {
                    game.player.inventory.push(book);
                    loot.push(book);
                }
            }
            
            // Announce loot
            const messages = [pickedLock ? 'You expertly pick the lock and find a hidden compartment!' : (bossChest ? 'You open the great chest of the floor boss!' : 'You open the chest!')];
            for (let item of loot) {
                messages.push(`You found ${item}!`);
            }
            speakSequence(messages);
        }

        // ============================================================
        // USE FOUNTAIN
        // ============================================================
        
        function useFountain() {
            const room = game.currentRoom;
            
            if (room.type !== 'special' || room.content !== 'fountain') {
                speak('There is no fountain here.');
                return;
            }
            
            if (room.used) {
                speak('The fountain has run dry. Its magic is spent.');
                return;
            }
            
            room.used = true;
            
            const healthRestored = game.player.maxHealth - game.player.health;
            const manaRestored = game.player.maxMana - game.player.mana;
            
            game.player.health = game.player.maxHealth;
            game.player.mana = game.player.maxMana;
            
            speakSequence([
                'You drink from the magical fountain!',
                'Cool, refreshing water flows through you!',
                `You restored ${healthRestored} health and ${manaRestored} mana!`,
                'You feel completely refreshed!'
            ]);
        }

        // ============================================================
        // USE SHRINE
        // ============================================================
        
        function useShrine() {
            const room = game.currentRoom;
            
            if (room.type !== 'special' || room.content !== 'shrine') {
                speak('There is no shrine here.');
                return;
            }
            
            if (room.used) {
                speak('The shrine is silent. Its blessing has been given.');
                return;
            }
            
            room.used = true;
            
            const blessings = [
                { type: 'health', amount: 50 },
                { type: 'mana', amount: 50 },
                { type: 'gold', amount: 100 },
                { type: 'experience', amount: 50 }
            ];
            
            const blessing = blessings[Math.floor(Math.random() * blessings.length)];
            
            if (blessing.type === 'health') {
                game.player.maxHealth += blessing.amount;
                game.player.health += blessing.amount;
                speak(`The shrine blesses you! Your maximum health increased by ${blessing.amount}!`);
            } else if (blessing.type === 'mana') {
                game.player.maxMana += blessing.amount;
                game.player.mana += blessing.amount;
                speak(`The shrine blesses you! Your maximum mana increased by ${blessing.amount}!`);
            } else if (blessing.type === 'gold') {
                game.player.gold += blessing.amount;
                speak(`The shrine blesses you with ${blessing.amount} gold!`);
            } else if (blessing.type === 'experience') {
                gainExperience(blessing.amount);
            }
        }

        // ============================================================
        // USE STAIRS
        // ============================================================
        
        function useStairs() {
            const room = game.currentRoom;
            
            if (room.type !== 'special' || room.content !== 'stairs') {
                speak(`There are no stairs here. The only stairs down are in the far south east, at ${stairsRoomKey().replace(',', ', ')}, one room north of the boss.`);
                return;
            }

            if (!floorBossDefeated()) {
                speak('The stairs are sealed. A dark power holds them shut while the floor boss lives. The boss is one room south of here, in the far south east corner. Beat it and the stairs will open.');
                return;
            }
            
            game.dungeon.currentLevel++;
            game.player.position = { x: 6, y: 6 };
            
            speakSequence([
                `You descend to floor ${game.dungeon.currentLevel}!`,
                'The air grows colder and more dangerous.',
                'Enemies here are much stronger!'
            ], () => describeRoom());
            
            generateDungeon();
            saveGame(null, true);   // quietly, so it does not cut off the lines above
        }

        // ============================================================
        // MEDITATE - Scales with level (+10 per level)
        // ============================================================
        
        function meditate() {
            const manaRestore = 10 * game.player.level;
            const oldMana = game.player.mana;
            game.player.mana = Math.min(game.player.maxMana, game.player.mana + manaRestore);
            const actualRestore = game.player.mana - oldMana;
            
            if (actualRestore > 0) {
                speak(`You meditate and restore ${actualRestore} mana. Current mana: ${game.player.mana} of ${game.player.maxMana}.`);
            } else {
                speak(`Your mana is already full at ${game.player.maxMana}.`);
            }
        }

        // ============================================================
        // INVENTORY MANAGEMENT
        // ============================================================
        
        function listInventory() {
            if (game.player.inventory.length === 0) {
                speak('Your inventory is empty.');
                return;
            }
            
            const messages = [`You have ${game.player.inventory.length} items:`];
            
            const itemCounts = {};
            for (let item of game.player.inventory) {
                itemCounts[item] = (itemCounts[item] || 0) + 1;
            }
            
            for (let item in itemCounts) {
                const count = itemCounts[item];
                messages.push(`${item}: ${count}`);
            }
            
            speakSequence(messages);
        }

        function processPotionCommand(cmd) {
            if (cmd.includes('health')) {
                usePotion('health');
            } else if (cmd.includes('mana')) {
                usePotion('mana');
            } else {
                speak('Say health potion or mana potion.');
            }
        }

        function usePotion(type) {
            const potionPriority = type === 'health' 
                ? ['Ultimate Health Potion', 'Supreme Health Potion', 'Greater Health Potion', 'Health Potion']
                : ['Ultimate Mana Potion', 'Supreme Mana Potion', 'Greater Mana Potion', 'Mana Potion'];
            
            let foundPotion = null;
            let potionName = null;
            
            for (let potion of potionPriority) {
                const index = game.player.inventory.indexOf(potion);
                if (index !== -1) {
                    foundPotion = potion;
                    game.player.inventory.splice(index, 1);
                    break;
                }
            }
            
            if (!foundPotion) {
                speak(`You don't have any ${type} potions.`);
                return;
            }
            
            if (type === 'health') {
                const healAmounts = { 'Health Potion': 50, 'Greater Health Potion': 100, 'Supreme Health Potion': 300, 'Ultimate Health Potion': 800 };
                const amount = healAmounts[foundPotion];
                const oldHealth = game.player.health;
                game.player.health = Math.min(game.player.maxHealth, game.player.health + amount);
                const actualHeal = game.player.health - oldHealth;
                speak(`You drink ${foundPotion}! You restored ${actualHeal} health. Current health: ${game.player.health} of ${game.player.maxHealth}.`);
            } else {
                const manaAmounts = { 'Mana Potion': 30, 'Greater Mana Potion': 75, 'Supreme Mana Potion': 200, 'Ultimate Mana Potion': 500 };
                const amount = manaAmounts[foundPotion];
                const oldMana = game.player.mana;
                game.player.mana = Math.min(game.player.maxMana, game.player.mana + amount);
                const actualRestore = game.player.mana - oldMana;
                speak(`You drink ${foundPotion}! You restored ${actualRestore} mana. Current mana: ${game.player.mana} of ${game.player.maxMana}.`);
            }
        }

        // ============================================================
        // CHARACTER STATUS
        // ============================================================
        
        function characterStatus() {
            const messages = [
                `${game.player.name}, level ${game.player.level} ${game.player.race} ${heroTitle()}.`,
                `Health: ${game.player.health} of ${game.player.maxHealth}.`,
                `Mana: ${game.player.mana} of ${game.player.maxMana}.`,
                `Gold: ${game.player.gold}.`,
                `Experience: ${game.player.experience} of ${game.player.experienceToNext}.`,
                `Attack: ${heroAttack()}. Defense: ${game.player.defense}.`,
                `Position: ${game.player.position.x}, ${game.player.position.y} on floor ${game.dungeon.currentLevel}.`
            ];
            
            if (game.player.equippedRings.length > 0) {
                const ringCounts = {};
                game.player.equippedRings.forEach(r => ringCounts[r] = (ringCounts[r] || 0) + 1);
                const ringList = Object.entries(ringCounts).map(([r, c]) => c > 1 ? `${r} times ${c}` : r);
                messages.push(`Rings: ${ringList.join(', ')}.`);
            }
            
            speakSequence(messages);
        }

        // ============================================================
        // HELP
        // ============================================================
        
        function showHelp() {
            speakSequence([
                'Commands: North, South, East, West to move.',
                'Look around to examine. Search to find hidden items.',
                'Open chest for treasure.',
                'Say inventory to see items. Say gear to hear what you have equipped and what it does.',
                'Say examine and an item name to hear what that item does.',
                'Tap while I am talking to cut me off and speak.',
                'Use health potion or mana potion.',
                'Meditate to restore mana. It scales with your level!',
                'Equip ring, remove ring for accessories.',
                'Read book to learn spells.',
                'Merchant to trade. Buy item name to purchase.',
                'In combat: Attack, Defend, Special, Cast spell, or Flee.',
                'Save to save game. Load character name to load.',
                'Say list saves to see characters.'
            ]);
        }

        // ============================================================
        // LEVELING - Simple V10.5 style
        // ============================================================
        
        // then: optional, runs once everything here has been said.
        function gainExperience(amount, then) {
            const hasExpBonus = game.player.specialItems.some(i => i === 'Crystal of Experience');
            const finalAmount = hasExpBonus ? amount * 2 : amount;
            
            game.player.experience += finalAmount;
            const expLine = `You gained ${finalAmount} experience!`;
            
            let levels = 0;
            while (game.player.experience >= game.player.experienceToNext) {
                game.player.experience -= game.player.experienceToNext;
                game.player.experienceToNext = Math.floor(game.player.experienceToNext * 1.5);
                levels++;
            }

            if (levels > 0) {
                levelUp(levels, expLine, then);
            } else {
                speak(expLine, then);
            }
        }

        // One announcement for however many levels were gained at once:
        // the experience line, the ta-daa, then the new numbers.
        function levelUp(levels, expLine, then) {
            levels = levels || 1;
            game.player.level += levels;
            game.player.maxHealth += 10 * levels;
            game.player.health = game.player.maxHealth;
            game.player.maxMana += 5 * levels;
            game.player.mana = game.player.maxMana;
            game.player.baseAttack += 3 * levels;
            
            const messages = [];
            if (expLine) messages.push(expLine);
            messages.push({ sound: 'levelUp' });
            messages.push(levels > 1
                ? `Level up! You gained ${levels} levels and are now level ${game.player.level}!`
                : `Level up! You are now level ${game.player.level}!`);
            messages.push(
                `Maximum health increased to ${game.player.maxHealth}!`,
                `Maximum mana increased to ${game.player.maxMana}!`,
                `Attack power increased to ${game.player.baseAttack}!`,
                'Health and mana fully restored!'
            );
            speakSequence(messages, then);
            
            saveGame(null, true);   // quietly, so "Game saved" does not cut off the level up
        }

        // ============================================================
        // END OF PART 3
        // Continue with Part 4...
        // ============================================================
