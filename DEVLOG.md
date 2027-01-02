# Devlog

Newest entries first. Every agent run adds one entry.

## 2027-01-02 – Day 21: armor sets from the workbench (#29 part 3)

- #29 is split over several days and parts 1 and 2 are merged, so today the last part: armor sets. Before, the workbench could only lift gear one material up, and it did not matter which armor pieces you combined.
- Two sets: "Knochen" (bone) and "Ork" (orc). Any helmet, chest armor, greaves or boots becomes a set piece at the workbench; the material stays. Bone costs 5 bones, 2 slime gel and 40 gold per piece. Orc costs 2 orc teeth, 1 orc horn, 3 rotten flesh and 120 gold, so it needs boss kills.
- Every set piece gives one extra armor. All four pieces of one set give the set bonus: bone +4 armor and 5% life steal, orc +20% damage and +2 armor. Mixing sets gives no bonus, so the player has to decide which set to chase.
- Set pieces repaint the knight in the set colors (ivory bone, dark green orc), in the dungeon, in the equipment window and on the items. A complete set lets motes in its color rise around the knight and tints the light in the equipment window, which now shows the set name and "4/4 Bonus an".
- The workbench has tabs on top ("Stufe", "Knochen", "Ork"): up and down or a click pick the recipe, left and right pick the item. The set recipe shows how many pieces are worn, what all four give and the armor gain. The tooltip of a set piece shows the set count and the bonus.
- Pure rules: `ARMOR_SETS` and `SET_PIECE_ARMOR` in `src/logic/items.ts`, `SET_RECIPES`, `setRecipe` and `benchOptions` in `src/logic/crafting.ts`, `setCount`, `activeSet`, `setBonus`, `withSetBonus` and `wornRamps` in `src/logic/equipment.ts`. New unit tests in `tests/armor-sets.test.ts`.
- Checked in headless Chrome: camp, walking, the workbench with both set tabs, crafting bone boots, the full bone set on the knight, the backpack with the set tooltip and orc boots; no page errors.
- #29 is now complete (the dragon armor from a hard boss can come with the biome bosses of #16 part 2).

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 71.2 kB → 72.3 kB gzip.

## 2027-01-01 – Day 20: the workbench in the camp (#29 part 2)

- #29 is split over several days and part 1 (materials) is merged, so today part 2. Before, the monster materials had no use at all; they only took backpack space.
- New workbench in the camp next to the smith: handmade pixel art of a wooden table with a vise, a hammer, a saw and an ember pot whose coals breathe and throw sparks, with a warm light. "F  Werkbank" opens it; it also shows on the map.
- The workbench window shows one weapon or armor piece at a time: the one in the hand first, then worn armor, then the backpack, then the storage (arrows, wheel or a click on the panel switch). It shows the step (for example "Eisen > Silber"), the gain ("Schaden 8 > 10"), every material with what you have and what you need (green or red) and the gold. Materials count from the backpack and the storage together.
- Recipes: silver needs 4 slime gel, 4 bones and 60 gold; gold needs 6 rotten flesh, 6 pumpkin seeds, 2 orc teeth and 150 gold; diamond needs 8 bones, 5 orc teeth, 2 orc horns and 350 gold. Gold and diamond need boss materials, so strong gear still has to be earned by beating bosses.
- Crafting keeps rarity, bonuses and set gems, uses the smallest stacks first, plays the upgrade sound, shakes the screen a little and lets sparks fly around the item in the color of the new material.
- Pure rules in `src/logic/crafting.ts` (`UPGRADE_RECIPES`, `upgradeRecipe`, `materialCounts`, `missingFor`, `canCraft`, `takePlan`, `benchItems`, `tierStat`); the pixel art in `workbenchPixels` in `src/render/camp.ts`. New unit tests in `tests/workbench.test.ts`.
- Checked in headless Chrome: camp with the workbench, the window with enough and with missing materials, crafting a silver dagger, switching to the worn helmet, the backpack, walking; no page errors.
- Still open in #29: part 3 (armor sets like bone armor and orc armor with a set bonus).

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 66.9 kB → 69.5 kB gzip.

## 2026-12-31 – Day 19: monsters drop materials (#29 part 1)

- Every core issue and #13 are done, so today the next entry of the later list: #29 crafting. It is split over several days; part 1 is the materials. Before, killed enemies only dropped gold, potions, arrows, gems and daggers, nothing that belongs to the monster itself.
- Six new monster materials with handmade 8×8 pixel art: "Schleimklumpen" from slimes, "Knochen" from skeletons, "Fauliges Fleisch" from zombies, "Kürbiskerne" from pumpkin heads, and the rare "Orkzahn" and "Orkhorn" from the orc chief.
- Normal enemies drop their material in 45% of kills (one or two, pumpkin seeds up to three); the boss always drops one or two teeth and in 60% of kills a horn. The materials land in the same loot pile as the rest of the drop.
- Materials are small items (a quarter cell) and stack up to 20, so carrying them costs backpack space and the player has to decide what to keep. They glow softly in their own color in the backpack and on the floor; the boss materials glitter like rare loot. The tooltip says what they are for. Sorting by kind puts them last. Dying costs them like everything else in the backpack.
- Pure rules in the new `src/logic/crafting.ts` (`MATERIAL_DROPS`, `rollMaterials`, `expectedMaterials`); the metrics report now lists the materials per kill. New unit tests in `tests/crafting.test.ts`.
- Checked in headless Chrome: title, camp, walking, the backpack with all six materials, the tooltip; no page errors.
- Still open in #29: part 2 (workbench in the camp with tier upgrades from materials and gold) and part 3 (armor sets).

Metrics: no warnings before and after. Weapon balance unchanged. New line: materials per kill 0.68 (slime, skeleton, zombie), 0.9 (pumpkin), 2.1 (orc). JavaScript bundle 66.1 kB → 66.9 kB gzip.

## 2026-12-30 – Day 18: greaves and boots, four armor slots (#13 part 2)

- #13 is split over several days and part 1 (helmet and chest slots) is merged, so today the rest of it: legs and boots. Before, the equipment window had only two slots and the knight's legs and feet never changed.
- Two new armor items with handmade pixel art in all four materials: "Beinschienen" (greaves with a hip plate, shining shins and golden knee rivets, 2 armor, two cells tall) and "Stiefel" (a pair of metal boots with a golden strap, 1 armor, one cell). Silver, gold and diamond repaint their metal like every other armor piece.
- The equipment window now has four slots from head to feet: "Kopf", "Brust", "Beine", "Füße". An empty slot shows a faint outline of its item. Wearing, swapping, dragging onto the knight and taking off work like for the helmet.
- The knight shows all four parts: the sprite is cut into four bands (head, body, legs, feet), measured from the feet of every animation frame, so the colors stay in place while he bobs when running. Gold and diamond greaves and boots glitter on him and light up the window like the other pieces.
- Greaves and boots drop from chests and treasure chests (not from bosses, they keep the big chest armor). Their armor is small on purpose, so the player does not get strong too fast.
- Pure rules in `src/logic/equipment.ts` (`knightBands`, `wearsAnything`, `bestShine` now there) and `src/render/recolor.ts` (`recolorBands`, `bandIndex`, `lowestRow`); new `drawKnightMetal` in `src/render/sprites.ts`. New unit tests in `tests/legs-boots.test.ts`, equipment and armor tests updated for four slots.
- Checked in headless Chrome: camp, walking, backpack with iron helmet, gold greaves and diamond boots worn, no page errors.
- #13 is now complete.

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 65.5 kB → 66.1 kB gzip.

## 2026-12-29 – Day 17: armor window with slots like Minecraft (#13 part 1)

