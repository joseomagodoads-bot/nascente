# Nascente — Paths of Valdória

## V2.3 · Three seals and ten lairs

Ask Elsa in the castle, Ivo at the bastion and Sira at the sanctuary for clues. Follow the architecture to each hidden room. Press **V** or tap **Examinar relicário**. Each seal grants supplies once per world. All three grant four solar lanterns.

Use **Caçadas** at the campfire to fight a regional boss. Move sideways after the charge locks, jump over shockwaves and watch the starting edge of a sweeping beam. Azhgorath must land the chain to pull you. Ysmir leaves a delayed ice strike where you made noise. All ten world bosses and the seven regional hunt bosses have distinct second-phase patterns.

The five open arenas have a radius of 22 blocks. The bastion and sanctuary have radii of 16 and 18 blocks. Secret lairs reach 24. Fog marks the edge and the **Sair** button leaves a hunt. Existing saves keep their world version. Terrain around the arenas changes and previously placed blocks in the expanded lair protection zone can be reclaimed.

## Combat gallery

Open **Testar modelos 3D** to inspect the same models and animations used in the world. Drag to rotate.

- **Heróis** shows all 30 class poses, grips and accessories. Choose **Golpes** to try a combo.
- **Chefes** opens at `?modelos=1&aba=chefes`. Use **Ocultar efeitos** to inspect the moving parts and **Mostrar efeitos** to check blade trails, electrical arcs and fire at the jaws.
- **Criaturas** opens at `?modelos=1&aba=criaturas`. Pick one of 68 species and press **Atacar** repeatedly to cycle through its attacks.

Boss bodies have separate geometry for moving components such as feathers, tails, cloth, blades and armor. Run `node scripts/test-chefes.mjs` to validate mesh layers, skin weights, effects and resource disposal. The test samples each animation at 33 positions. Use the WebGL 2 gallery for visual checks of textures and lighting.

## The 17 bosses

Choose **Testar modelos 3D → Chefes** to rotate, zoom in and preview attacks without changing a save. The same articulated bodies appear in the seven biome lairs, three secret lairs and seven camp hunts. Seraphel wears a mask in phase one and a veil in phase two.

