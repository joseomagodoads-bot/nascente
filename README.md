# Nascente — Paths of Valdória

> **[AI use](AI-USAGE.md#english)** · AI agents and their operators need prior written permission from the rights holders to copy Nascente’s original code or game assets for commercial use.

## Nascente 2.20.1 • Lunar crossing

[Play on desktop or mobile](https://nascente-solo.vercel.app/)

Carry wings or use a flying Knight, Death Knight or Necromancer ultimate. Double-tap **Space** on desktop or **↑** on mobile and hold the second press. With wings, holding **Space** or **Jump** also works. On your first launch, leave the camera centered and keep climbing. Once clear of the atmosphere, you will turn toward the Moon. If already in space, center the Moon and hold **W** or **↑**.

**Em rota** confirms the heading. The instruments show both distances and estimated time. The radar shows the receding world. A direct crossing takes about five and a half minutes. Hold attack to destroy meteors and interceptors. You can turn to fire while maintaining course. Release movement to stop or strafe to break away.

Release the climb control after touchdown. To return, take off from the Moon, face the blue planet and fly forward. Space propulsion lasts through the trip even after a flying ultimate ends. Reentry without wings uses assisted descent.

## Nascente 2.20.0 • Class ultimates

[Play Nascente Solo](https://nascente-solo.vercel.app/) · [All 30 ultimates and durations in Portuguese](docs/ultimates.md)

On the ground, press **4** or tap the **fourth ability**. The Knight grows wings, the Death Knight rides a spectral horse and the Necromancer mounts a skeletal dragon. Double-tap **Space** or **Jump** to fly after the transformation. Hold attack to fire. The Gunslinger can chain forward blinks by double-tapping a direction or using dodge.

The Knight retains the old class identifier in existing saves. Transformations temporarily replace weapons and leave your inventory intact. The same campaign runs on desktop and mobile.

## Nascente 2.19.0 • Desktop and mobile

[Play Nascente Solo](https://nascente-solo.vercel.app/)

With wings, double-tap **Space** and hold to climb. On touch screens double-tap ↑ and hold the second tap. Release when you reach space. The Sun and Moon appear in the sky. The radar shows Valdória in blue, the Moon in white, the Sun in gold and enemy ships in red.

Fly level to orbit Valdória. To look down while maintaining altitude, move sideways with **A** or **D**. Aim at a region and fly toward it, or descend vertically with **Shift** or a double tap and hold on ↓. The globe samples the terrain and biomes of the current world.

To reach the Moon, aim at its disk and hold **W** or ↑. A direct flight takes about five and a half minutes at 420 m/s. Hold attack to break up meteoroids. Explosions can take out nearby ships. Use **R**, right click or the aim icon to track a target.

Touch down to walk, jump in low gravity and explore five lunar regions. Hold **Space** or double tap and hold ↑ to take off again. Aim at the blue planet for the return trip. Saves include your position in transit and on the Moon.

On the ground, press **1 through 4** on either number row or keypad. Slot 4 activates the ultimate. Double-tap WASD or the arrow keys to dodge. With wings, double-tapping forward takes off. In build mode, a double tap toggles careful movement and selecting an empty slot opens the backpack.

The Windows installer and web campaign use the same game code and all 19 boss models. Each browser or installation keeps its own saves.

## Nascente 2.18.2 • Flight

[Play Nascente Solo](https://nascente-solo.vercel.app/)

Wings now follow 24 flight maneuvers in the campaign. With wings, double-tap **Space** to take off, use **W** to accelerate, **A** and **D** to bank, and **Shift** to dive. On mobile, double-tap **Jump** to take off. Reduced motion softens banking and oscillation. Free flight practice is restricted to the developer menu and leaves campaign saves untouched.

## Nascente 2.18.1 • Combat

[Play Nascente Solo](https://nascente-solo.vercel.app/)

Watch your stamina and look for an opening as the enemy recovers. Equipment load affects roll distance and the duration of invulnerability.

Click or press **F** to attack. Hold and release for a heavy strike. Tap **Shift** to roll or hold to sprint. Tap **T** as a hit lands to parry or hold to guard. Use **R** or right-click to lock on.

Hunts, rematches and automatic boss introductions remain in the campaign. The developer character, summons, practice fights, test visits and the introduction gallery are restricted to the developer build. The public Solo deployment serves only `dist-solo`.

Open **Mochila → Fabricar → Projetos** in your world to build with the supplies in your pack. Press **C** on a keyboard to open crafting.

On High and Ultra, **Priorizar fluidez** adjusts 3D resolution as frame times change. Text and draw distance stay the same. The game uploads textures in stages and refreshes shadows when you edit a block.

## Nascente 2.18.0 • Crafting and combat

[Download the game from GitHub](https://github.com/joseomagodoads-bot/nascente/archive/refs/heads/main.zip), extract the archive and open `Nascente.html` with the `offline` directory beside it. [Leia em português](README.pt-BR.md).

Press **C** or open **Mochila → Fabricar → Projetos** in the campaign. Choose a gate, guard post or mine shelter, then pick one of 25 ores. The panel shows your stock and the exact bill of materials. Select a part to see its recipe. Building requires dry, level ground and uses the items in your pack. Your world keeps the finished structure.

The workbench offers seven wooden doors, 25 mineral doors, 25 floor tiles with five different effects and 25 light beacons. Place two matching closed doors next to each other to make a double gate. Press **V** or tap the interaction prompt to open it. Use **Atlas → Materiais** to explore the materials.

The campaign also includes the Corrupted, boss introductions and the new stamina, posture and parry mechanics. See [combat controls](docs/combate.md). With Node.js 24, run `npm ci`, `npm run typecheck`, `npm run test:game` and `npm run offline:repo` to verify and rebuild the public game.

## Nascente 2.14.0 • O Coro

Visitors start appearing after five active minutes in the Inverted World. Press **Enter** or tap **Responder** to reply. These encounters run locally and chat stays on the device. Headphones help locate the calls for help. Captions indicate the direction of each call.

The creature responds to gunfire and pursues airborne players. Surviving the chase ends the local session. Rejoin with the same character and remaining health.

Under **Treinos e visitas**, **O Coro** starts a separate rehearsal. Use the pause menu or **M** to jump to a scene. Ignore every lure to see the creature after 95 seconds. Ranged spells leave at least 1 HP during rehearsal. Following a visitor or touching the creature can still kill the character.

## Nascente 2.13.2 • The Inverted World

Half of each 8 × 4 × 8 region in the Inverted World has an unfinished surface. Some triangles lift away from the rock and snap back into place with a brief burst of static. The ground stays solid. Water, lava and ores retain their original materials.

Enable **Reduzir movimento e tremores** in the display settings for a stationary mesh with no static sound. Choose **Treinos e visitas → Voo no Mundo Invertido** for a temporary flight over the canyon.

## Nascente 2.13.1 • Compact HUD

The compact HUD shows health, class resource, abilities, food and experience. Stamina appears during exertion. Press **H** for keyboard controls. Hold the mouse wheel to release the pointer and hover over an ability for its cost. On touchscreens, tap the minimap to open the world map and use the backpack to craft.

Find detailed stats and ability costs in **Menu → Personagem**. Fullscreen is available in the pause menu on supported devices. Turn off **Configurações → Imagem → Interface compacta** to restore the detailed layout. The game saves this preference on your device.

## Nascente 2.13.0 • The Crown of Valdória

**Português** · [Como chegar ao castelo e fabricar uma porta](README.pt-BR.md#nascente-2130--a-coroa-de-valdória).

**English** · Take the camp arch to **Feira de Valdória**, walk around the fountain and follow the avenue past the red gables. Explore the castle wall walks via the courtyard stairs and the upper gallery via the stairs on the right of the throne hall. The capital has 52 houses, 20 civilians and 20 guards. Six residents follow routes through the city. Guards patrol and talk to visitors without joining combat.

At a workbench, arrange six **Madeira** in two columns of three to craft a **Porta de madeira**. Place it on solid ground with two free cells overhead outside the protected city. Press **V** or tap the prompt to use a nearby door. In build mode, right-click or tap the door. Both leaves of a double door move together.

## Nascente 2.12.0 • Orvath abissal

Quando surgir o anel, toque nele ou pressione **J** uma vez. **Fincar arpão** trava a mordida e faz Orvath recuar. **Romper vórtice** interrompe a corrente e impulsiona o nadador para a superfície. O acerto abre uma janela de dano ×4 por 4 segundos. Acerte a faixa dourada para ganhar 7 segundos. Você também pode sair da marca da mordida ou nadar até a superfície.

**English** · Tap the ring or press **J** once to stop the bite with your harpoon or break the vortex and surge upwards. Attacks deal quadruple damage for 4 seconds, or 7 seconds if you hit the gold arc. You can still dodge the bite and swim out of the vortex.

## Nascente 2.11.0 • Asas do Vendaval

**Português** · Todas as classes podem fabricar asas. Com asas, o direcional tem oito posições. Toque duas vezes em ↑ para decolar e segure o ataque para disparar. [Receita e controles](README.pt-BR.md#voo-e-combate-aéreo).

**English** · Craft wings for any class, double-tap forward to take off and hold attack to fire explosive rounds. [Flight controls](#aerial-combat).

## Nascente 2.9.1

In build mode, hold the left mouse button to break blocks and use the right button to place them or interact. On phones, use the four arrows to move. Press **C** on dry land or open **Mochila → Fabricar** to craft by hand or use a nearby workshop. Select **Equipar** to put on armor or switch weapons.

## Nascente 2.9.0 • Lago do Eclipse

**Português** · Nos mundos novos, atravesse a passagem de neve a nordeste ou escolha **Lago do Eclipse** no mapa (N). Há 11 placas de gelo pela margem sul. O lago tem cerca de 740 blocos de largura. Os mapas anteriores mantêm o terreno e as construções.

Na lua nova, entre 18h48 e 5h12 do jogo, chegue a até 114 blocos do centro para despertar **Orvath**. A luta continua depois do amanhecer se você ficar na arena. Qualquer classe pode disparar o arpão segurando o ataque. Pressione R para soltar ou travar a mira. Saia do círculo da mordida. Mergulhe com C ou ↓ para passar sob a maré de gelo e abrir sete segundos de dano quadruplicado. Suba com Espaço ou ↑ para escapar do redemoinho. A primeira vitória de cada lua nova rende 18.000 XP e uma chance de obter a Íris do Eclipse.

**English** · In new worlds, follow the snowy pass northeast or select **Lago do Eclipse** on the map (N). Orvath awakens within 114 blocks of the center on new moon nights from 18:48 until 05:12. Hold attack to launch harpoons. Press R to toggle target lock. Leave the bite circle, dive below the wave (C or ↓) for seven seconds of quadruple damage, then surface (Space or ↑) before the vortex hits. Each new moon offers one reward. Earlier worlds keep their original terrain.

## Nascente 2.8.0

**Atlas → Materiais → Minérios** lists all 25 ores, their depth ranges and pickaxe requirements. Tin, zinc, nickel, titanium and tungsten now occur in the world. Hold the mining control over an exposed vein or an ore block, then walk over the drops. Hits carry over between exploration and building.

The workbench packs four raw units into a block and unpacks them without loss. In **Fabricar → Fundir**, smelt one raw metal into one bar or turn coal into coke. Choose the fuel and queue up to four batches per furnace. The queue keeps running offline. Collect batches in order. The anvil turns two refined units into two building blocks, each recyclable in the furnace for one refined unit.

### Campaign

Android, iPhone and desktop share one campaign. Check the version on the title screen or in Settings. Automatic graphics adapt the 3D scene to the device. Controls follow touch, mouse or keyboard input. WebGL 2 is required.

* Open **Mochila → Fabricar → Oficinas** for workbenches and furnaces.
* Flying creatures gain altitude and dive to attack. Look for Canglong among the clouds during storms. Sightings are rare.
* Lava flows, deals contact damage and can set you on fire. Blood moons change the dangers of the night.

Progress stays in the current browser and site or the local installation. Running the same version on a second device does not transfer worlds.

## Beyond the continent

In a **new world**, open the map and choose a destination under **Além do continente**. Each takes you to a landmark entrance. The first ring contains all seven new biomes in seed-dependent directions. Further out, dense forests, stone landscapes and savannas are common. Blue mangroves and amber groves are less frequent. Pink salt flats and crystal valleys are rare. Each region has a harvestable building material and three architectural designs. The forest, stone and crystal habitats each introduce two wild species. The existing boss arenas and previously saved worlds keep their original locations.

## Aerial combat

At a workbench, open **Mochila → Fabricar → Ferramentas**. Craft **Asas do Vendaval** with four flight feathers, two iron bars and one light crystal. Keep the wings in your bag. On phones, choose the lower or raised position for the directional pad under **Configurações → Controles**. In build mode, double-tap **Pular** to take off. During a storm, Canglong's updraft also lets a character without wings take off under open sky.

* Double-tap forward or jump to take off. Double-tap forward and hold the second tap to climb. Do the same with back to descend and land. Use W and S on a keyboard.
* Hold a direction to accelerate through three audible stages and release to hover. Swipe across the eight-way pad to steer. Free flight reaches 420 m/s above the clouds and continues into space with crafted wings.
* Hold attack, F or the left mouse button to fire the **Repetidora de Impacto**. Rounds explode on contact. Solid blocks shield targets behind them. Your class weapon and abilities return on landing.
* Toggle lock with R, right click or the target control. Strafe to circle Canglong. Headshots during a charge deal extra damage. Dive below Y 112 to escape. Building keeps precision flight.

## Sky islands

In **new worlds**, follow the sky rays north from the campfire. The arch is 35 blocks away. Wing markers on the map show the Arch of Wind (Y 105), Hanging Garden (Y 120) and Aurora Lighthouse (Y 129). Zoom in to read the landing heights. Bring blocks to build a way up and a bridge back. Mining and building changes persist. Older worlds keep their original terrain to preserve existing builds.

## Mundo Invertido · the Upside Down

- **Way in.** Fall through the Golden Threshold, below the last cave layer. You arrive at the dead campfire of the same Valdória, a very long time later.
- **Ruins.** The terrain matches your world. The village, the landmarks and your own builds stand half broken, and the living Valdória hangs upside down in the sky. The original world stays intact. Building, mining and harvesting are disabled in the ruins.
- **Five ruins.** Follow the bell to the shattered cathedral or the belfry. Jump over the Hollow Bellringer’s shockwave. In the ossuary and the buried street, dodge sideways when the Bone Hound’s ribs flare. Watch the eyes on the Mourning Moth’s wings before it dives from the aqueduct.
- **Ash and strings.** Fractured stone and roots cut across the ground. Burnt beams, charred masonry and fossil blocks survive in the haze. These five materials only appear in the ruined world.
- **Hunting.** Materials go straight into your pack. The Bone Hound drops bone and sometimes a fang (35%). The Hollow Bellringer drops chain mail and sometimes spectral mist (30%). The Mourning Moth drops a membrane and sometimes silk (40%). The Titereiro also drops spectral mist. If your pack and saddlebags fill up, the excess waits at the ruined campfire. Each world keeps its own dropped items.
- **The fake player.** A notice says that someone joined the game. From afar it is a person walking among the houses. Up close it is a body that the Titereiro moves with strings. Roll when the warning shows, or die. The next puppet wears the look of the hero it killed. Sometimes it simply vanishes.
- **Fio do Titereiro.** Beating the Titereiro grants a thread, up to three. Each one prevents a death in either world, except the one in the puppet scene.
- **Way out.** Stand still by the campfire and choose **Reacender a fogueira** (V on a computer). Falling through the threshold again or dying also brings you back. Death takes no items.

## V2.4 · Three seals and ten lairs

Ask Elsa in the castle, Ivo at the bastion and Sira at the sanctuary for clues. Follow the architecture to each hidden room. Press **V** or tap **Examinar relicário**. Each seal grants supplies once per world. All three grant four solar lanterns.

Use **Caçadas** at the campfire to fight a regional boss. Move sideways after the charge locks, jump over shockwaves and watch the starting edge of a sweeping beam. Azhgorath must land the chain to pull you. Ysmir leaves a delayed ice strike where you made noise. All ten world bosses and the seven regional hunt bosses have distinct second-phase patterns.

The five open arenas have a radius of 22 blocks. The bastion and sanctuary have radii of 16 and 18 blocks. Secret lairs reach 24. Fog marks the edge and the **Sair** button leaves a hunt. Existing saves keep their world version. Terrain around the arenas changes and previously placed blocks in the expanded lair protection zone can be reclaimed.

## The 17 bosses

Seven biome bosses and three hidden bosses live in the world. Choose **Caçadas → Chefe** by the campfire for seven additional hunt bosses. Seraphel wears a mask in phase one and a veil in phase two.

Boss bodies have separate geometry for moving components such as feathers, tails, cloth, blades and armor. Run `node scripts/test-chefes.mjs` to validate mesh layers, skin weights, effects and resource disposal.

**[Download the game ZIP](https://github.com/joseomagodoads-bot/nascente/archive/refs/heads/main.zip)**. Extract it before opening `Nascente.html`. Keep the `offline` folder beside the file. To build one portable HTML instead, run `npm run offline`.

## Building by touch or mouse

Leave the protected camp area, tap the hammer or press **B**, then choose a block from the bar. A white crosshair centers on the target. Corner marks identify the face, a green transparent cube shows the destination, and a red X indicates a blocked action. On touch screens, drag to aim and use **Colocar** to place or hold **Quebrar** to mine. Direct taps and holds on the world still work. On desktop, hold the left button to dig through successive blocks. Right-click to place or use a block. An amber ring tracks each break. Each block has its own progress bar. Release to stop. Dragging before mining begins turns the camera.

Look down at the block supporting your feet. Hold the left button or press and hold on touch to dig down. Right-click or tap once with a solid block selected to jump and build under your feet. Clear space above your head first. Walk over fallen blocks, logs and ores to collect them. Overflow goes into the saddlebags. If those fill up, the remaining items stay on the ground across saves.

Craft a bucket at the workbench with three iron bars. Select **Água** or **Lava**, then tap or right-click a source to fill one empty bucket. Tap or right-click a dry face to pour and recover the bucket. Water recipes also return the empty bucket.

## Inventory and equipment

Open **Mochila** from the top of the screen or press **E** or **I**. Tap or click a block, then one of the **nine slots along the bottom**. You can also drag blocks on desktop. Select a shortcut and then another position to move it, or use **Retirar** to clear it. Shortcuts use the stack in your pack.

Under **Arma e armadura**, the six slots hold a weapon, helmet, chest piece, greaves, boots and either a shield or an amulet. Select an item and tap its matching slot or **Equipar**. Select a worn item and choose **Tirar** to remove it. Class restrictions apply to weapons and shields. The pack holds 48 weapons and up to 400 units per material stack, with 24 overflow stacks in the saddlebags. Incompatible equipment returns to your pack when you change class.

Press **C** out of water or select **Mochila → Fabricar** to see recipes anywhere. You can make stone tools and your class’s stone weapon by hand. Tap or right-click a nearby workbench or furnace in build mode for its recipes. Choose **Fazer agora** for available recipes. **Grade** previews a recipe in the 3 × 3 grid. Choose **Limpar** to arrange ingredients by hand. Choose **Equipar** after crafting a piece or select it later in **Mochila**. Equipping a weapon returns you to combat.

## V2.2 · Building and the Golden Threshold

Open **Blocos** on the title screen or add `?materiais=1` to the game URL. Search the atlas for the tool, recipe or depth of a material. Try **ferro**, **madeira celestial** and **fornalha**. Free aim follows the camera vertically. Release target lock before aiming at the sky.

At the camp workbench, use two stone and two wood to make a stone pickaxe. Mine copper to make the pickaxe that cuts iron. Select a tool in **Mochila** to keep it equipped. **Automático** switches among your tools when the material changes. Large trees take longer to fell.

Craft a furnace with eight stone and one wood, place it on open ground and use **Fabricar → Fundir** nearby. Collect completed batches before moving it. Plant wheat on tilled soil near water for the shortest growing time. The furnace and crops keep time while the game is closed.

The last cave layer opens onto a golden reflection of the landscape. There is no floor under the openings. Falling through leads to the Upside Down.

## Character creation · 30 classes and 20 races

Choose **Classe**, then **Raça**. Each class suggests an initial appearance. Once you choose a race, switching classes preserves that choice. Try the Death Knight with two races. The head and proportions follow the race, while the weapon and attacks stay with the class.

All 600 combinations use modular 3D parts. The creator and the world use the same HD combination. Your hero appears once the mesh and texture are ready. Use **Tentar novamente** if loading fails. In **Aparência**, adjust hair, beard, headgear, cape, body shape, height, build, markings and colors. Every class wears its own 3D set, every race has its own full-body anatomy, and hairstyles, crests, beards and capes are modeled separately. The pieces are generated in `scripts/forja` (Blender through Python) and stored in `src/game/regalia`. Drag to rotate and use **Ver rosto** to zoom in.

The offline edition includes 42 base models covering the 30 classes, 11 residents and the Celestial, plus 18 boss models.

[Português](README.pt-BR.md)

[Game systems and remaining work, in Portuguese](docs/sistemas-262.md)

Open the extracted `Nascente.html` in Chrome or Edge with WebGL 2 enabled. No server or account is needed. The offline file, web app and Windows build use the same game code. The interface and dialogue are in Brazilian Portuguese.

![Nascente title art with the castle of Valdória at sunrise](src/game/valdoria.webp)

Open **Configurações → Som → Testar som**. Each press cycles through sword, pickaxe and portal cues. The first tap or key press enables browser audio. The title screen and pause menu share effects, ambience and music levels, saved on this device.

Three.js animates characters and generates terrain and monsters at runtime.

Run `npm run offline` to embed the original textures. To reproduce the compact download on Node.js 24, run `npm ci` and then `npm run offline:repo`. This re-encodes JPEGs at the same resolution and packs the meshes together with lossless Zstandard compression. Both versions include all animations and work offline.

Run `node scripts/modelos.mjs` to export the 41 characters as GLB files in `Personagens/`. The export covers the heroes and residents. The Celestial is included in the game. The game adds surface patterns, physics and combat effects at runtime. Run `node scripts/test-elenco.mjs` to simulate delayed image decoding, cancellation, failure and retry, and check how class and race parts fit together. Use `node scripts/modelos.mjs --check --all` to validate every race and class pairing plus all 11 residents.

> **Single player.** Worlds are stored in the current browser profile, not in GitHub. Keep the HTML in the same location. Different file paths, browsers and the Windows app may use separate saves. Back up browser data before migrating. Clearing site data can erase worlds.

**Previous combat edition:** when a v2 save is present in the same storage, the game keeps a backup under `nascente-backup-combate-v2`, carries over progression, threat and hunt rewards, and asks you to choose a class. The old 112-block map does not fit the continent. Building materials return to the inventory instead of placing old structures at unrelated coordinates. Existing Valdória worlds are not merged with other saves.

## First session

1. Choose **Escolher semente** (or **Novo mundo** if you have a save), enter `42`, select **Criar personagem**, customize your hero and choose **Nascer**.
2. Press `V` near Lia to accept her letter. Walk forward and slightly right to the lit arch. Choose **Castelo de Valdória**. Follow the golden marker to Dário and deliver the letter for two loaves and one tonic. The reward is granted once and the letter stays with you if the supplies do not fit.
3. Open your inventory with `E` or `I`. Bread restores 40% of maximum health and tonic restores 60% of maximum stamina. Consumables share a six-second cooldown. Visit the fair, bastion and sanctuary to trade materials.
4. Open the map with `N` to return to **Fogueira**. From the campfire, open `M` → **Caçadas** for the regional challenges. Start with **Besouro de Casca**. Defeat a hunt boss to earn its relic. The **Badalo Oco** unlocks damage-free training against the Marble Sacristan.
5. Select **Salvar e voltar aos mundos** in the menu to switch worlds. Creating another character in a new world archives the current playthrough, even when reusing the same seed. **Meus mundos** lists local archives.

## One world, two kinds of encounters

Hunts use the same hero, class abilities, inventory, XP, map and save as exploration. The seven hunt bosses are additional challenges, not replacements for the seven world bosses or three secret bosses. Open the menu to leave a hunt. Leaving or reloading during a hunt returns the hero to the campfire; individual attack phases are not saved. Ordinary patrols cannot reinforce an active hunt. A fallen opponent reserves its population slot until it can respawn.

| Region | Duel | Hunt boss | Relic |
|---|---|---|---|
| Forest | Besouro de Casca | Galhardo | Galhada Partida |
| Swamp | Rã de Breu | Avó do Brejo | Semente de Junco |
| Desert | Arraia de Areia | O Oleiro Cego | Molde de Barro |
| Ice | Cabra de Geada | A Viúva do Lago | Agulha Fria |
| Darkness | Vigia Oco | O Colecionador de Passos | Lanterna de Fuligem |
| Sacred land | Noviço do Sino | Sacristão de Mármore | Badalo Oco |
| Volcano | Caramujo de Brasa | Fornalha | Coração de Escória |

## Features

- **Creature senses.** Walls break sight. Running can draw a patrol to your last known location. Archers reposition to line up a shot, and packs can approach from different sides.
- **Workshop.** Set a claim, face open ground and build a first workbench by hand using 10 wood. Craft batches, recycle metal blocks and carry repair kits. Maré helps underwater mining. Ressonância follows connected ore until the tool wears out or the inventory stack fills.
- **Sound.** 39 cues, eight environmental loops and a theme. Footsteps and block impacts follow the surface. Time of day, depth, nearby fire and waterfalls change the mix.

- **Endless world.** A handmade 1024×1024 continent with seven biomes (forest, swamp, desert, ice, darkness, sacred land and volcano) sits at the center. Beyond it, chunks are generated from the seed as you walk.
- **Three great landmarks.** The human city of Valdória, the demon castle Bastilha do Abismo, and the celestial Santuário de Elísia, plus smaller random structures along the way.
- **20 races and 30 classes.** Each class has its own weapon, attack combo, mechanic, two gifts and an ultimate. A fourth gift belongs to your soul and only comes from the birth roll.
- **Souls-style combat.** Directional dodges, lock-on, telegraphed attacks, and separate stamina and mana.
- **Valdória settlements.** Eleven residents, five permanent gates, five trades and a delivery quest. Gates also offer one-way trips to the nearest example of each regional structure within 550 blocks. New worlds include seven types of regional structure. Existing map-v4 worlds keep the earlier terrain layout.
- **Monster progression.** Ranks from F to SSS+ unlock attacks and traits. Levels 1 to 10 determine strength within a rank. Find recorded rivals under **Caçadas** and defeat them for trophies.
- **Caves, mining and forging.** Twelve cave layers down to Y −224, twenty ores, eight tool tiers, smelting and a weapon for every class.
- **Building.** 44 blocks with relief textures, from granite and slate to glass, tiles and lanterns. Place and remove them in any open area, and claim land that only you can change.
- **Digging.** Blocks crack before they come loose, harder rock takes longer, and sand and gravel fall when nothing holds them. Loose ores sit deeper as they get rarer, and some rocks hide amethyst geodes. Digging slows down underwater and in mid-air.
- **Tool wear and charms.** Tools wear out and are repaired with their own metal. An enchanting table adds speed, sturdiness or extra ore to tools, and damage, attack speed or life steal to weapons. Higher levels need bookshelves around the table.
- **Your own portals.** Close an obsidian frame around a gap 2 to 21 blocks wide and 3 to 21 tall. Stand in it for 1.5 seconds. Matching colors identify two-way links. A single portal leads to the campfire.
- **Safe light.** Monsters do not spawn near lanterns and other light blocks you place.
- **Living scenery.** Day and night, clouds, fog, light that goes around walls, and water you can swim and dive in. Springs pour down cliffs and cave ceilings, currents push you, and holding jump climbs a waterfall. You can also carry water in buckets and pour it on dry ground. The moon goes through its phases, and full moon nights are brighter.
- **Adapts to the device.** Touch or keyboard controls are detected automatically, and four quality levels adjust themselves to the frame rate.

## Screenshots

| | |
|---|---|
| ![The starting campfire](docs/images/campfire.jpg) The campfire where every soul is born | ![Character creation screen](docs/images/character-creation.jpg) Character creation, on a phone |
| ![Demon castle at night](docs/images/abyss-bastion.jpg) Bastilha do Abismo | ![Celestial sanctuary](docs/images/elysia-sanctuary.jpg) Santuário de Elísia |
| ![Forest boss](docs/images/boss-forest.jpg) Carvorn, the forest boss | ![Volcano boss](docs/images/boss-volcano.jpg) Ignarok, the volcano boss |
| ![Wall with some of the building blocks](docs/images/blocks.jpg) Some of the 44 building blocks | ![Waterfall running down a hillside](docs/images/waterfall.jpg) A spring running down to a lake |
| ![Sacred land boss](docs/images/boss-sacred.jpg) Seraphel, the sacred land boss | ![Ice boss](docs/images/boss-ice.jpg) Hroldar, the ice boss |

## Getting started

Use [Node.js](https://nodejs.org) 24 for development and tests.

```bash
git clone https://github.com/joseomagodoads-bot/nascente.git
cd nascente
npm install
npm run dev
```

Then open `http://localhost:8080`. To play on a phone, open the "Network" address printed in the terminal while the phone is on the same Wi-Fi.

Use `npm install` rather than `npm ci`, because the lockfile is currently out of sync.

### Windows app

The `desktop/` folder packages the game as an offline Windows app with an installer:

```bash
cd desktop
npm install
npm run windows
```

The installer is written to `desktop/saida/`. On Linux this step needs Wine.

## Controls

### Keyboard and mouse

| Input | Action |
|---|---|
| `W` `A` `S` `D` | Move |
| Mouse | Look around |
| Left click | In combat, tap to attack or hold for 0.38 seconds and release for a heavy attack |
| Right click or `R` | Lock on to a target in combat |
| `Shift` | Dodge (hold to run) |
| `Space` | Jump (hold to swim up) |
| `C` | Dive in water or open crafting on land |
| `Z` | Eat or drink to heal |
| `1` `2` `3` | Use gifts |
| `4` | Ultimate |
| `F` | Attack or harvest in combat, switch cameras while building |
| `V` | Talk to a resident or activate a gate |
| Middle click or `B` | Enter or leave build mode |
| Hold the mouse wheel | Free the cursor to use the inventory and item bar |
| `E` or `I` | Open or close the inventory |
| `N` | Map |
| `M` | Menu |
| `H` | Show or hide controls for the current mode |
| Mouse wheel | Select a material in build mode or zoom in combat |

Building starts in first person. Press `F` to switch cameras. Hold `Shift` to stop at ledges while walking. Hold the left button to dig. Right-click to place a block. Holding the right button repeats placement, including under your feet when looking down.

Scroll or press `1` to `9` to select a material. Use Page Up and Page Down to switch pages. Hold `Ctrl` and click the wheel to select a block you already carry. Press `U` for water or `L` for lava.

### Touch

| Input | Action |
|---|---|
| Four directional buttons | Hold one to move, press two adjacent arrows or slide between them to move diagonally |
| Double tap the same arrow | Dodge in combat or toggle safe walking in build mode. With wings in combat, double-tap forward to take off |
| Hold the dodge button while moving | Sprint |
| Drag anywhere on the screen | Turn the camera |
| Orange button | Tap to attack, hold and release to charge, or hold to harvest a resource |
| Crosshair button | Lock on, or center the camera |
| Hammer button | Build mode |
| Tap a face in build mode | Place the selected block |
| Hold a block in build mode | Break blocks continuously until you release |

Sensitivity, inverted look, control type and graphics quality are in the menu.

## Project structure

The game lives in `src/game/`:

| Files | Responsibility |
|---|---|
| `engine.ts` | Main loop, player, camera and input |
| `world.ts`, `structures.ts`, `blocks.ts` | Terrain, biomes, caves, landmarks and materials |
| `forge.ts`, `forge.worker.ts`, `mesher.ts`, `terrain.ts` | Building chunk meshes in a worker and drawing them |
| `atmosphere.ts`, `water.ts`, `flow.ts`, `swim.ts` | Sky, time of day, water, currents and swimming |
| `races.ts`, `classes.ts`, `looks.ts` | Character data |
| `hero.ts`, `hero-body.ts`, `weapons.ts`, `clips*.ts` | Character models and animations |
| `combat.ts`, `arts.ts`, `vfx.ts` | Combat rules, lasting attacks and effects |
| `hunts/` | Regional models, encounter rules, timed attacks and warnings |
| `seed.ts`, `seed-map.tsx`, `save.ts` | World selection, terrain preview, migration and local archives |
| `crossroads*.ts*`, `travelers-view.ts` | NPCs, trade, travel and quest state |
| `bestiary.ts`, `horde.ts`, `monster-*.ts` | Monster and boss data, AI, bodies and poses |
| `gear.ts`, `mining.ts`, `works.ts`, `rules.ts` | Items, mining, crafting and land protection |
| `quality.ts`, `pace.ts` | Graphics levels and automatic adjustment |
| `ui.tsx`, `gate.tsx`, `options.tsx`, `desk-hud.tsx`, `birth.tsx` | Interface |
| `audio.ts`, `sound/` | Sound cues, music, ambience and Web Audio mixing |

The [Portuguese README](README.pt-BR.md) has deeper notes for anyone changing the code. Comments in the source are also in Portuguese.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 8080 |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test:game` | Game tests, including save migration, combat, travel and procedural terrain |
| `npm run offline` | Rebuild `Nascente.html` with fonts, game and worker embedded |
| `node scripts/medir-nascente.mjs` | Compare terrain generation, retained chunks and portal arrivals |
| `npm test` | Workspace tests, including platform integrations that may require files outside this repository |

## Built with

[Three.js](https://threejs.org), [React](https://react.dev), [TypeScript](https://www.typescriptlang.org), [TanStack Start](https://tanstack.com/start), [Tailwind CSS](https://tailwindcss.com) and [Vite](https://vite.dev).