- Every core issue is merged, so today the first entry of the later list: #13. Before, every helmet and chest armor anywhere in the backpack protected you and the best one showed on the knight; there was no place to really put armor on.
- New equipment window between the backpack and the list: the knight stands large (three times his size) on a small pedestal with a glowing rim and a soft light behind him, the slots "Kopf" and "Brust" sit next to him. An empty slot shows a faint outline of what belongs there. Gold and diamond armor makes the light gold or icy and lets the big knight glitter.
- One item per slot. Armor only protects while it is worn there, not while it lies in the backpack. What is worn shows on the knight right away, in the window and in the dungeon.
- Putting armor on: drag it onto its slot or anywhere on the knight, or right click it in the backpack or the list. The old piece goes back to the spot of the new one, otherwise into any free spot. While dragging, the matching slot pulses green, and a filled slot flashes white. Taking it off: drag it out, right click the slot, or Shift click it.
- The shield is not worn: it now gives its armor only while it is the item in the hand (and still blocks with the mouse button held). The tooltip says "in der Hand" for the shield and "Schützt nur angezogen: Rechtsklick" or "Angezogen" for armor.
- Dying also costs the worn armor; the portal home keeps it on. A new game starts with the iron helmet on. Old saves put the best helmet and chest armor from the backpack on, so nobody loses protection by updating.
- Pure rules in the new `src/logic/equipment.ts` (`slotFor`, `fits`, `equip`, `unequip`, `equipmentDefense`, `playerDefense`, `wornLook`, `restoreEquipment`, `bestToWear`); `armorValue` and `wornArmor` (backpack based) are gone. New unit tests in `tests/equipment.test.ts`, armor tests in `tests/armor.test.ts`, `tests/weapons.test.ts` and `tests/rarity.test.ts` now use worn armor.
- Checked in headless Chrome: walking in the camp, the backpack with the window, wearing gold chest armor by right click, dragging the helmet out, dragging a diamond helmet onto the knight, saving and loading, dying; no page errors.
- Still open in #13 (part 2): legs and boots as new items with pixel art in all four materials, and their two slots.

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 63.7 kB → 65.5 kB gzip.

## 2026-12-28 – Day 16: the way to floor 100 (#33 part 1)