**[Download the game ZIP](https://github.com/joseomagodoads-bot/nascente/archive/refs/heads/main.zip)**. Extract it before opening `Nascente.html`. Keep the `offline` folder beside the file. To build one portable HTML instead, run `npm run offline`.

## V2.2.2 · Mouse building and buckets

Click the mouse wheel to toggle first-person building. Scroll to choose a solid block, such as **Terra**. Left click once to break one block. Hold the left mouse button or **X** to keep digging until you release it. The crosshair shows the material and progress for the current block. Right click places a block against the selected face. Look down at your feet and hold left to dig straight down or hold right to jump and build a tower one block at a time. Hold the wheel to free the cursor for the inventory and item bar. Click the scene to resume aiming.

On touchscreens tap **Construir**, then choose a solid block. Use **Cavar** and **Colocar** to dig and place at the crosshair. Hold **Cavar** to keep digging. Tap **Mais** for more actions. Use **Cavar ↓** to dig straight down or **Subir ↑** to jump and place a block under your feet. Hold to repeat. The **Y** value beside the biome shows your elevation.

Walk over dropped blocks, logs and ores to collect them once they land. Overflow goes into the saddlebags. If those are full too, the remaining items stay on the ground across saves.

Craft an iron bucket at the workbench with three iron bars. Scroll to **Água**. Right click water to fill one empty bucket and right click a dry spot to pour. Pouring water or using it in a recipe returns the bucket. Water carried over from earlier saves counts as filled buckets.

## V2.2 · Building and the Golden Threshold

Open **Blocos** on the title screen or add `?materiais=1` to the game URL. Search the atlas for the tool, recipe or depth of a material. Try **ferro**, **madeira celestial** and **fornalha**. Free aim follows the camera vertically. Release target lock before aiming at the sky.

At the camp workbench, use two stone and two wood to make a stone pickaxe. Mine copper to make the pickaxe that cuts iron. Select a tool in **Mochila** to keep it equipped. **Automático** switches among your tools when the material changes. Large trees take longer to fell.

Craft a furnace with eight stone and one wood, place it on open ground and use **Fabricar → Fundir** nearby. Collect completed batches before moving it. Plant wheat on tilled soil near water for the shortest growing time. The furnace and crops keep time while the game is closed.

The last cave layer opens onto a golden reflection of the landscape. There is no floor under the openings. Falling through kills the hero.

## All 30 classes in HD

Open **Testar modelos 3D** to rotate the 30 heroes, Lia and the Celestial without starting or changing a game. For custom saves, **Continuar em HD** uses a class preset for display only. Uncheck **Usar visual HD da classe** to see your custom appearance.

The 30 cast presets and 11 residents are built directly from their articulated 3D meshes. The game waits for geometry and texture data before creating each character. Entering the world reuses the same resource with an independent skeleton. Open **Elenco** and look for **Modelo HD**. The offline edition includes all 42 cast models, plus the 18 boss models. Selecting a class equips the associated HD model and race unless you opt to keep your current custom appearance. Height, build, frame and color changes keep the HD mesh. A different race, haircut, beard, mark, helmet or cape switches to the basic model. Select **Restaurar modelo HD e raça da classe** in **Aparência** to restore it. Run `node scripts/modelos.mjs` to export the animated GLBs with textures and equipment.

An open-world 3D action RPG that runs in the browser, on phones and computers. You are born with a random race, class, face and gifts, wake up next to a campfire, and walk into a world that never ends.

[Português](README.pt-BR.md)

[Game systems and remaining work, in Portuguese](docs/sistemas-262.md)

Open the extracted `Nascente.html` in Chrome or Edge with WebGL 2 enabled. No server or account is needed. The offline file, web app and Windows build use the same game code. The interface and dialogue are in Brazilian Portuguese.

![Nascente title art with the castle of Valdória at sunrise](src/game/valdoria.webp)

Open **Configurações → Som → Testar som**. Each press cycles through sword, pickaxe and portal cues. The first tap or key press enables browser audio. The title screen and pause menu share effects, ambience and music levels, saved on this device.

Three.js animates the cast meshes and generates the terrain, monsters and custom characters at runtime. Open **Entrar no mundo → Elenco** to try the 30 presets, then drag to rotate, toggle the face view or try **Classe → Golpes**. Saved heroes matching a preset and the 11 residents use the new geometry automatically.

Run `npm run offline` to embed the original textures. To reproduce the compact download on Node.js 24, run `npm install --no-save --package-lock=false sharp fzstd@0.1.1` and then `npm run offline -- --compact --parts`. This re-encodes JPEGs at the same resolution and packs the meshes together with lossless Zstandard compression. Both versions include all animations and work offline.

Run `node scripts/modelos.mjs` to export the 41 characters as GLB files in `Personagens/`. The export covers the heroes and residents. The Celestial is included in the game. The game adds surface patterns, physics and combat effects at runtime. Run `node scripts/test-elenco.mjs` to simulate delayed image decoding, cancellation, failure and retry, and verify that no procedural body is built for the cast. Use `node scripts/modelos.mjs --check --all` to validate every race and class pairing plus all 11 residents.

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
| Left click | Tap to attack; hold for 0.38 seconds and release for a heavy attack |
| Right click or `R` | Lock on to a target |
| `Shift` | Dodge (hold to run) |
| `Space` | Jump (hold to swim up) |
| `C` | Dive in water, or open crafting near a station or with a land claim |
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

Building starts in first person. Press `F` to switch cameras and hold `Shift` to stop at ledges while walking. Aim at a face and hold left click to dig or right click to place blocks. With a solid block selected, look straight down and hold right click to jump and build under your feet. You can also hold `J` to dig straight down or `R` to build straight up.

Scroll or press `1` to `9` to select a material. Use Page Up and Page Down to switch pages. Hold `Ctrl` and click the wheel to select the block at the crosshair if you have it. Select a material in the inventory to pin it to the first page. Pins persist when stacks run out.

The bar includes water and lava even when you have none. Each collection requires an empty bucket. Select water with `U` or lava with `L`, then right click a source to fill the bucket. Right click a dry spot to pour.

Select an item in the inventory to equip it. All classes can wear four armor pieces and an amulet. Your class determines the weapons you can wield and whether a shield can replace your amulet. Changing class returns incompatible equipment to the inventory. The pack holds 48 weapons and up to 400 units per material stack, with another 24 overflow stacks.

### Touch

| Input | Action |
|---|---|
| Stick, halfway / all the way | Walk / run |
| Double tap on the stick | Dodge |
| Hold the dodge button | Sprint |
| Drag anywhere on the screen | Turn the camera |
| Orange button | Tap to attack, hold and release to charge, or hold to harvest a resource |
| Crosshair button | Lock on, or center the camera |
| Hammer button | Build mode |
| Camera button | Switch views while building |
| **Copiar** | Select the block at the crosshair if you carry it |
| Hold **Borda** | Stop at the edge while walking |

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
