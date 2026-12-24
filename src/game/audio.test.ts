import assert from "node:assert/strict";
import test from "node:test";
import { CUES } from "./sound/cues.ts";
import { loops, menuLevels, soundscape, surfaces } from "./sound/scene.ts";

test("efeitos cabem na gravação e têm margem entre os recortes", () => {
  let end = 0;
  for (const [start, duration] of Object.values(CUES)) {
    assert.ok(start > end && duration > 0);
    end = start + duration;
  }
  assert.ok(end <= 40.48);
  assert.equal(new Set(Object.values(loops).map(([id]) => id)).size, 8);
});

test("pisadas, batidas e quebras usam as gravações dos sete materiais", () => {
  assert.equal(Object.keys(surfaces).length, 7);
  for (const samples of Object.values(surfaces)) {
    for (const sound of samples) assert.ok(CUES[sound]);
    assert.notEqual(samples[1], samples[2]);
  }
  assert.notDeepEqual(surfaces.madeira, surfaces.pedra);
  assert.equal(surfaces.vidro[2], "glass");
});

test("o ambiente acompanha a hora, o bioma e a profundidade", () => {
  const day = soundscape("floresta", 12, 0, false, false, 0, 0);
  const night = soundscape("floresta", 2, 0, false, false, 0, 0);
  assert.ok(day.birds && !day.crickets);
  assert.ok(night.crickets && !night.birds);
  assert.ok(soundscape("gelo", 12, 0, false, false, 0, 0).wind);
  const cave = soundscape("floresta", 2, 2, false, false, 0, 0);
  assert.ok(cave.cave && !cave.crickets);
  const deep = soundscape("vulcao", 4, 1, true, false, 1, 1);
  assert.ok(deep.deep && !deep.cave && !deep.fire && !deep.water && !deep.falls);
});

test("cachoeira e fogueira respondem à distância e a pausa mantém a prévia do som", () => {
  const near = soundscape("deserto", 12, 0, false, false, 1, 1);
  const far = soundscape("deserto", 12, 0, false, false, 0.2, 0.2);
  const pause = soundscape("deserto", 12, 0, false, true, 0, 0);
  assert.ok(near.falls! > far.falls! && near.fire! > far.fire!);
  assert.ok(pause.wind && pause.theme! > far.theme!);
  assert.ok(menuLevels.theme && menuLevels.birds);
});