- Every other core issue is merged (#26 and #16 core parts, #28, #15, #10, #31, #23), so today the last core entry: #33 part 1. Before, nothing told the player what the dungeon is about; the scout only mentioned floor 100 in one line.
- Depth gauge: a glowing line from floor 1 to floor 100. A gold crown with a soft glow marks the legendary record (floor 55, no hero went deeper), a pixel skull with a ruby glow marks the bottom (it turns gold once you reach it). The way you already went fills violet to cyan up to a small cyan arrow at your deepest floor, and a pulsing white-gold diamond shows the floor you stand on.
- Title screen: the gauge sits above the logo with `Du: Etage X`, `Rekord: 55` over the crown and `Ziel: 100`.
- HUD: the gauge sits under the health bar in the camp and on every floor.
- Records: arriving deeper than ever before says `Etage X: neue Bestmarke!` with a cyan glow burst; going past floor 55 for the first time says `tiefer als jeder Held vor dir!` with a big gold and ruby burst, and floor 100 says you reached the bottom. The first floor of a new game is not a record.
- The deepest floor is kept in its own storage key, so a new game does not erase it; an old save counts its floor and its deepest boss.
- Pure rules in the new `src/logic/quest.ts` (`deepestAfter`, `depthFraction`, `gaugeX`, `recordNews`, `recordMessage`, `questLine`); the drawing in `src/game/depth-gauge.ts`. New unit tests in `tests/quest.test.ts`.
- Checked in headless Chrome: title with deepest floor 7 and 55, camp, gate to floor 1, walking and the backpack, no page errors.
- Still open in #33 (later list): hub NPCs with dialogues, quest board, milestone bosses and the story.

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 62.4 kB → 63.7 kB gzip.

## 2026-12-27 – Day 15h: play on the phone

- Owner request: the game should be playable on a phone, with an attack button, a dash button and a button that works like a stick. Before, the page opened on a phone but there was no way to play, everything needed a keyboard and a mouse.
- Move stick: a finger anywhere in the lower left starts it, the stick jumps to the finger and the knob follows it. A small push walks slowly, a full push runs. When no finger is on it, it rests in the corner as a glowing cyan ring.
- Attack button (bottom right, orange ring): shows the item in the hand and a dark wedge while it reloads. Holding it attacks like holding the mouse button (a shield blocks, a potion is drunk once per tap). Aiming is automatic: the closest enemy in sight within 150 pixels, otherwise the way you walk.
- Dash button (two chevrons): rolls in the walking direction, dark with a small bar while it recharges.
- Also needed to really play: an "F" button for chests, loot, campfires and the gate (it glows gold when something is in reach), a backpack button and a settings button under the minimap, a tap on the minimap opens the map, a tap on a hotbar slot selects it, and an "X" in the corner of the map, the smith and the gate goes back. In menus and the backpack a finger works like the mouse (tap to choose, drag items); a second finger while dragging rotates the item.
- On a phone the game fills the screen, the first touch asks for full screen and landscape, held upright the page asks you to turn the phone. Zooming and scrolling are turned off on the canvas. A real mouse switches back to the computer controls.
- The layout and the math live in the new `src/logic/touch.ts` (`controlAt`, `stickVector`, `autoAimTarget`, button positions); `src/game/input.ts` turns fingers into stick, buttons and mouse. New unit tests in `tests/touch.test.ts`.
- Checked in headless Chrome as a Pixel 5 in landscape with real touch events: start from the title, walk with the stick, attack while walking, dash, open and close the backpack, open and close the map, no page errors; held upright the turn hint shows.

Metrics: no warnings before and after. JavaScript bundle 60.3 kB → 62.4 kB gzip.

## 2026-12-27 – Day 15g: status effects you can see on every enemy (#23)

- Every core issue before #23 is done (#26 and #16 core parts, #28, #15, #10, #31), so today: #23. Before, a status only showed as a few lone sparks and a pale blue tint while slowed; you could not tell if a poisoned enemy had one stack or five, and a lightning hit left no mark at all.
- Glowing outline: an enemy with an effect gets a one pixel outline in the effect color. Fire flickers orange, lightning blinks yellow, poison pulses green, frost glows calm blue. With several effects the outline takes turns every half second, so every color shows.
- Burning: an orange flicker on the body, rising flames with bigger embers and orange light.
- Poisoned: a green tint, green drops falling from the body and small bubbles rising. Everything grows with the stacks: more drops, bigger drops from four stacks, a stronger tint and a wider green glow.
- Chilled: three small ice crystals stuck to the body that twinkle, frost flakes sinking and a cold blue light.
- Shocked: a lightning hit now leaves the enemy crackling for 0.8 seconds with arcs jumping across the body, sparks and a flickering blue-white light.
- Icons: a row of 5×5 pixel icons over the health bar (flame, drop, snowflake, bolt) with a dark shadow so they read on every floor. Under the drop one dot per poison stack (up to five). The icons move up while the enemy shows its red warning sign.
- The pure rules for the looks live in the new `src/render/status.ts` (`statusLooks`, `poisonStrength`, `outlineLook`, `outlineAlpha`, `particleRate`, `statusLight`, icons). New unit tests in `tests/status.test.ts`. Game rules (damage, durations) are unchanged.
- Checked in headless Chrome on floor 3 with burning, poisoned, chilled and shocked enemies next to each other, also an orc boss with two effects, no page errors.

Metrics: no warnings before and after. Weapon balance unchanged. JavaScript bundle 59 kB → 60.3 kB gzip.

## 2026-12-27 – Day 15f: the mouse works in every menu

- Owner request: besides the arrow keys, everything should be selectable with the mouse, in the whole game.
- Title menu: pointing at an entry selects it, a click starts it.
- Settings: pointing selects a row, a click on a volume bar sets the volume right there, a click left or right of the bar steps it, the wheel turns it up or down, a click flips a switch, switches the display or goes back.
- Smith: pointing selects the weapon panel or a card, a click on the left or right half of the weapon panel (or the wheel) switches the weapon, a click on the small arrows of "Einsetzen" (or the wheel) switches the gem, a click on a card does it.
- Gate: pointing selects a floor, the wheel scrolls, a click goes down.
- Death screen: a real button "Zu Hause aufwachen" that lights up under the mouse. Only a click on the button counts, so an attack click in the moment of death does not skip the screen. The map closes with a right click too.
- The mouse only changes the selection when it moves, so the keyboard keeps working as before. Footer texts mention the mouse.
- Pure helpers in `src/logic/menu.ts` (`rowAt`, `inBox`, `titleRows`, `barValue`); the input knows whether the mouse moved this frame. New unit tests in `tests/menu.test.ts`.
- Checked in headless Chrome with the mouse only: title, settings, smith, gate and death screen, no page errors.

Metrics: no warnings before and after. JavaScript bundle 58 kB → 59 kB gzip.

## 2026-12-27 – Day 15e: full screen or window

- Owner request: a full screen and a window mode.
- New row "Anzeige" in the settings window: Enter or left and right switch between Vollbild and Fenster. The game already scales itself to the window, so in full screen it fills the screen with sharp pixels. The browser decides about full screen (it needs a key press, and Esc always leaves it), so this choice is not saved; if the browser refuses, the game says "Vollbild nicht möglich".
- `src/logic/settings.ts` has the new row and its text; the settings test checks both.
- Checked in headless Chrome: the row switches to full screen, no page errors.

Metrics: no warnings before and after. JavaScript bundle 57.8 kB → 58 kB gzip.

## 2026-12-27 – Day 15d: fire and frost staff reworked

- Owner feedback: the lightning staff is very cool, the fire and frost staffs need better attacks.
- Fire staff: the slow fireball now has a flickering flame tail and explodes where it hits, on an enemy or a wall. The blast is a white hot core in a growing ring of fire with embers and smoke, lights up the room and shakes the screen. Everyone within 28 pixels takes 60% of the damage, gets pushed away hard and starts burning.
- Frost staff: shoots fast ice shards (a pointed crystal with a pale streak) that fly through two more enemies with less damage each. Every hit sends out a small frost nova that chills everyone close. An enemy that is already chilled freezes solid for one second (bosses 0.35 seconds): it stands as a pale statue in a glassy ice block, cannot move or attack, a wind-up is cancelled, and the ice breaks with splinters. After a freeze an enemy cannot freeze again for 2.5 seconds, so nothing stays frozen forever. Shards break on walls into glittering splinters.
- The lightning staff stays as it is. New item texts for both staffs.
- The rules live in `src/logic/weapons.ts` (`FIREBALL`, `splashProfile`, `splashTargets`, `FROST_STAFF`, `freezeTime`, pierce and speed of the frost staff). New unit tests in `tests/staffs.test.ts`.
- Checked in headless Chrome on floor 3: explosions hit and burn the enemies next to the target, shards pierce, freeze and shatter, no page errors.

Metrics: no warnings before and after. Weapon balance unchanged (single target damage is the same). JavaScript bundle 56.2 kB → 57.8 kB gzip.

## 2026-12-27 – Day 15c: the smith works with the storage and buys weapons

- Owner request: upgrades at the smith should not need everything in the backpack, and the smith should buy weapons for gold.
- Weapon choice: the smith now works on any weapon you own, from the backpack or from the storage chest. The left panel shows it with "In der Hand", "Im Rucksack" or "Aus dem Lager" and a counter, left and right switch between them (the weapon in your hand comes first).
- Setting gems: instead of laying gems next to the weapon in the backpack, you pick one gem with left and right on the "Einsetzen" card, from the backpack or the storage ("(Lager)" in blue). One gem per Enter; gems whose element is already in the weapon are not offered.
- Selling: new card "Verkaufen" with the price in green. The smith pays by material (Eisen 6, Silber 15, Gold 35, Diamant 70 gold) times rarity (×1, ×1.5, ×2.5, ×4, ×8) plus half of what set gems cost. Armor sells too. Epic and better items or items with set gems need a second Enter, so nothing precious is sold by accident. Coins jump out when you sell.
- The rules live in the new `src/logic/smith.ts` (`smithWeapons`, `gemChoices`, `sellPrice`, `needsConfirm`). New unit tests in `tests/smith.test.ts`.
- Checked in headless Chrome: a gold sword from the storage got a gem from the storage and was sold with the second Enter, no page errors.

Metrics: no warnings before and after. JavaScript bundle 55.2 kB → 56.2 kB gzip.

## 2026-12-27 – Day 15b: a settings window

- Owner request: settings where you can change things like the sound. Until now the only control was the N key, which stepped through full, half and no sound.
- New window "Einstellungen", from the title menu (new last entry) or with Esc while exploring. Arrow keys or W/S pick a row, left and right (or A/D) change it, Enter flips a switch, Esc goes back.
- Rows: Lautstärke (all sound), Musik and Effekte, each in steps of 10% as a glowing bar of ten segments; Bildschirmwackeln and Schadenszahlen as switches with a small lamp. Every change beeps once at the new volume and is saved in the browser, so it is still set next time. The volume of the old N key is taken over as the main volume, and N still works.
- Sound: effects and ambience (fire, wind, lava) now run through their own volume, the music through another one, so both can be turned down separately.
- The rules live in the new `src/logic/settings.ts` (rows, labels, steps, loading broken saves safely). New unit tests in `tests/settings.test.ts`; the title menu test now expects the new entry.
- Checked in headless Chrome: title menu with and without a save, the window from the title and from the game, values saved, no page errors.

Metrics: no warnings before and after. JavaScript bundle 53.9 kB → 55.2 kB gzip.

## 2026-12-26 – Day 15: unique effects and glitter trails (finishes #31)

- No `wichtig` issue and no metric warnings, so the next core issue stays #31. Two pieces were missing: unique effects for legendary items and glitter trails behind mythic loot.
- Unique effects: every legendary and mythic weapon now carries one named power with an element built in, on top of its bonuses. Glutherz sets enemies on fire, Eisseele freezes them, Natternbiss poisons them and Sturmruf calls a chain lightning on 30% of direct hits (swings and arrows), whatever the weapon is. Mythic uniques are stronger: the element works like a cut gem instead of a rough one, and Sturmruf strikes on 45% of hits. A staff never gets the element it already has, and the unique element does not change what a staff shoots. The unique alone is no gem combo, so combos still need two gems.
- Look: a weapon with a unique effect glows in the hand, motes in the color of its element (mythic in the rainbow) rise from the hand, and a swing leaves a glitter trail along the blade. Loot dropped by enemies now pops out in a small arc and spins once before it lands (never into a wall); legendary and mythic loot leaves a glitter trail in its color on the way. The tooltip shows the unique effect in its element color, and it is saved with the game.
- The rules live in `src/logic/rarity.ts` (`UNIQUES`, `rollUnique`, `uniquePower`, `stormChance`), `src/logic/loot.ts` rolls them and `src/logic/weapons.ts` builds the element into the hand profile. The pure look helpers (`dropFlight`, `trailRate`, `uniqueGlow`) are in `src/render/glitter.ts`. New unit tests in `tests/unique.test.ts`. The metrics report lists the unique effects and the Sturmruf chance.
- With this, everything #31 asked for is in the game.
- Checked in headless Chrome: flying drops with trails, the glowing mythic sword and its swing trail, the tooltip, no page errors.

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged (uniques only come from loot). New line: unique effects Glutherz, Eisseele, Sturmruf, Natternbiss; Sturmruf 30% / 45%. JavaScript bundle 52.8 kB → 53.9 kB gzip.

## 2026-12-25 – Day 14: loot rarity with colors and bonuses (part 1 of #31)

- Next core issue: #31, loot rarity. Until now the material stood in for the rarity (iron white, silver blue, gold purple, diamond gold). Following the owner's clarification, rarity is now rolled on its own: an iron sword can be legendary, a gold sword can be common.
- Every weapon and armor drop rolls a rarity: Gewöhnlich (white, no bonus), Selten (blue, one bonus), Episch (purple, two), Legendär (gold, three) and Mythisch (rainbow, four bonuses that are half again as strong). Weapons draw different bonuses from +15% damage, 12% faster attacks, +8% crit chance and 6% life steal (part of every hit heals the knight). Armor gets +25% armor per bonus.
- Deeper floors and better sources roll better rarities (enemy < chest < treasure chest < boss). Mythic is true elite class: only bosses and treasure chests from floor 5 on, at most 1% per treasure item and 4% per boss item on deep floors, 0% everywhere else.
- Look: loot on the floor glitters in its rarity color (mythic walks through the rainbow), legendary and mythic loot stands under a pulsing pillar of light and its drop flashes the screen in its color with the message "Legendäre Beute!" or "Mythische Beute!". In the backpack, rare and better items get an outline in their color (legendary and mythic pulse), the name in the tooltip, the hand label and the smith window use the rarity color, and the tooltip lists rarity, material and every bonus.
- The storage sorts by rarity first, then material. Rarity and bonuses are saved with the game.
- The rules live in the new `src/logic/rarity.ts` (chances, rolls, bonuses); `src/logic/loot.ts` rolls them, `src/logic/weapons.ts` applies them. New unit tests in `tests/rarity.test.ts`; the glitter test now expects the rolled rarity instead of the material. The metrics report shows the chance of each rarity per source and floor.
- Still missing for #31: glitter trails behind mythic items in flight and unique effects for legendary items.
- Checked in headless Chrome: beams, the flash, the outlines and the tooltips, no page errors.

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged (bonuses only come from loot). New section: e.g. chest on floor 1: 62% / 27% / 9% / 2% / 0%, boss on floor 10: 16.1% / 40% / 30% / 11.5% / 2.4%. JavaScript bundle 51.4 kB → 52.7 kB gzip.

## 2026-12-24 – Day 13n: enemies circle, keep their distance and dodge (part of #15)

- `wichtig` issue #15 was still open with one missing piece: enemies that keep their distance, circle around the player and dodge.
- Circling: skeletons and pumpkin heads no longer hug the knight while their attack recovers. They step back to a ring around him (34 pixels for skeletons, 28 for pumpkin heads) and walk around it, each pack member in its own direction, and only close in when their next attack is ready. When a wall blocks them they turn and circle the other way. Hitting them is now a question of timing.
- Dodging: the same two enemies jump aside when a swing starts close to them or a projectile is about to hit them. The jump goes at a right angle to the attack, leaves pale afterimages and a puff of dust, and shows "Ausgewichen". Chance on floor 1: 20% (skeleton) and 30% (pumpkin head), plus 5 points per floor, at most 55%, so some hits always land. Fair rules: no dodging during their own red warning or attack (a committed attack can always be punished), none while slowed by frost, and a cooldown of 1.6 seconds after a dodge (0.5 seconds after a failed roll).
- Slimes, zombies and the orc boss stay simple brutes, so every enemy type plays differently.
- The rules live in `src/logic/ai.ts` (`TACTICS`, `dodgeChance`, `orbitTarget`, `shouldOrbit`, `shotThreatens`, `dodgeDirection`); the dodge roll uses the seeded `createRng`. New unit tests in `tests/tactics.test.ts`. The metrics report now lists the dodge chance per floor.
- Sorted the new owner issue #49 (more complex item shapes) into the later list in `AGENTS.md`.
- Checked in headless Chrome on floor 4: skeletons and pumpkin heads circle, dodge dagger swings with afterimages, no page errors.

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. New line: dodge chance floor 1: 20% / 30%, floor 5: 40% / 50%, floor 10: 55% / 55%. JavaScript bundle 50.7 kB → 51.4 kB gzip.

## 2026-12-24 – Day 13m: scrolling and sorting in the storage

- Owner request: the storage must scroll and sort, by rarity and whatever else is handy. Before, the list just ran out of its box once there were more than 15 items.
- The list next to the backpack (storage and loot) shows 5 × 3 items and scrolls with the mouse wheel. A scroll bar on the right shows where you are, and the footer shows how many items there are.
- A sort button in the list header (with a small sort icon) cycles through: Eingang (the order items came in), Seltenheit (diamond, gold, silver, iron; better gems and weapons with set gems count as rarer), Art (weapons, armor, potions, gems, arrows) and Name. The choice is kept, so items you put into the storage are sorted in right away.
- The rules live in the new `src/logic/storage.ts` (sort modes, rarity score, sorting, scroll limits, visible range). New unit tests in `tests/storage.test.ts`.

Metrics: no warnings before and after. JavaScript bundle 49.9 kB → 50.7 kB gzip.

## 2026-12-23 – Day 13l: dark, driving music and sounds for fire, ice and lightning

- Owner feedback on the first music: cute, but more like lo-fi to fall asleep to. It should sound like action in an anime fight, or creepy and tense. Fire should crackle, ice should howl like cold wind, lightning should really zap.
- The music now has two layers. The dread layer always plays: a dark drone of slightly out of tune saw waves behind a filter that slowly opens and closes, a heartbeat and eerie bells. The battle layer fades in as soon as enemies hunt you (more enemies, louder) and runs at full power in the boss fight: fast drums (kick, snare, sixteenth hi-hats), a driving bass line in a minor key with a tritone for tension, and hard chord stabs. Every place has its own key and tempo: stone in E at 140 BPM, ice in F sharp at 132, the lava pit in D at 150. When the fight is over, the drums fade out slowly.
- Ambience: torches, campfires and the forge crackle with random pops that get louder and denser the closer you are; the ice cave howls with a wind that rises and falls; the lava pit rumbles deep and crackles everywhere.
- New effects: lightning is a bright double crack with a buzzing sweep and a low thump, and every jump of a chain lightning snaps again. The fire staff roars with crackles on top, the frost staff hisses like a cold gust with a glassy shimmer, and burning enemies crackle.
- Free sound packs: from this environment only GitHub and the package registries are reachable, and the CC0 packs found there are unofficial copies of unclear origin, so all sounds stay synthesized with the Web Audio API (no files, and they fit the retro look).
- Patterns and helpers live in `src/render/sound.ts` (tracks, drums, bass, chord stabs, bells, battle and fire levels), playback in `src/game/audio.ts`. New unit tests in `tests/sound.test.ts`.

Metrics: no warnings before and after. JavaScript bundle 48.6 kB → 49.9 kB gzip.

## 2026-12-23 – Day 13k: a clearer smith window

- Owner feedback: the smith window was hard to read, long lines of text overflowed the panel.
- New layout: on the left the weapon in your hand as a big icon with its name, damage, the two sockets (empty frames or the set gems) and its combo. On the right one card per offer with pictures instead of sentences: three gems, an arrow and the better gem for fusing, the gems that touch the weapon and an arrow for setting them. The price stands in the corner of each card, in red when your gold is not enough, and the selected card glows orange.
- Messages say what is missing: "Zu wenig Gold", "Keine 3 gleichen Steine", "Beide Fassungen sind voll".
- Only drawing code changed (`src/game/game.ts`); the rules in `src/logic/gems.ts` and their tests stay the same.

Metrics: no warnings before and after. JavaScript bundle 47.9 kB → 48.6 kB gzip.

## 2026-12-23 – Day 13j: a camp in front of the cave and a gate to pick the floor

- Owner request: after the portal (or death) you should not land on floor 1 again. Instead there should be a camp in front of the dungeon with people and the smith, and you pick where to go on.
- The camp (floor 0) is one big hall in front of the cave: the storage chest with crates, the smith's anvil with Brom the dwarf next to it, a campfire, columns along the path to the gate and crystals in the corners. The HUD says "Lager, vor der Höhle" and the map shows the gate.
- People: Brom, der Schmied (dwarf, F opens the smith window too), Meister Alrik (wizard) and Späherin Ysra (lizard). They are animated 0x72 sprites, turn towards the knight and show a speech bubble with their name and a hint when you come close; F shows the next line. The hints explain the gate, the risk of losing the backpack and the portal.
- The gate: a dark cave mouth in the top wall with violet light and rising sparks. F opens "Das Tor": a list of every unlocked floor with its biome (stone, ice, lava), selected with the arrow keys, Enter goes down. Floor 1 is always open and every boss you beat opens the next floor, so after beating the boss of floor 4 you can start on floor 5 directly. The deepest boss is saved.
- A new game, the portal home and death all lead to the camp now. The storage chest and the smith stand only in the camp; the start room of floor 1 is a normal empty room.
- The rules live in the new `src/logic/hub.ts` (camp layout, people and their lines, unlocked floors). New unit tests in `tests/hub.test.ts`; the storage tests in `tests/run.test.ts` and `tests/dungeon.test.ts` now expect the storage only in the camp.

Metrics: no warnings before and after, dungeon numbers unchanged. JavaScript bundle 46 kB → 47.9 kB gzip.

## 2026-12-23 – Day 13i: picked up arrows stack automatically (#58)

- Owner report: arrows dragged from the loot or the storage into the backpack made a new small stack instead of filling up the arrows already there. Dropping them onto an existing stack did nothing at all.
- New rule `placeStacked` in `src/logic/backpack.ts`: arrows dropped into the backpack first fill the stacks that are already there (up to 10 per quarter cell); only what is left goes to the spot where you let go. Shift click and Enter already did this through `autoPlace`.
- New unit tests: dropped arrows join the old stack, only the rest makes a new stack, items that do not stack are placed as before.

Metrics: no warnings before and after. JavaScript bundle unchanged at 46 kB gzip.

## 2026-12-23 – Day 13h: gems: no stacking, combos, fusion and a smith at home (#48)

- Last `wichtig` request of the day. The owner found too many emeralds, and stacking gems was too strong: every gem next to a weapon added its effect again, so two emeralds gave two poison stacks per hit.
- No stacking: the same element counts once per weapon. Instead gems now have three grades: rough, cut and perfect (shown as small white pips on the icon and in the name, for example "Perfekter Rubin"). A better gem is stronger: a perfect emerald adds three poison stacks per hit, a perfect ruby burns for 5 seconds instead of 3, a perfect sapphire slows for 4 seconds instead of 2, a perfect topaz adds 36% crit chance instead of 12%.
- Combos: two different gems on one weapon no longer simply add up, they make a named combo with extra damage: ruby + emerald = Giftbrand (+25%), ruby + sapphire = Dampfschlag (+35%), and four more. The weapon tooltip shows the combo.
- The smith: an anvil with a glowing blade and flying sparks stands at home next to the storage chest (marked on the map). F opens the smith window, controlled with the arrow keys and Enter:
  - Fuse: every three equal gems in the backpack or the storage become one gem of the next grade (15 gold for rough, 40 gold for cut). Nine rough rubies become one perfect ruby.
  - Set: the gems that touch the weapon in your hand are set into it for good (20 gold per grade, at most two gems and never the same element twice). Socketed gems work everywhere and free the backpack spots; the tooltip lists them. Only at home, so coming back through the portal pays off.
- Fewer emeralds: they drop half as often as the other gems.
- Gems inside a gap of a weapon's shape still count, as before: placing them is part of the backpack puzzle.
- The rules live in the new `src/logic/gems.ts` (grades, element power, combos, fusion, socket plan). `handProfile` and `applyElements` in `src/logic/weapons.ts` use the power per element; `Backpack.gemsFor` lists the gems that touch a weapon. Sockets are saved with the item.
- New unit tests in `tests/gems.test.ts`: two emeralds equal one, better gems are stronger, combos and the best of three, fusing three and nine gems, gold limits, no fusing of different or perfect gems, socket rules and that socketed gems keep working without a gem in the backpack, fewer emeralds in the loot.
- `AGENTS.md` lists all files added today.

Metrics: no warnings before and after, weapon balance unchanged (gems are not part of it). JavaScript bundle 43.8 kB → 46 kB gzip.

## 2026-12-23 – Day 13g: sound effects and music (#47)

- `wichtig` request from the owner: the game was completely silent.
- 25 sound effects, all made with the Web Audio API from short synthesizer layers (tones that slide in pitch, and filtered noise), so the game needs no audio files: sword swing and spear thrust, bow shot, spell, lightning, hit and critical hit, enemy death, the warning beep when an enemy winds up (only when it is close), the alert when a pack spots you, getting hurt, blocking, dodging, chest and treasure chest, coins, picking up loot, drinking, resting, portal, stairs, death, the boss and its fall, backpack upgrades and the menu.
- Every sound gets a slightly different pitch each time (±6%), and fast repeats of the same sound are limited, so hits and coins do not turn into noise.
- Quiet music: a slow arpeggio on a pentatonic scale with a soft bass, different per place: warm on the title screen, low and calm in the stone dungeon, high and glassy in the ice cave, fast and dark in the lava pit. Notes are scheduled a little ahead so they never stutter.
- N steps the volume through full, half and off ("Ton an", "Ton leise", "Ton aus"), saved in the browser. The help line mentions it. Browsers only allow audio after a user gesture, so it starts with the first key press or click; if audio is not available the game simply stays silent.
- Recipes in the new `src/render/sound.ts` (pure data and helpers), playback in the new `src/game/audio.ts`. New unit tests in `tests/sound.test.ts`: every layer is audible but not too loud, combat sounds are short, pitch variation, the volume cycle and music for every biome.

Metrics: no warnings before and after. JavaScript bundle 41.6 kB → 43.8 kB gzip (well below the 150 kB budget).

## 2026-12-23 – Day 13f: arrow keys in the title menu (#54)

- New `wichtig` request from the owner: the title menu must work with the arrow keys.
- Up and down (or W and S) move the selection, the selected entry blinks between the two blinking arrows, the others are dimmed, and Enter or Space starts it. A small hint line explains the keys. C and N still work as shortcuts.
- With a save game, "Weiterspielen" is the first and selected entry, so pressing Enter no longer starts a new game by accident.
- The rules live in the new `src/logic/menu.ts` (entries, wrapping selection) with tests in `tests/menu.test.ts`.

Metrics: no warnings before and after. JavaScript bundle 41.3 kB → 41.6 kB gzip.

## 2026-12-23 – Day 13e: readable map with icons, fog of war and a minimap (#10)

- Fourth `wichtig` request: the owner wants the boss and items marked on the map so they are found faster. Before, the map showed rooms as plain blocks with 4 pixel colored dots.
- The big map (M) now draws the real tiles: floor, walls as a light rim, doors in gold, columns and crates, and the room you stand in brighter.
- Fog of war: explored rooms are shown in full, rooms behind a door of an explored room are dotted in the fog (you know they are there, not what is inside), the rest stays black.
- 5×5 pixel icons: a red skull for the boss, gold chests, purple treasure chests, glittering loot on the ground in its rarity color, the blue storage chest, the campfire, the portal and the stairs. Opened chests disappear from the map.
- The boss is always marked, also in rooms you have not seen yet (it blinks there), so the goal of a floor is clear. Items show once their room is in view, stairs and portal once their room is explored.
- A legend with the same icons runs along the bottom, and the toast no longer covers the map.
- Minimap in the top right corner while exploring: the surroundings of the knight at 2 pixels per tile with the same fog, colored dots for items and a blinking red dot at the edge that points to the boss when it is off the minimap.
- The rules live in the new `src/logic/map.ts` (room visibility, which markers show, map scale, icon pixels). New unit tests in `tests/map.test.ts`.

Metrics: no warnings before and after, balance and dungeon numbers unchanged. JavaScript bundle 40.1 kB → 41.3 kB gzip.

## 2026-12-23 – Day 13d: smarter and harder enemies (part of #15)

- Third `wichtig` request from the owner: the game is still too easy. Enemies must find the way to the player, come in larger numbers, hit harder and maybe have less life.
- Path finding: a flow field from the player's tile (breadth first search over walkable tiles, rebuilt only when the player enters another tile). An enemy that has no free straight way to the player (checked for its whole 8 pixel wide body) walks to the neighbor tile one step closer, so it goes around walls, columns and crates and through doors instead of getting stuck at the wall.
- Enemies that are blocked on one axis slide along the corner at full speed instead of stepping sideways and back.
- Packs: an enemy that spots the player (same room, or close with a clear view through a door) wakes every enemy in its room and close by. A red "!" pops up over each one. Awake enemies push each other apart, so a pack spreads around the knight instead of stacking up on one spot.
- Harder fights: enemies hit about 40% harder (slime 3 → 5, skeleton 6 → 9, zombie 7 → 11, pumpkin 5 → 7, boss 12 → 16) but have about 15% less life (the boss keeps its life). Fights are shorter and more dangerous; the red warning before every attack stays exactly as long as before, so it stays fair.
- Deeper floors: life and damage grow 30% per floor, enemies get 5% faster per floor (at most 40%) and attack up to 30% more often.
- More enemies: 2 to 3 per room on floor 1 (before 1 to 2), one more every second floor, at most the room size plus two.
- The rules live in the new `src/logic/ai.ts` (flow field, next step, packs) and `src/logic/combat.ts` (`scaleEnemy`, `enemiesPerRoom`).
- New unit tests in `tests/ai.test.ts`: walls are never on a path, every enemy spawn on 40 floors follows the field step by step back to the player (also from behind walls), the search depth limit, packs, at least 5 damage per enemy, speed and attack rate grow deeper down but stay possible to dodge, more enemies per room deeper down.
- Checked in headless Chrome: enemies placed behind a wall find the way to the knight and attack.
- Still missing from #15: enemies that keep their distance, circle around the player and dodge.

Metrics: no warnings before and after. Enemies per floor 17.5 → 27.9. Time to kill a slime with the sword 1.9 s → 1.4 s, the boss unchanged (16 s). JavaScript bundle 39.3 kB → 40.1 kB gzip.

## 2026-12-23 – Day 13c: Shift click packs items (#46)

- Second `wichtig` issue from the owner: moving loot into the backpack by dragging every single item was slow.
- In the storage and loot windows, Shift + left click on an item in the list puts it into the first free spot of the backpack, top left first, turning it if it only fits rotated. Arrows fill up existing stacks first. If nothing fits, the game says "Kein Platz im Rucksack".
- Shift + left click on an item in the backpack sends it straight back to the open list (storage or loot). In the plain backpack window it does nothing, so no item is thrown away by accident.
- The help line at the bottom of the storage and loot windows shows the new shortcut.
- The rule is `autoPlace` in `src/logic/backpack.ts`. New unit tests: an item that only fits rotated gets turned, the top left free spot is used first, and a full backpack stays exactly as it was.

Metrics: no warnings before and after, weapon balance and dungeon numbers unchanged. JavaScript bundle 39.2 kB → 39.3 kB gzip.

## 2026-12-23 – Day 13b: walls stop every attack (#45)

- The owner opened new issues with the label `wichtig` and asked for them right away. First the bug: some attacks went through walls.
- Causes: melee swings only checked distance and angle, lightning jumped to any enemy in range, enemies wound up and hit the knight through a wall, and fast arrows (longbow 330 pixels per second) could skip over a wall that is only one tile thick on a slow frame, because only the end point of each frame was checked.
- New rule `hasLineOfSight` in `src/logic/dungeon.ts`: samples the straight line between two points every 3 pixels against walls, columns and crates. Melee hits, lightning jumps (`chainTargets` takes a `canJump` check), enemy windups and enemy hits all use it. Shots check the whole way they flew in a frame, and a shot fired straight into a wall bursts at once.
- New unit tests in `tests/walls.test.ts`: open floor is visible, a wall one tile thick blocks both ways on 50 floors, columns and crates block, lightning skips an enemy behind a wall and takes the next one.

Metrics: no warnings before and after, weapon balance and dungeon numbers unchanged. JavaScript bundle 39.1 kB → 39.2 kB gzip.

## 2026-12-23 – Day 13: home storage, campfires, death costs the backpack, portal home (part 1 of #28)

- #16 part 1 is done, so the next core issue is #28. The owner's main complaint: you get strong too fast, because there was a blue storage chest in the start room and in the middle of every floor, so gear could be swapped all the time and dying only cost half the gold.
- The storage chest (Lager) now stands only at home: the start room of floor 1. Deeper floors start empty.
- The middle checkpoint of every floor is now a campfire: animated pixel art with a ring of stones, two crossed logs, nine flickering flame columns from white hot to red, rising sparks and a big warm light. Resting heals and saves, but there is no storage.
- Death costs the whole backpack, as the owner decided in #28: the gear you brought and everything found in the run is gone, half the gold too. You wake up at home on a fresh floor 1 with the storage window open. If the storage holds nothing to fight with, a plain iron dagger and a potion wait there so the next run can start. The game saves right away, so reloading does not undo a death.
- Portal home after every boss: when the boss falls, a swirling violet portal opens next to it (away from the stairs). Take it and the whole backpack goes into the storage, or take the stairs down and risk it all. The portal glows, glitters and lights up the room.
- After a new run the hotbar fills itself with the first weapons and potions you pack, so the hands are never empty by accident.
- The death screen says what happened ("Dein Rucksack ist verloren."), the map shows storage, campfires and the portal in their own colors, and the prompts read "F  Lager", "F  Rasten" and "F  Nach Hause".
- The rules live in the new `src/logic/run.ts` (rest spots per room and floor, gold after death, storage after death, banking the backpack). The pixels of the campfire and the portal are pure functions in the new `src/render/camp.ts`.
- New unit tests in `tests/run.test.ts`: storage only in the start room of floor 1, campfires only in checkpoint rooms and on most floors, gold halved in the player's favor, only the storage survives death, the emergency dagger when nothing can fight, a bow counts only with arrows, the portal banks every item, flames flicker and stay above the logs, the portal animates and stays inside its oval. The dungeon test now expects the storage chest at the start.
- With this, all four points of #28 are in. Possible follow-ups later: a real home room separate from floor 1 (right now home is the start room of floor 1), and enemies that come back when you rest at a campfire.

Metrics: no warnings before and after. Weapon balance unchanged, 100% of dungeons reachable, 17.4 → 17.5 enemies per floor (deeper start rooms no longer roll a spawn tile). JavaScript bundle 37.7 kB → 39.1 kB gzip.

## 2026-12-22 – Day 12: columns, crates, skulls and colored flames (variation inside a biome)

- #16 part 1 is still the first open core issue. Biomes and bigger floors are done; today the third piece: variation inside one biome. Before, every room of a floor looked the same, and floor 4 looked exactly like floor 1.
- Every room now gets a theme: halls with rows of stone columns, storerooms with stacks of crates along the walls, crypts with skulls on a cracked floor, and plain rooms with a clean floor. The start and checkpoints stay open, the boss always waits in a hall of columns.
- Columns and crates are solid: the knight, enemies, arrows and spells collide with them, so they work as cover in a fight. They never stand on or next to a door, a spawn, the start or a crystal, and a solid piece is removed again if it would cut off any spawn. Chasing enemies step sideways around them.
- Each room theme has its own floor style (clean, worn or cracked), so the floor changes from room to room.
- Every round of three floors burns in another flame color: floors 1 to 3 warm orange, floors 4 to 6 green witch fire, floors 7 to 9 violet spirit fire, then it starts again. Torch flames, their sparks and their light change color. So two stone floors no longer look the same.
- Columns and crates stand on soft shadows, take on the blue or red of the ice cave and the lava pit, and columns get a frost or ember cap there.
- The rules live in the new `src/logic/decor.ts` (themes, floor styles, flames, placement). `isWalkable` in `src/logic/dungeon.ts` now also checks the solid decorations, so collision and the reachability check use the same rule.
- New unit tests in `tests/decor.test.ts`: fixed themes for start, checkpoint and boss, all four themes appear, decorations are reproducible, enough columns, crates and skulls, every spawn stays reachable, solid pieces never touch doors or spawns and block their tile, no solid pieces in the start room, floor styles get more cracked from clean to crypt, flame colors per floor round and two stone floors burn differently.
- With this, the three pieces of #16 part 1 are in. Corridors between rooms and banners per room were not done; the issue stays open for part 2.

Metrics: no warnings before and after. New line in the report: about 17 columns, 10.5 crates and 20 skulls per floor. Rooms, enemies, chests and weapon balance unchanged, 100% of dungeons reachable. JavaScript bundle 36.3 kB → 37.7 kB gzip.

## 2026-12-21 – Day 11: bigger floors and treasure in dead ends (bigger floors part 2)

- #16 part 1 is still the first open core issue. Yesterday brought the two new biomes; today the second piece: bigger floors. Before, every floor was the same 5×4 grid with about 6 rooms, so floor 10 felt as small as floor 1.
- Floors now grow as you go deeper: 5×4 coarse cells on floor 1, 6×4 on floor 2, 6×5 on floor 3, 7×5 on floor 4 and 7×6 from floor 5 on. That means about 6 rooms on floor 1 and about 13 on floor 5, with more enemies, more chests and a longer way to the boss. Floor 1 stays exactly as big as before, so the start is not harder.
- Dead ends now pay: every room with exactly one door (never the start or the boss room) hides a treasure chest. Treasure chests always hold two items, roll better materials than normal chests and give 18 to 32 gold. Each one is guarded by one extra enemy, so the reward comes with a risk.
- Treasure chests look different: the chest shimmers purple with a breathing tint, gives off epic purple glitter, casts a purple light and opens with a bigger burst, a small screen shake and the text "Schatzkiste!". On the map they are purple dots.
- The map scales its cells down so the bigger floors still fit on the screen.
- The rules live in `src/logic/dungeon.ts` (`floorGridSize`, `deadEndRooms`) and `src/logic/loot.ts` (new loot source `treasure`).
- New unit tests in `tests/floors.test.ts`: grid sizes per floor and never shrinking, the dungeon uses the size of its floor, floor 5 has clearly more rooms than floor 1, big floors stay fully reachable, dead ends have exactly one door, every dead end has exactly one treasure chest and at least two enemies, most floors have a dead end, treasure loot beats chest loot in gold and material, and no backpack upgrade from treasure on floor 1.
- The metrics report now samples floors 1 to 5 and shows the rooms per floor size and the treasure chests per floor.
- Still missing from #16 part 1: more variation inside one biome (columns, crates, skulls, more tile sets) and corridors between rooms.

Metrics: no warnings before and after. Rooms per floor 6.3 → 9.3 on average (floor 1: 6.2, floor 5: 12.9), enemies 8.5 → 17.4, chests 3.3 → 6.1 (2.3 of them treasure chests), crystal clusters 19.7 → 29. The averages now include floor 5. Weapon balance unchanged. JavaScript bundle 35.9 kB → 36.3 kB gzip.

## 2026-12-20 – Day 10: ice cave and lava pit (bigger floors part 1)

- The core parts of #26 are done, so the next core issue is #16 part 1. It has three pieces: two new biomes, variation inside a biome, and bigger floors. Today: the two new biomes, because they change the look of the game the most. Before, every floor was the same stone dungeon.
- Floors now switch biome as you go deeper: floor 1 is the stone dungeon, floor 2 the ice cave, floor 3 the lava pit, then the cycle starts again. The HUD shows the biome name under the floor number, and taking the stairs says which biome you entered.
- Ice cave: floor and walls are washed in icy blue, the darkness between the lights is deep blue, the knight's light is cold white, snow falls through the rooms in two layers, frost (patches, snow flakes, glassy streaks) covers the floor and gathers at the foot of walls, icicles hang from the walls, and wall fountains pour glowing blue water that lights the room around them. Crystals in normal rooms are mostly crystal blue.
- Lava pit: everything glows red and orange, the darkness is a deep ember red, glowing lava cracks in the floor pulse slowly, light up their surroundings and spit sparks, magma seams glow in the walls, embers rise and flicker through the air, light shafts turn into orange heat haze and the wall fountains pour lava. Crystals are mostly ruby red.
- The stone dungeon looks exactly as before. Rooms, doors and spawns do not change: the biome only decides the look and the crystal colors.
- The rules live in `src/logic/biome.ts` (which biome a floor has, names, crystal colors) and `src/render/biomes.ts` (colors, lights, details and ambient particles as pure functions). The tint is only applied to visible tiles, never to the black rock.
- New unit tests: the biome cycle, every biome has a name and a look, the dungeon stores its biome and colors its crystals from it, ice has more blue and lava more red crystals than stone, lava cracks never sit at walls and glow between 0.45 and 1, frost grows thicker at walls, fountains never sit in a torch column, every detail pixel stays inside its tile, snow falls, embers rise and all ambient particles stay on screen.
- Still missing from #16 part 1: bigger floors with more rooms, corridors and dead ends with loot, and more variation inside one biome (columns, crates, skulls, more tile sets). Enemies per biome are not done yet either.

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 33.5 kB → 35.9 kB gzip.

## 2026-12-19 – Day 9: depth, shadows and light shafts (premium look part 4)

- Issue #26 is still first in the core list. Today: part 4, depth, the last core part of the premium look. Before, the rooms looked flat: characters and chests stood on the floor without a shadow, walls did not darken the floor in front of them and every floor tile looked alike.
- Soft shadows: the knight, every enemy, chests, checkpoints and dropped loot now stand on a soft two step oval shadow that grows with the sprite. Loot that bobs and backpack upgrades that fly get a smaller, fainter shadow the higher they are.
- Walls throw a deep shadow onto the floor in front of them that fades out in 2 pixel steps like pixel art, and a thin one sideways, so walls feel tall and rooms feel sunk in.
- Floor details: about one tile in five gets a hand placed pixel detail: cracks, pebbles, an old bone, and damp moss at the foot of walls. They are chosen from the tile position, so they never flicker or change.
- Parallax dust: three layers of faint dust drift through the air; the far layer moves slowly with the camera, the near layer fast and with bigger specks, so walking gives a feeling of depth.
- Light shafts: pale blue light falls slanted through cracks in the ceiling in front of some walls, breathes slowly as if clouds passed far above, ends in a soft pool of light and has dust specks dancing in it.
- A vignette darkens the edges of the screen in the dungeon (drawn once and cached).
- The rules live in `src/render/depth.ts` as pure functions.
- New unit tests: floor details are reproducible, not too many, moss only at walls and every pixel stays inside its tile; wall shadows fade step by step and are thinner from the side; sprite shadows grow with the sprite and shrink in the air; near dust moves faster than far dust and stays on screen; light shafts are rare, reproducible and breathe between 0.35 and 1.
- With this, the core parts 1 to 4 of #26 are done. Part 5 (UI polish) stays in the later list. Next core issue: #16 part 1 (bigger floors and two new biomes).

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 31.9 kB → 33.5 kB gzip.

## 2026-12-18 – Day 8: loot glitters in its own color (premium look part 3)

- Issue #26 is still first in the core list. Today: part 3, glitter and loot particles. Before, loot on the floor only gave off a rare white spark and chests did not sparkle at all, so you could not see from afar what was worth walking to.
- Chests, dropped loot and checkpoints now give off small magic motes that rise slowly and drift like fireflies: they wobble sideways, fade in and out, twinkle and glow additively in the dark. Chests glitter gold, checkpoints crystal blue.
- The color follows the loot rarity from #31: common white, rare blue, epic purple, legendary gold, mythic rainbow. Until rarity is rolled (#31), the material stands in for it (iron common, silver rare, gold epic, diamond legendary). Gems keep their own color (ruby red, sapphire blue, emerald green, topaz gold), potions glow red. A pile shows the glow of its best item.
- Better loot glitters more often (1.5 up to 7.5 motes per second), brighter and with a soft halo from epic upwards, and its light on the floor is wider and gets a bloom. So the player sees from far away what lies on the floor.
- Glowing bursts: opening a chest, resting at a checkpoint, an enemy dropping loot and picking loot up all burst into sparks and rising glitter in the loot color.
- Fairy dust: faint motes in crystal blue, ruby red, toxic green and warm white drift slowly through the rooms around the player.
- The color and motion rules live in `src/render/glitter.ts` as pure functions; the motes are capped at 320, so it stays fast.
- New unit tests: rarity colors by material, gems keep their color, the best item of a pile wins, rate, brightness and light radius grow with rarity, motes fade in and out, wobble within their amplitude, only mythic walks through the rainbow, motes rise and die, the cap and the glitter in bursts.
- Still missing from issue #26: part 4 (depth) and part 5 (UI polish, later).

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 30.6 kB → 31.9 kB gzip.

## 2026-12-17 – Day 7: neon crystals light up the dungeon (premium look part 2)

- Issue #26 is still first in the core list. Today: part 2, neon light in the dungeon. Before, the rooms were lit only by orange torches and looked the same everywhere.
- Glowing crystal clusters now grow out of the inner corners of every room and at the foot of some walls, in crystal blue, ruby red and toxic green. Each room has one color, so rooms feel different: the start and checkpoint rooms glow calm blue, the boss room ruby red and almost every boss corner has a big cluster, so the player feels the danger before the fight.
- Every cluster is pixel art built from several shards (dark outline, shadow face, lit face, bright core), bigger clusters have more and taller shards, and corner clusters lean away from the wall. The art is drawn once per cluster and cached.
- Light: every cluster is a colored light that breathes slowly and out of sync with its neighbors, and its colors are added once more on top of the darkness, so the crystals really glow. Torches and crystals now have bloom: a small bright halo right around the light. Floor and walls are darker, so the neon stands out. Small sparkles in the crystal's colors rise slowly from the clusters near the player.
- Placement is part of the floor generation, deterministic with its own random stream, so rooms, doors and spawns stay exactly the same. Crystals never sit on doors, spawns, the start or next to torches.
- New unit tests: same crystals for the same floor, only on inner corners and wall faces, never blocking doors, spawns or torches, one color per room (blue start, red boss), the pulse stays between 0 and 1, moves smoothly and differs per crystal, and cluster shapes (tallest first, bigger with size, leaning away from the wall).
- The metrics report now counts the crystal clusters per floor.
- Still missing from issue #26: part 3 (glitter and loot particles in the loot color), part 4 (depth) and part 5 (UI polish, later).

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged, new line: 19.7 crystal clusters per floor on average. JavaScript bundle 29.3 kB → 30.6 kB gzip.

## 2026-12-16 – Day 6: neon title screen (premium look part 1)

- Issue #26 is first in the core list. Today: part 1, the title screen. Before it was plain yellow and cyan text on a torch lit floor.
- The title is now made of neon ruin letters in the bundled pixel font Press Start 2P: "DUNGEON" in crystal blue, "in a" in toxic green, "BACKPACK" in ruby red. Every letter is built pixel by pixel from the font: a light gradient from top to bottom, a bright top edge, a shadow edge, 3 pixels of stone depth below, a dark outline, chipped corners and thin dark cracks like an old ruin.
- Animation: the neon glow around every letter pulses slowly, one letter in each word is a broken tube that stutters every few seconds, a light sweep runs over the words, small star glints sparkle on the letters and the whole title floats gently.
- The room around it: glowing crystal clusters in crystal blue and ruby red grow out of the floor corners, small toxic green crystals sit at the foot of the wall, blue and red banners, torches. Fairy dust in all neon colors drifts and twinkles through the light, embers rise from the crystals and torches, a vignette darkens the edges, and the knight and the slime now stand on soft shadows. The menu line pulses with moving arrows instead of blinking on and off.
- The pixel work for letters and crystals lives in `src/render/neon.ts` as pure functions, so it is tested without a browser, and the crystal drawing and colors can be reused for the neon light in the dungeon (part 2). The letters are rendered once and cached, so a frame only draws finished images.
- New unit tests: steady and broken letter flicker, reproducible cracks inside the area, the letter styling (top edge, depth, outline, transparency) and that chips and cracks only touch letter pixels.
- Still missing from issue #26: part 2 (neon light in the dungeon), part 3 (glitter and loot particles), part 4 (depth) and part 5 (UI polish, later).

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 25.9 kB → 29.3 kB gzip.

## 2026-12-15 – Day 5: longbow with piercing arrows

- Issue #5 asks for more ranged and magic weapons. Today: the longbow, the second of three.
- It shoots slower than the bow (every 1.7s instead of 1.2s) but harder (13 damage instead of 9) and its arrows fly faster. Each arrow pierces up to two enemies after the first one; every pierced enemy takes 75% of the damage and knockback of the one before. So it rewards lining up enemies in a corridor.
- Look and feel: a handmade pixel art longbow (tall yew limbs, golden tips, green grip wrap) that fills four backpack cells. Its arrows leave a bright golden streak with sparkles and light up the dark room, and they burst into splinters when they fly through an enemy.
- Both bows are now animated: when the next arrow is almost ready the string is pulled back with the arrow nocked, after the shot the bow relaxes. The normal bow uses `weapon_bow_2` from the tileset for this, the longbow has its own drawn frame.
- The tooltip shows how many enemies the arrows pierce. The longbow drops from chests (half as often as the bow) and from the boss.
- New unit tests: the longbow is slower but harder than the bow, the pierce limit, weaker pierced hits with at least 1 damage, and the balance budgets for the slime and the boss.
- Still missing from issue #5: throwing axes.

Metrics: no warnings before and after. New row: longbow kills a slime in 4.9s (budget 6s) and the boss in 27.5s, single target only, pierced enemies come on top. Other weapons and dungeon numbers unchanged. JavaScript bundle 25.3 kB → 25.9 kB gzip.

## 2026-12-14 – Day 4: lightning staff

- Issue #5 asks for three new weapons. Today: the lightning staff, the first of them.
- It casts fast bolts (twice the speed of the other staffs) with the new element shock. When a bolt hits, the lightning jumps to the nearest enemy within 64 pixels and from there to the next one, at most two jumps. Every jump keeps 60% of the damage and has no knockback. A shock interrupts a normal enemy that is winding up an attack, like a heavy hammer blow, so it rewards good timing.
- Look and feel: a handmade pixel art staff (forked silver head, glowing yellow crystal, golden bands) that crackles with sparks and lights up the player's hand. The bolt is a jagged white, cyan and blue streak; the jumps are zigzag lightning arcs that flicker, re-jag every few frames and flash blue light into the dark room, with spark particles and a small screen shake.
- It drops from chests (same chance as the other staffs) and from the boss.
- New unit tests: nearest target first, range limit, no double hits, jumps measured from the last enemy, jump limit, weaker jumps, interruption, and the balance budgets for the slime and the boss.
- Still missing from issue #5: the second bow (`weapon_bow_2`) and throwing axes.

Metrics: no warnings before and after. New row: lightning staff kills a slime in 5.3s (budget 6s) and the boss in 30.4s, single target only, the jumps come on top. Other weapons and dungeon numbers unchanged. JavaScript bundle 24.2 kB → 25.3 kB gzip.

## 2026-12-13 – Day 3: armor looks like its material

- Issue #4: helmets, chest armor and shields already came in iron, silver, gold and diamond with more armor for better materials, but they only got a faint color wash and the player always looked the same.
- Every material now has its own metal color ramp (shadow, base, highlight): steel grey iron, bright silver, warm gold and icy diamond. Armor in the backpack, on the floor and the shield in the hand is repainted pixel by pixel with that ramp instead of a wash, so outlines, the golden emblem and the shield cross keep their colors.
- The knight now wears his armor: the best helmet in the backpack repaints his helmet, the best chest armor repaints his body. Without armor he keeps his normal look. Gold and diamond pieces glitter with small sparkles and give the player a soft glow in their color.
- Repainted sprites are cached per animation frame, so this costs almost nothing per frame.
- New unit tests: more armor for every better material, which helmet and chest armor are worn, shields are not worn, and the repainting keeps outline, warm pixels and transparency.
- Still missing: separate armor slots (issue #13) and a material look for weapons beyond the wash (issue #6).

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 23.4 kB → 24.2 kB gzip.

## 2026-12-12 – Day 2: backpack upgrades in chests

- Issue #3: until now the backpack only grew after a boss. Chests on floor 2 and deeper can now hold a backpack upgrade (15% on floor 2, plus 5% per floor, at most 35%). Floor 1 chests and normal enemies never drop one.
- Every upgrade adds one column or one row: a column while the backpack is not wider than tall, otherwise a row. So it grows evenly 6×6 → 7×6 → 7×7 → 8×7 → 8×8. The maximum is 8×8.
- The boss now drops the same pickup, worth two upgrades, instead of growing the backpack silently.
- The upgrade is a new handmade pixel art backpack (straps, front pocket, golden buckle). It pops out of the chest in an arc, bounces, hovers with a golden glow and orbiting sparkles, then flies to the player and bursts into gold particles with a short screen shake.
- A full 8×8 backpack turns the upgrade into 25 gold instead.
- Still missing: buying upgrades from a trader. That belongs to issue #9 (plague doctor trader).
- New unit tests for the growth order, the 8×8 limit and the drop chances.

Metrics: no warnings before and after. Weapon balance and dungeon numbers unchanged. JavaScript bundle 22.6 kB → 23.3 kB gzip.

## 2026-12-11 – Day 1: balance for frost staff and hammer

- Issue #2: the metrics report had two warnings since the switch to action combat.
- Frost staff: damage 5 → 7 and cooldown 1.5s → 1.3s. It now hits harder per bolt than the fire staff, which makes up for the missing burn damage. Slowing stays its special effect.
- War hammer: swing cooldown 1.05s → 1.1s. It still hits hardest per swing but no longer melts the boss.
- The DPS column of the metrics report now uses the real numbers in the hand (damage and cooldown of the hand profile) instead of the old item values from the automatic fights, so melee DPS is no longer shown far too low.
- New unit tests check both budgets with the same simulation as the metrics script.

Metrics before → after: frost staff kills a slime in 8.6s → 5s (budget 6s), hammer kills the boss in 11.9s → 12.5s (budget at least 12s). Warnings 2 → 0. JavaScript bundle unchanged at 22.6 kB gzip.

## 2026-12-10 – Day 0c: hotbar and sharp text

- Owner's feedback after playing: two hands felt messy and weapons floated next to the player.
- Hotbar with five slots instead of two hands: keys 1 to 5 or the mouse wheel choose the item, left click uses it. Potions are drunk by selecting them and clicking.
- Items are assigned Minecraft style: point at an item in the backpack and press 1 to 5.
- The held item sits in the hand: swords swing with an eased arc and a light trail, bows point at the target with recoil, staffs are held upright, shields move forward while blocking.
- E opens the backpack, F interacts.
- The game is now drawn at the real screen resolution, so all text is sharp.

## 2026-12-10 – Day 0b: action combat

- Owner's wish: fight yourself instead of watching automatic fights.
- Two hands: any weapon, a shield or a potion can be equipped from the backpack. Left click uses the left hand, right click the right hand. Quick slots 1 to 3 for potions.
- Melee swings and thrusts with reach, arc and knockback, bows shoot arrows from the backpack, staffs cast glowing bolts, shields block attacks from the front.
- Enemies chase, warn with a red flash and a floor circle, then strike. Dodge roll with Space. Boss intro with a health bar at the top.
- Loot drops on the floor, gold coins fly to the player, hit stop and screen shake on hits.
- Armor now always lets at least 40% of a hit through, so weak weapons still work against armored enemies.
- Metrics now measure seconds to kill every enemy with every weapon. Warnings: hammer slightly too strong against the boss (11.9s), frost staff too weak (8.6s for a slime).

## 2026-12-10 – Day 0: from Tetris to a dungeon

- Started from the original Tetris game (first commit) and rebuilt it into a dungeon crawler.
- Tetris shapes and rotation are now the shapes of backpack items and dungeon rooms.
- Backpack with a 6×6 grid, quarter cells for small items, rotating, stacking arrows and gem effects on weapons.
- Automatic fights with melee, ranged and magic weapons, armor, potions, burning, slowing, poison and critical hits.
- Dungeon floors built from block shaped rooms, with checkpoints (save, heal, storage chest), chests, a boss and stairs.
- Pixel art from the 0x72 tileset, torch light, glow, particles and screen shake.
- Pipeline: build, tests, metrics report, spellcheck, automatic deployment to GitHub Pages.

Metrics at the start: 100% of dungeons reachable, JavaScript 18.7 kB gzip, one warning (fire staff too strong against the boss).
