        // ============================================================
                // ============================================================
        // ECHO DUNGEON V16 - PART 5
        // Merchant, Equipment, Rings, Books, Special Items
        // ============================================================

        // ============================================================
        // MERCHANT SYSTEM
        // ============================================================
        
        function talkToMerchant() {
            if (game.currentRoom.type !== 'special' || game.currentRoom.content !== 'merchant') {
                speak('There is no merchant here.');
                return;
            }
            game.merchantOpen = true;
            speak('A mysterious merchant greets you. Say what do you have to hear the goods in short lists, buy and an item name to purchase, sell junk to sell your loot, what can I sell, or leave to exit.');
        }

        // What one item for sale does, in a sentence. Returns '' when
        // the item isn't offered to this hero (wrong class or too deep).
        function merchantWareLine(item) {
            const level = game.dungeon.currentLevel;
            if (item.minLevel && level < item.minLevel) return '';

            if (item.type === 'weapon' && item.class === game.player.class) {
                return `${item.name} for ${item.price} gold. Attack ${item.attack}.`;
            } else if (item.type === 'armor' && item.class === game.player.class) {
                return `${item.name} for ${item.price} gold. Defense ${item.defense}.`;
            } else if (item.type === 'shield' && (!item.class || item.class === game.player.class)) {
                return `${item.name} for ${item.price} gold. Defense ${item.defense}.`;
            } else if (item.type === 'helmet' && (!item.class || item.class === game.player.class)) {
                let desc = `${item.name} for ${item.price} gold.`;
                if (item.defense) desc += ` Defense ${item.defense}.`;
                if (item.mana) desc += ` Mana ${item.mana}.`;
                return desc;
            } else if (item.type === 'gloves' && (!item.class || item.class === game.player.class)) {
                let desc = `${item.name} for ${item.price} gold.`;
                if (item.attack) desc += ` Attack ${item.attack}.`;
                if (item.mana) desc += ` Mana ${item.mana}.`;
                return desc;
            } else if (item.type === 'boots' && (!item.class || item.class === game.player.class)) {
                let desc = `${item.name} for ${item.price} gold.`;
                if (item.defense) desc += ` Defense ${item.defense}.`;
                if (item.mana) desc += ` Mana ${item.mana}.`;
                if (item.health) desc += ` Health ${item.health}.`;
                return desc;
            } else if (item.type === 'bracelet') {
                return `${item.name} for ${item.price} gold. Attack ${item.attack}, Mana ${item.mana}.`;
            } else if (item.type === 'potion') {
                return `${item.name} for ${item.price} gold.`;
            } else if (item.type === 'special_potion' || item.type === 'special_item' || item.type === 'special_ring' || item.type === 'special_amulet') {
                return `${item.name} for ${item.price} gold. ${item.description || item.effect}.`;
            }
            return '';
        }

        // The merchant's goods, sorted into short lists so nobody has to
        // sit through the whole stock. Say a group's name to hear it.
        const MERCHANT_GROUPS = [
            { name: 'potions', words: /\b(potions?|elixirs?|drinks?)\b/,
              types: ['potion', 'special_potion'] },
            { name: 'weapons and armor', words: /\b(weapons?|armou?rs?|shields?|swords?)\b/,
              types: ['weapon', 'armor', 'shield'] },
            { name: 'gear', words: /\b(gear|helmets?|helms?|crowns?|gloves?|gauntlets?|boots?|bracelets?|clothes|clothing)\b/,
              types: ['helmet', 'gloves', 'boots', 'bracelet'] },
            { name: 'magic items', words: /\b(magic|magical|rings?|amulets?|special|charms?|trinkets?)\b/,
              types: ['special_item', 'special_ring', 'special_amulet'] }
        ];

        function merchantGroupFor(cmd) {
            if (!cmd) return null;
            return MERCHANT_GROUPS.find(group => group.words.test(cmd)) || null;
        }

        function merchantGroupLines(group) {
            return merchantItems
                .filter(item => group.types.includes(item.type))
                .map(merchantWareLine)
                .filter(line => line);
        }

        function listMerchantWares(cmd) {
            const group = merchantGroupFor(cmd);

            // One group asked for: just that group.
            if (group) {
                const lines = merchantGroupLines(group);
                if (lines.length === 0) {
                    speak(`The merchant has no ${group.name} for you right now.`);
                    return;
                }
                speakSequence([`${group.name.charAt(0).toUpperCase() + group.name.slice(1)}:`]
                    .concat(lines)
                    .concat(['Say buy and the item name, or name another group.']));
                return;
            }

            // "everything": the whole stock, as before.
            if (cmd && /\b(everything|all)\b/.test(cmd)) {
                const messages = ['The merchant offers:'];
                merchantItems.forEach(item => {
                    const line = merchantWareLine(item);
                    if (line) messages.push(line);
                });
                messages.push('Say buy followed by the item name to purchase.');
                speakSequence(messages);
                return;
            }

            // Otherwise: the groups, with how many items each holds.
            const offered = MERCHANT_GROUPS
                .map(g => ({ name: g.name, count: merchantGroupLines(g).length }))
                .filter(g => g.count > 0);
            if (offered.length === 0) {
                speak('The merchant has nothing for you right now.');
                return;
            }
            const parts = offered.map(g => `${g.name}, ${g.count} ${g.count === 1 ? 'item' : 'items'}`);
            speakSequence([
                `The merchant has ${parts.join('. ')}.`,
                'Say a group, like potions, to hear it, or say everything for the whole list.'
            ]);
        }

        function buyFromMerchant(command) {
            let itemToBuy = null;
            
            // Pick the LONGEST item name that was said. "Greater Health Potion"
            // contains the words "Health Potion", so taking the first match
            // always sold the small potion instead of the one asked for.
            for (let item of merchantItems) {
                if (command.includes(item.name.toLowerCase())) {
                    if (item.type === 'weapon' || item.type === 'armor' || item.type === 'helmet' || 
                        item.type === 'gloves' || item.type === 'boots' || item.type === 'shield' || item.type === 'bracelet') {
                        if (item.class !== game.player.class && item.class) {
                            continue;
                        }
                    }
                    if (!itemToBuy || item.name.length > itemToBuy.name.length) {
                        itemToBuy = item;
                    }
                }
            }

            if (itemToBuy && itemToBuy.minLevel && game.dungeon.currentLevel < itemToBuy.minLevel) {
                speak(`${itemToBuy.name} requires dungeon level ${itemToBuy.minLevel}. Come back later.`);
                return;
            }

            if (!itemToBuy) {
                // "buy a potion" names a group, not an item: read that group.
                if (merchantGroupFor(command)) {
                    listMerchantWares(command);
                    return;
                }
                speak('Item not found or not for your class. Say what do you have to see items.');
                return;
            }

            if (game.player.gold < itemToBuy.price) {
                speak(`${itemToBuy.name} costs ${itemToBuy.price} gold. You only have ${game.player.gold}.`);
                return;
            }

            game.player.gold -= itemToBuy.price;

            // RING OF REGENERATION - Special unlimited auto-equip
            if (itemToBuy.name === 'Ring of Regeneration') {
                game.player.equippedRings.push('Ring of Regeneration');
                speak(`You bought and equipped Ring of Regeneration! You now heal 50 health per turn in combat! You have ${game.player.equippedRings.filter(r => r === 'Ring of Regeneration').length} Rings of Regeneration equipped. Gold remaining: ${game.player.gold}.`);
                return;
            }

            // ELIXIR OF IMMORTALITY - Drink it for permanent effect
            if (itemToBuy.name === 'Elixir of Immortality') {
                game.player.activeEffects.push({ type: 'revive', permanent: true });
                speak(`You drink the Elixir of Immortality! You will automatically revive once with 50% health if you die! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // POTION OF GIANT STRENGTH - Drink for 3 battle buff
            if (itemToBuy.name === 'Potion of Giant Strength') {
                game.player.activeEffects.push({ type: 'strength', duration: 3 });
                speak(`You drink the Potion of Giant Strength! Your attack damage is doubled for the next 3 battles! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // ELIXIR OF CLARITY - Drink for 3 battle buff
            if (itemToBuy.name === 'Elixir of Clarity') {
                game.player.activeEffects.push({ type: 'clarity', duration: 3 });
                speak(`You drink the Elixir of Clarity! All spell costs are reduced by 50% for the next 3 battles! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // MERCHANT'S LUCKY COIN - Permanent special item
            if (itemToBuy.name === "Merchant's Lucky Coin") {
                game.player.specialItems.push("Merchant's Lucky Coin");
                speak(`You bought the Merchant's Lucky Coin! You now gain 50% more gold from all sources! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // CRYSTAL OF EXPERIENCE - Permanent special item
            if (itemToBuy.name === 'Crystal of Experience') {
                game.player.specialItems.push('Crystal of Experience');
                speak(`You bought the Crystal of Experience! You now gain double experience from all sources! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // AMULET OF THE ARCANE MASTER
            if (itemToBuy.type === 'special_amulet') {
                if (game.player.equippedAmulet) {
                    game.player.inventory.push(game.player.equippedAmulet);
                }
                game.player.equippedAmulet = itemToBuy.name;
                game.player.maxMana += itemToBuy.manaValue;
                game.player.mana += itemToBuy.manaValue;
                speak(`You bought and equipped ${itemToBuy.name}! Max mana increased by ${itemToBuy.manaValue}! Gold remaining: ${game.player.gold}.`);
                return;
            }

            // EQUIPMENT - Auto-equip
            if (itemToBuy.type === 'weapon') {
                if (game.player.weapon) game.player.inventory.push(game.player.weapon);
                game.player.weapon = itemToBuy.name;
                speak(`You bought and equipped ${itemToBuy.name}! Attack +${itemToBuy.attack}! Gold remaining: ${game.player.gold}.`);
                updateDefense();
            } else if (itemToBuy.type === 'armor') {
                if (game.player.armor) game.player.inventory.push(game.player.armor);
                game.player.armor = itemToBuy.name;
                speak(`You bought and equipped ${itemToBuy.name}! Defense +${itemToBuy.defense}! Gold remaining: ${game.player.gold}.`);
                updateDefense();
            } else if (itemToBuy.type === 'shield') {
                if (game.player.shield) game.player.inventory.push(game.player.shield);
                game.player.shield = itemToBuy.name;
                speak(`You bought and equipped ${itemToBuy.name}! Defense +${itemToBuy.defense}! Gold remaining: ${game.player.gold}.`);
                updateDefense();
            } else if (itemToBuy.type === 'helmet') {
                if (game.player.helmet) game.player.inventory.push(game.player.helmet);
                game.player.helmet = itemToBuy.name;
                let desc = `You bought and equipped ${itemToBuy.name}!`;
                if (itemToBuy.defense) desc += ` Defense +${itemToBuy.defense}!`;
                if (itemToBuy.mana) {
                    game.player.maxMana += itemToBuy.mana;
                    game.player.mana += itemToBuy.mana;
                    desc += ` Mana +${itemToBuy.mana}!`;
                }
                desc += ` Gold remaining: ${game.player.gold}.`;
                speak(desc);
                updateDefense();
            } else if (itemToBuy.type === 'gloves') {
                if (game.player.gloves) game.player.inventory.push(game.player.gloves);
                game.player.gloves = itemToBuy.name;
                let desc = `You bought and equipped ${itemToBuy.name}!`;
                if (itemToBuy.attack) desc += ` Attack +${itemToBuy.attack}!`;
                if (itemToBuy.mana) {
                    game.player.maxMana += itemToBuy.mana;
                    game.player.mana += itemToBuy.mana;
                    desc += ` Mana +${itemToBuy.mana}!`;
                }
                desc += ` Gold remaining: ${game.player.gold}.`;
                speak(desc);
            } else if (itemToBuy.type === 'boots') {
                if (game.player.boots) game.player.inventory.push(game.player.boots);
                game.player.boots = itemToBuy.name;
                let desc = `You bought and equipped ${itemToBuy.name}!`;
                if (itemToBuy.defense) desc += ` Defense +${itemToBuy.defense}!`;
                if (itemToBuy.mana) {
                    game.player.maxMana += itemToBuy.mana;
                    game.player.mana += itemToBuy.mana;
                    desc += ` Mana +${itemToBuy.mana}!`;
                }
                if (itemToBuy.health) {
                    game.player.maxHealth += itemToBuy.health;
                    game.player.health += itemToBuy.health;
                    desc += ` Health +${itemToBuy.health}!`;
                }
                desc += ` Gold remaining: ${game.player.gold}.`;
                speak(desc);
                updateDefense();
            } else if (itemToBuy.type === 'bracelet') {
                const hand = command.includes('left') ? 'left' : command.includes('right') ? 'right' : 
                            !game.player.leftBracelet ? 'left' : !game.player.rightBracelet ? 'right' : null;
                
                if (!hand) {
                    speak('Both bracelet slots full. Say buy left bracelet or buy right bracelet to specify.');
                    game.player.gold += itemToBuy.price;
                    return;
                }
                
                if (hand === 'left' && game.player.leftBracelet) {
                    game.player.inventory.push(game.player.leftBracelet);
                } else if (hand === 'right' && game.player.rightBracelet) {
                    game.player.inventory.push(game.player.rightBracelet);
                }
                
                if (hand === 'left') {
                    game.player.leftBracelet = itemToBuy.name;
                } else {
                    game.player.rightBracelet = itemToBuy.name;
                }
                
                if (itemToBuy.mana) {
                    game.player.maxMana += itemToBuy.mana;
                    game.player.mana += itemToBuy.mana;
                }
                speak(`You bought and equipped ${itemToBuy.name} on your ${hand} wrist! Attack +${itemToBuy.attack}, Mana +${itemToBuy.mana}! Gold remaining: ${game.player.gold}.`);
            } else {
                // Regular items to inventory
                game.player.inventory.push(itemToBuy.name);
                speak(`You bought ${itemToBuy.name} for ${itemToBuy.price} gold. Gold remaining: ${game.player.gold}.`);
            }
        }

        // ============================================================
        // RING SYSTEM - Up to 10 rings, max 2 of same (EXCEPT Regeneration)
        // ============================================================
        
        function equipRing(command) {
            const ringName = command.includes('vitality') || command.includes('health') ? 'Ring of Vitality' :
                             command.includes('minor mana') ? 'Ring of Minor Mana' :
                             command.includes('protection') ? 'Ring of Protection' :
                             command.includes('strength') ? 'Ring of Strength' :
                             command.includes('wisdom') ? 'Ring of Wisdom' :
                             command.includes('titan') ? 'Ring of the Titan' :
                             command.includes('arcane power') ? 'Ring of Arcane Power' :
                             command.includes('berserker') ? 'Ring of the Berserker' :
                             command.includes('regeneration') ? 'Ring of Regeneration' :
                             command.includes('ancient ring') ? 'Ancient Ring' :
                             command.includes('cosmic ring') ? 'Cosmic Ring' :
                             command.includes('devastation') ? 'Ring of Devastation' :
                             command.includes('ragnarok ring') ? 'Ragnarok Ring' :
                             command.includes('genesis ring') ? 'Genesis Ring' :
                             command.includes('apocalypse ring') ? 'Apocalypse Ring' : null;

            if (!ringName) {
                const availableRings = game.player.inventory.filter(item => 
                    rings.some(r => r.name === item) || item === 'Ring of Regeneration'
                );
                if (availableRings.length > 0) {
                    speak(`You have: ${availableRings.join(', ')}. Say which one to equip.`);
                } else {
                    speak('You have no rings. Find them in chests or buy from merchants.');
                }
                return;
            }

            const ringIndex = game.player.inventory.findIndex(item => item === ringName);
            if (ringIndex === -1) {
                speak(`You do not have ${ringName}.`);
                return;
            }

            if (game.player.equippedRings.length >= 10) {
                speak('You already have 10 rings equipped. Say remove ring first.');
                return;
            }

            // Ring of Regeneration is unlimited
            if (ringName !== 'Ring of Regeneration') {
                const equippedCount = game.player.equippedRings.filter(r => r === ringName).length;
                if (equippedCount >= 2) {
                    speak(`You already have 2 ${ringName} equipped. Maximum 2 of same ring.`);
                    return;
                }
            }

            const ringData = rings.find(r => r.name === ringName);
            if (!ringData && ringName !== 'Ring of Regeneration') {
                speak('Ring data error.');
                return;
            }

            game.player.inventory.splice(ringIndex, 1);
            game.player.equippedRings.push(ringName);
            
            if (ringName === 'Ring of Regeneration') {
                const regenCount = game.player.equippedRings.filter(r => r === 'Ring of Regeneration').length;
                speak(`You equip ${ringName}! You now heal ${regenCount * 50} per turn in combat! You have ${game.player.equippedRings.length} rings equipped.`);
            } else if (ringData.stat === 'maxHealth') {
                game.player.maxHealth += ringData.value;
                game.player.health += ringData.value;
                speak(`You equip ${ringName}! Max health increased by ${ringData.value}! You have ${game.player.equippedRings.length} rings equipped.`);
            } else if (ringData.stat === 'maxMana') {
                game.player.maxMana += ringData.value;
                game.player.mana += ringData.value;
                speak(`You equip ${ringName}! Max mana increased by ${ringData.value}! You have ${game.player.equippedRings.length} rings equipped.`);
            } else if (ringData.stat === 'attack') {
                speak(`You equip ${ringName}! Attack increased by ${ringData.value}! You have ${game.player.equippedRings.length} rings equipped.`);
            }
        }

        function removeRing(command) {
            if (game.player.equippedRings.length === 0) {
                speak('You have no rings equipped.');
                return;
            }

            const ringName = command.includes('vitality') ? 'Ring of Vitality' :
                             command.includes('minor mana') ? 'Ring of Minor Mana' :
                             command.includes('protection') ? 'Ring of Protection' :
                             command.includes('strength') ? 'Ring of Strength' :
                             command.includes('wisdom') ? 'Ring of Wisdom' :
                             command.includes('titan') ? 'Ring of the Titan' :
                             command.includes('arcane power') ? 'Ring of Arcane Power' :
                             command.includes('berserker') ? 'Ring of the Berserker' :
                             command.includes('regeneration') ? 'Ring of Regeneration' :
                             command.includes('ancient ring') ? 'Ancient Ring' :
                             command.includes('cosmic ring') ? 'Cosmic Ring' :
                             command.includes('devastation') ? 'Ring of Devastation' :
                             command.includes('ragnarok ring') ? 'Ragnarok Ring' :
                             command.includes('genesis ring') ? 'Genesis Ring' :
                             command.includes('apocalypse ring') ? 'Apocalypse Ring' : null;

            if (!ringName) {
                const ringCounts = {};
                game.player.equippedRings.forEach(ring => ringCounts[ring] = (ringCounts[ring] || 0) + 1);
                const ringList = Object.entries(ringCounts).map(([ring, count]) => 
                    count > 1 ? `${ring} times ${count}` : ring
                );
                speak(`Equipped rings: ${ringList.join(', ')}. Say which to remove.`);
                return;
            }

            const ringIndex = game.player.equippedRings.findIndex(r => r === ringName);
            if (ringIndex === -1) {
                speak(`You do not have ${ringName} equipped.`);
                return;
            }

            game.player.equippedRings.splice(ringIndex, 1);
            game.player.inventory.push(ringName);

            const ringData = rings.find(r => r.name === ringName);
            if (ringName === 'Ring of Regeneration') {
                speak(`You remove ${ringName}. You have ${game.player.equippedRings.length} rings equipped.`);
            } else if (ringData.stat === 'maxHealth') {
                game.player.maxHealth -= ringData.value;
                game.player.health = Math.min(game.player.health, game.player.maxHealth);
                speak(`You remove ${ringName}. Max health decreased by ${ringData.value}. You have ${game.player.equippedRings.length} rings equipped.`);
            } else if (ringData.stat === 'maxMana') {
                game.player.maxMana -= ringData.value;
                game.player.mana = Math.min(game.player.mana, game.player.maxMana);
                speak(`You remove ${ringName}. Max mana decreased by ${ringData.value}. You have ${game.player.equippedRings.length} rings equipped.`);
            } else {
                speak(`You remove ${ringName}. You have ${game.player.equippedRings.length} rings equipped.`);
            }
        }

        // ============================================================
        // EQUIPMENT SYSTEM
        // ============================================================
        
        function equipItem(command) {
            let foundItem = null;
            
            for (let item of game.player.inventory) {
                if (command.includes(item.toLowerCase())) {
                    foundItem = item;
                    break;
                }
            }
            
            if (!foundItem) {
                speak('Item not found in inventory.');
                return;
            }
            
            // Check equipment types
            // Chest gear or merchant gear, so a bought weapon can be worn again.
            const gear = gearInfo(foundItem);
            const slot = gear ? gear.slot : '';
            const weaponData = slot === 'weapon';
            const armorData = slot === 'armor';
            const shieldData = slot === 'shield';
            const helmetData = slot === 'helmet';
            const glovesData = slot === 'gloves';
            const bootsData = slot === 'boots';
            
            const itemIndex = game.player.inventory.indexOf(foundItem);
            
            if (weaponData) {
                if (game.player.weapon) game.player.inventory.push(game.player.weapon);
                game.player.weapon = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
            } else if (armorData) {
                if (game.player.armor) game.player.inventory.push(game.player.armor);
                game.player.armor = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
                updateDefense();
            } else if (shieldData) {
                if (game.player.shield) game.player.inventory.push(game.player.shield);
                game.player.shield = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
                updateDefense();
            } else if (helmetData) {
                if (game.player.helmet) game.player.inventory.push(game.player.helmet);
                game.player.helmet = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
                updateDefense();
            } else if (glovesData) {
                if (game.player.gloves) game.player.inventory.push(game.player.gloves);
                game.player.gloves = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
            } else if (bootsData) {
                if (game.player.boots) game.player.inventory.push(game.player.boots);
                game.player.boots = foundItem;
                game.player.inventory.splice(itemIndex, 1);
                speak(`You equipped ${foundItem}. ${itemEffectText(foundItem)}`);
                updateDefense();
            } else {
                speak('That item cannot be equipped.');
            }
        }

        function equipAmulet(command) {
            speak('Amulets can only be purchased from merchants.');
        }

        function equipBracelet(command) {
            speak('Bracelets can only be purchased from merchants.');
        }

        // ============================================================
        // READ BOOK - Learn abilities
        // ============================================================
        
        function readBook(command) {
            let bookName = null;
            
            for (let item of game.player.inventory) {
                if (item.includes('Book of') && command.includes(item.toLowerCase().replace('book of ', ''))) {
                    bookName = item;
                    break;
                }
            }
            
            if (!bookName) {
                const books = game.player.inventory.filter(i => typeof i === 'string' && i.indexOf('Book of ') === 0);
                if (books.length === 1) {
                    bookName = books[0];
                } else if (books.length === 0) {
                    speak('You do not have any books yet. Books turn up in chests, and bosses drop them.');
                    return;
                } else {
                    speak(`You have ${books.length} books: ${books.join(', ')}. Say read and the book's name.`);
                    return;
                }
            }
            
            const abilityName = bookName.replace('Book of ', '');
            const abilityData = abilities.find(a => a.name === abilityName);
            
            if (!abilityData) {
                speak('Book error.');
                return;
            }
            
            if (game.player.learnedAbilities.includes(abilityName)) {
                speak(`You already know ${abilityName}.`);
                return;
            }
            
            if (abilityData.minLevel && game.player.level < abilityData.minLevel) {
                speak(`You need to be level ${abilityData.minLevel} to learn ${abilityName}.`);
                return;
            }
            
            const bookIndex = game.player.inventory.indexOf(bookName);
            game.player.inventory.splice(bookIndex, 1);
            game.player.learnedAbilities.push(abilityName);
            
            speak(`You read ${bookName} and learned ${abilityName}! ${abilityData.description}. Costs ${abilityData.cost} mana.`);
        }

        // ============================================================
        // JUNK BAG SYSTEM
        // ============================================================
        
        function addToJunk(command) {
            const sellableItems = game.player.inventory.filter(item => {
                return equipment.weapons.some(w => w.name === item) ||
                       equipment.armor.some(a => a.name === item) ||
                       equipment.shields.some(s => s.name === item) ||
                       equipment.helmets.some(h => h.name === item) ||
                       equipment.gloves.some(g => g.name === item) ||
                       equipment.boots.some(b => b.name === item) ||
                       equipment.bracelets.some(b => b.name === item) ||
                       treasures.some(t => t.name === item);
            });

            if (sellableItems.length === 0) {
                speak('You have no equipment or treasures to junk.');
                return;
            }

            let itemToAdd = null;
            for (let item of sellableItems) {
                if (command.includes(item.toLowerCase())) {
                    itemToAdd = item;
                    break;
                }
            }

            if (!itemToAdd) {
                speak('Item not found. Say view junk to see what you can junk.');
                return;
            }

            const itemIndex = game.player.inventory.indexOf(itemToAdd);
            game.player.inventory.splice(itemIndex, 1);
            game.player.junkBag.push(itemToAdd);
            speak(`${itemToAdd} added to junk bag.`);
        }

        function viewJunk() {
            if (game.player.junkBag.length === 0) {
                speak('Your junk bag is empty.');
                return;
            }
            
            speak(`Junk bag contains: ${game.player.junkBag.join(', ')}.`);
        }

        function sellAllJunk() {
            if (game.player.junkBag.length === 0) {
                speak('Your junk bag is empty.');
                return;
            }
            
            let totalGold = 0;
            for (let item of game.player.junkBag) {
                const treasure = treasures.find(t => t.name === item);
                if (treasure) {
                    totalGold += treasure.value;
                } else {
                    const equipData = 
                        equipment.weapons.find(w => w.name === item) ||
                        equipment.armor.find(a => a.name === item) ||
                        equipment.shields.find(s => s.name === item) ||
                        equipment.helmets.find(h => h.name === item) ||
                        equipment.gloves.find(g => g.name === item) ||
                        equipment.boots.find(b => b.name === item) ||
                        equipment.bracelets.find(b => b.name === item);
                    if (equipData) {
                        totalGold += Math.floor(equipData.value * 0.5);
                    }
                }
            }
            
            game.player.gold += totalGold;
            game.player.junkBag = [];
            speak(`You sold all junk for ${totalGold} gold! Total gold: ${game.player.gold}.`);
        }

        // ============================================================
        // SELLING
        // "Sell junk" sells every gem and valuable, everything in the junk
        // bag, and spare gear that is no better than what you wear or is
        // for another class. "Sell" and an item name sells one thing,
        // such as an early ring or amulet. Only at a merchant.
        // ============================================================

        const GEAR_SLOTS = [
            { list: 'weapons', slot: 'weapon' },
            { list: 'armor', slot: 'armor' },
            { list: 'shields', slot: 'shield' },
            { list: 'helmets', slot: 'helmet' },
            { list: 'gloves', slot: 'gloves' },
            { list: 'boots', slot: 'boots' },
            { list: 'bracelets', slot: 'bracelet' }
        ];

        function gearInfo(name) {
            for (const g of GEAR_SLOTS) {
                const found = (equipment[g.list] || []).find(i => i.name === name);
                if (found) return { data: found, slot: g.slot };
            }
            const shop = merchantItems.find(i => i.name === name &&
                ['weapon', 'armor', 'shield', 'helmet', 'gloves', 'boots', 'bracelet'].includes(i.type));
            if (shop) return { data: shop, slot: shop.type };
            return null;
        }

        function gearScore(data) {
            if (!data) return 0;
            return (data.attack || 0) + (data.defense || 0) + (data.mana || 0) / 2 + (data.health || 0) / 5;
        }

        // Gold the merchant pays for one item, or 0 if it can't be sold.
        function sellValue(name) {
            const treasure = treasures.find(t => t.name === name);
            if (treasure) return treasure.value;
            const gear = gearInfo(name);
            if (gear) return Math.max(10, Math.floor((gear.data.value || gear.data.price || 40) * 0.5));
            const ring = rings.find(r => r.name === name);
            if (ring) return ring.minLevel >= 20 ? 900 : ring.minLevel >= 10 ? 300 : 60;
            if (typeof name === 'string' && name.indexOf('Book of ') === 0) return 100;
            const shop = merchantItems.find(i => i.name === name);
            if (shop && shop.price && shop.type !== 'potion' && shop.type !== 'special_potion') return Math.floor(shop.price * 0.5);
            return 0;
        }

        // Spare gear: for another class, or no better than what is worn in that slot.
        function isSpareGear(name) {
            const gear = gearInfo(name);
            if (!gear) return false;
            if (gear.data.class && gear.data.class !== game.player.class) return true;
            let worn;
            if (gear.slot === 'bracelet') {
                if (!game.player.leftBracelet || !game.player.rightBracelet) return false;
                const l = gearInfo(game.player.leftBracelet), r = gearInfo(game.player.rightBracelet);
                worn = Math.min(gearScore(l && l.data), gearScore(r && r.data));
            } else {
                const wornName = game.player[gear.slot];
                if (!wornName) return false;
                const w = gearInfo(wornName);
                worn = gearScore(w && w.data);
            }
            return gearScore(gear.data) <= worn;
        }

        function sellJunkAndLoot() {
            const sold = [];
            let total = 0;
            const keep = [];
            for (const item of game.player.inventory) {
                const value = sellValue(item);
                const isTreasure = treasures.some(t => t.name === item);
                if (value > 0 && (isTreasure || isSpareGear(item))) {
                    total += value;
                    sold.push(item);
                } else {
                    keep.push(item);
                }
            }
            for (const item of game.player.junkBag) {
                total += sellValue(item);
                sold.push(item);
            }
            if (sold.length === 0) {
                speak('You have no junk to sell. Gems, valuables, and spare gear you cannot use are sold as junk. Say sell and an item name to sell something else.');
                return;
            }
            game.player.inventory = keep;
            game.player.junkBag = [];
            game.player.gold += total;
            speak(`You sold ${sold.length} item${sold.length > 1 ? 's' : ''} for ${total} gold. Total gold: ${game.player.gold}.`);
        }

        function sellOneItem(command) {
            const said = ' ' + command.toLowerCase().replace(/[^a-z' ]+/g, ' ') + ' ';
            let best = null;
            for (const item of game.player.inventory) {
                const name = String(item).toLowerCase();
                const short = name.replace(/^(book of |ring of (the )?)/, '');
                if ((said.includes(' ' + name + ' ') || said.includes(' ' + short + ' ')) && (!best || item.length > best.length)) {
                    best = item;
                }
            }
            if (!best) {
                const worn = game.player.equippedRings.concat([game.player.equippedAmulet]).filter(Boolean)
                    .find(n => said.includes(' ' + n.toLowerCase() + ' ') || said.includes(' ' + n.toLowerCase().replace(/^ring of (the )?/, '') + ' '));
                if (worn) {
                    speak(`You are wearing ${worn}. Take it off first, then sell it.`);
                } else {
                    speak('You are not carrying that. Say what can I sell to hear your items and prices.');
                }
                return;
            }
            const value = sellValue(best);
            if (value <= 0) {
                speak(`The merchant will not buy ${best}.`);
                return;
            }
            game.player.inventory.splice(game.player.inventory.indexOf(best), 1);
            game.player.gold += value;
            speak(`You sold ${best} for ${value} gold. Total gold: ${game.player.gold}.`);
        }

        function listSellable() {
            const counts = {};
            for (const item of game.player.inventory) {
                if (sellValue(item) > 0) counts[item] = (counts[item] || 0) + 1;
            }
            const names = Object.keys(counts);
            if (names.length === 0 && game.player.junkBag.length === 0) {
                speak('You have nothing to sell.');
                return;
            }
            const messages = ['You can sell:'];
            for (const n of names) {
                messages.push(`${counts[n] > 1 ? counts[n] + ' ' : ''}${n}, ${sellValue(n)} gold${counts[n] > 1 ? ' each' : ''}.`);
            }
            if (game.player.junkBag.length) messages.push(`Plus ${game.player.junkBag.length} ${game.player.junkBag.length === 1 ? "thing" : "things"} in your junk bag.`);
            messages.push('Say sell junk to sell all gems, valuables and spare gear, or sell and an item name.');
            speakSequence(messages);
        }

        // Returns true if the command was about selling.
        function isSellCommand(cmd) {
            return /\b(sell|cell|sale|sel|sells|selling)\b/.test(cmd);
        }

        // Only called while the merchant is open.
        function handleSellCommand(cmd) {
            if (!isSellCommand(cmd)) return false;
            if (/\b(what|list|show)\b/.test(cmd)) {
                listSellable();
            } else if (/\b(junk|loot|all|everything|treasure|treasures|gems|valuables)\b/.test(cmd)) {
                sellJunkAndLoot();
            } else {
                sellOneItem(cmd.replace(/\b(sell|cell|sale|sel|sells|selling|the|my|a|an)\b/g, ' '));
            }
            return true;
        }

        // ============================================================
        // WHAT AN ITEM DOES
        // Said when an item is equipped, and when the player asks about
        // it ("examine Iron Helm", "what does my sword do", "gear").
        // ============================================================

        const EQUIPMENT_LISTS = ['weapons', 'armor', 'shields', 'helmets', 'gloves', 'boots', 'bracelets'];
        const POTION_AMOUNTS = {
            'Health Potion': 'restores 50 health', 'Greater Health Potion': 'restores 100 health',
            'Supreme Health Potion': 'restores 300 health', 'Ultimate Health Potion': 'restores 800 health',
            'Mana Potion': 'restores 30 mana', 'Greater Mana Potion': 'restores 75 mana',
            'Supreme Mana Potion': 'restores 200 mana', 'Ultimate Mana Potion': 'restores 500 mana'
        };

        function joinWithAnd(parts) {
            if (parts.length <= 1) return parts.join('');
            return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
        }

        function itemEffectText(name) {
            if (!name) return '';
            if (name === 'Ring of Regeneration') return 'It heals you 50 health on every enemy turn in a fight.';
            if (name === "Merchant's Lucky Coin") return 'It gives you 50 percent more gold from everything.';
            if (name === 'Crystal of Experience') return 'It doubles the experience you gain.';
            if (POTION_AMOUNTS[name]) return `Drinking it ${POTION_AMOUNTS[name]}.`;

            const ring = rings.find(r => r.name === name);
            if (ring) {
                if (ring.stat === 'maxHealth') return `It adds ${ring.value} to your max health.`;
                if (ring.stat === 'maxMana') return `It adds ${ring.value} to your max mana.`;
                if (ring.stat === 'attack') return `It adds ${ring.value} to your attack.`;
            }

            if (name.indexOf('Book of ') === 0) {
                const ability = abilities.find(a => a.name === name.replace('Book of ', ''));
                if (ability) return `Reading it teaches ${ability.name}. ${ability.description}. Costs ${ability.cost} mana.`;
            }

            const treasure = treasures.find(t => t.name === name);
            if (treasure) return `A treasure worth ${treasure.value} gold to a merchant.`;

            let data = null;
            for (const list of EQUIPMENT_LISTS) {
                data = (equipment[list] || []).find(i => i.name === name);
                if (data) break;
            }
            if (!data) data = merchantItems.find(i => i.name === name) || null;
            if (!data) return '';

            if (data.type === 'special_amulet') {
                return `It adds ${data.manaValue} to your max mana and makes your spells hit harder.`;
            }
            if (data.type === 'special_potion' && data.description) return `${data.description}.`;

            const parts = [];
            if (data.attack) parts.push(`plus ${data.attack} attack`);
            if (data.defense) parts.push(`plus ${data.defense} defense`);
            if (data.mana) parts.push(`plus ${data.mana} mana`);
            if (data.health) parts.push(`plus ${data.health} health`);
            return parts.length ? `It gives ${joinWithAnd(parts)}.` : '';
        }

        // Everything the hero has on, as [where, name] pairs.
        function equippedItemList() {
            const p = game.player;
            const list = [];
            if (p.weapon) list.push(['weapon', p.weapon]);
            if (p.armor) list.push(['armor', p.armor]);
            if (p.shield) list.push(['shield', p.shield]);
            if (p.helmet) list.push(['head', p.helmet]);
            if (p.gloves) list.push(['hands', p.gloves]);
            if (p.boots) list.push(['feet', p.boots]);
            if (p.leftBracelet) list.push(['left wrist', p.leftBracelet]);
            if (p.rightBracelet) list.push(['right wrist', p.rightBracelet]);
            if (p.equippedAmulet) list.push(['neck', p.equippedAmulet]);
            (p.equippedRings || []).forEach(r => list.push(['ring', r]));
            (p.specialItems || []).forEach(i => list.push(['charm', i]));
            return list;
        }

        function itemLine(name, count) {
            const times = count > 1 ? `, ${count} of them` : '';
            const effect = itemEffectText(name);
            return effect ? `${name}${times}. ${effect}` : `${name}${times}.`;
        }

        function describeEquipment() {
            const list = equippedItemList();
            if (list.length === 0) {
                speak('You have nothing equipped.');
                return;
            }
            const counts = {};
            const order = [];
            list.forEach(([, name]) => {
                if (!counts[name]) order.push(name);
                counts[name] = (counts[name] || 0) + 1;
            });
            speakSequence(['You have equipped:']
                .concat(order.map(name => itemLine(name, counts[name])))
                .concat(['Say examine and an item name to hear one again.']));
        }

        // Words a player might use for a slot instead of the item's name.
        const SLOT_WORDS = [
            ['weapon', /\b(weapon|sword|staff|daggers?|blades?|hammer|warhammer|axe)\b/],
            ['armor', /\b(armou?r|robes?|chainmail|leather|suit)\b/],
            ['shield', /\bshield\b/],
            ['head', /\b(helmet|helm|hood|mask|crown|hat)\b/],
            ['hands', /\b(gloves?|gauntlets?)\b/],
            ['feet', /\b(boots?|greaves|shoes)\b/],
            ['neck', /\b(amulet|necklace)\b/]
        ];

        // Returns true when it found an item to talk about.
        function examineItem(cmd) {
            const equipped = equippedItemList();
            const owned = equipped.map(e => e[1]).concat(game.player.inventory || []);

            // The longest item name that was said wins.
            let named = null;
            owned.forEach(name => {
                if (typeof name === 'string' && cmd.includes(name.toLowerCase()) &&
                    (!named || name.length > named.length)) {
                    named = name;
                }
            });
            if (named) {
                const effect = itemEffectText(named);
                speak(effect ? `${named}. ${effect}` : `${named}. It has no special effect.`);
                return true;
            }

            // "my rings" or "my bracelets": all of them.
            if (/\brings?\b/.test(cmd) && (game.player.equippedRings || []).length) {
                const counts = {};
                game.player.equippedRings.forEach(r => counts[r] = (counts[r] || 0) + 1);
                speakSequence(Object.keys(counts).map(r => itemLine(r, counts[r])));
                return true;
            }
            if (/\bbracelets?\b/.test(cmd)) {
                const worn = equipped.filter(e => e[0].indexOf('wrist') !== -1);
                if (worn.length) {
                    speakSequence(worn.map(e => `On your ${e[0]}, ${itemLine(e[1], 1)}`));
                    return true;
                }
            }

            // "examine my helmet": whatever is in that slot.
            for (const [slot, words] of SLOT_WORDS) {
                if (!words.test(cmd)) continue;
                const item = equipped.find(e => e[0] === slot);
                if (item) {
                    speak(itemLine(item[1], 1));
                    return true;
                }
            }
            return false;
        }

        // ============================================================
        // END OF PART 5
        // Continue with Part 6...
