import assert from "node:assert/strict";
import { test } from "node:test";
import { Chorus, type Host, type Memory } from "./chorus.ts";
import { beamRange, CHORUS_HP, intercept } from "./chorus-fight.ts";

// Um quadro é sempre um passo do jogo. O relógio de fora continua avançando
// enquanto o Coro aguarda uma resposta ou o jogador está morto.
function scene(hz = 60, trial = true, memory: Memory = { cast: 3 }) {
  const hero = { x: 0, y: 93, z: 0, dead: false };
  const state = { blocked: false, airborne: false };
  const log: { at: number; kind: string; text: string; value: number }[] = [];
  let frame = 0;
  const record = (kind: string, text = "", value = 0) => {
    log.push({ at: frame / hz, kind, text, value });
  };
  const host: Host = {
    hero,
    yaw: () => 0,
    ground: () => 93,
    airborne: () => state.airborne,
    clear: () => !state.blocked,
    move(p, x, z) {
      p.x += x;
      p.z += z;
    },
    ready: () => true,
    dress: (i) => record("dress", "", i),
    panel: (key) => record("panel", key),
    line: (text, kind) => record(kind, text),
    cry: (_, part) => record("voice", "", part),
    cue: (key) => record(key),
    shove(x, z) {
      record("shove", "", z);
      hero.x += x;
      hero.z += z;
    },
    wound: (n, why) => record("wound", why, n),
    caught(why) {
      record("death", why);
      hero.dead = true;
    },
    disconnect: () => record("disconnect"),
  };
  const c = new Chorus(host, memory, trial);
  function step() {
    frame++;
    c.step(1 / hz);
  }
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds * hz); i++) step();
  }
  function until(predicate: () => boolean, limit = 10) {
    for (let i = 0; i < limit * hz && !predicate(); i++) step();
    assert.ok(predicate(), "Tempo esgotado no segundo " + frame / hz);
  }
  function events(kind: string) {
    return log.filter((e) => e.kind === kind);
  }
  return { hero, state, c, step, advance, until, events, hz, now: () => frame / hz };
}

for (const trial of [false, true]) {
  test("O Coro • sequência sem responder, " + (trial ? "ensaio" : "75 minutos"), () => {
    const s = scene(trial ? 60 : 15, trial);
    const times = trial
      ? [2.5, 7.5, 12, 17, 27, 49, 60, 67, 76, 85, 95]
      : [5, 15, 25, 30, 45, 50, 55, 60, 65, 70, 75].map((m) => m * 60);
    const chapters = [
      "rumor",
      "rumor",
      "rumor",
      "guest",
      "friend",
      "voice",
      "spam",
      "haunt",
      "haunt",
      "haunt",
      "chorus",
    ];
    if (!trial) s.c.skip("chorus");
    for (let i = 0; i < times.length; i++) {
      s.advance(times[i] - s.now() - 1 / s.hz);
      if (i === 0) assert.equal(s.c.canReply, false);
      if (i === 4) assert.equal(s.c.visible, true);
      if (i === 5) assert.equal(s.events("voice").length, 0);
      if (i === 10) assert.equal(s.c.fight, undefined);
      s.step();
      assert.equal(s.c.chapter, chapters[i]);
      if (i < 5) assert.equal(s.c.name, s.c.names[i]);
    }
    assert.deepEqual(
      s.events("dress").map((e) => e.at),
      times.slice(0, 5),
    );
    assert.equal(new Set(s.c.names.slice(0, 5)).size, 5);
    assert.equal(s.events("fala").filter((e) => e.at >= times[3] && e.at < times[4]).length, 0);
    const speech = s.events("fala").filter((e) => e.at >= times[4] && e.at < times[5]);
    assert.equal(speech.length, 3);
    assert.match(speech[1].text, /sem querer/);
    assert.match(speech[2].text, /jogar junto/);
    assert.equal(s.events("voice")[0].at, times[5]);
    const spam = s.events("fala").filter((e) => e.at >= times[5]);
    assert.equal(spam[0].at, times[6]);
    assert.equal(spam.length, 8);
    assert.ok(spam.at(-1)!.at - spam[0].at < 5);
    assert.deepEqual(
      s.events("panel").map((e) => e.text),
      ["mochila", "map", "mochila", "map", "mochila", "map"],
    );
    let intensity = 0;
    for (const t of times.slice(7, 10)) {
      const motion = s
        .events("shove")
        .filter((e) => e.at >= t && e.at < t + 2)
        .map((e) => e.value);
      assert.ok(Math.min(...motion) < 0 && Math.max(...motion) > intensity);
      intensity = Math.max(...motion);
      const panels = s.events("panel").filter((e) => e.at >= t && e.at < t + 6);
      assert.ok(Math.abs(panels[0].at - t - 1.85) <= 1 / s.hz);
      assert.ok(Math.abs(panels[1].at - t - 4.25) <= 1 / s.hz);
    }
    assert.equal(s.events("rise").length, 1);
    assert.equal(s.c.canReply, false);
    assert.equal(s.hero.dead, false);
  });
}

test("O Coro • recusa com acento interrompe o convite e não convoca o visitante", () => {
  const s = scene();
  s.c.skip("friend");
  s.advance(3);
  assert.equal(s.c.reply("   "), false);
  assert.ok(s.c.reply("Não, eu jogo sozinho."));
  assert.equal(s.c.reply("sim"), false);
  s.advance(5);
  assert.match(s.events("fala").at(-1)!.text, /foi mal/);
  assert.equal(s.c.visible, false);
  s.until(() => s.c.speaking, 17);
  assert.equal(s.events("death").length, 0);
});

for (const follow of [false, true]) {
  test(
    "O Coro • convite, digitação, dois saltos e " + (follow ? "perseguição fatal" : "recuo em voo"),
    () => {
      const s = scene();
      s.state.airborne = !follow;
      if (!follow) s.hero.y += 50;
      s.c.skip("friend");
      s.advance(7);
      assert.ok(s.c.reply("cadê você?"));
      s.advance(1.1);
      assert.equal(s.c.typing, s.c.name);
      assert.equal(s.c.visible, false);
      s.until(() => s.c.visible);
      assert.ok(s.c.actor.z > s.hero.z);
      assert.equal(s.c.actor.y, s.hero.y);
      let hops = 0;
      const start = s.now();
      while (s.c.actor.speed === 0 && s.now() - start < 7) {
        const wasHigh = s.c.jump > 0.35;
        s.step();
        if (!wasHigh && s.c.jump > 0.35) hops++;
        if (s.c.typing) assert.equal(s.c.actor.speed, 0);
      }
      assert.equal(hops, 2);
      assert.match(s.events("fala").at(-2)!.text, /olha pra trás/);
      assert.match(s.events("fala").at(-1)!.text, /me segue/);
      assert.ok(s.c.actor.speed > 0);
      for (let i = 0; i < s.hz * 5; i++) {
        const dx = s.c.actor.x - s.hero.x,
          dz = s.c.actor.z - s.hero.z;
        const ratio = (follow ? 5 : -5) / s.hz / Math.max(0.1, Math.hypot(dx, dz));
        s.hero.x += dx * ratio;
        s.hero.z += dz * ratio;
        s.step();
      }
      if (follow) {
        assert.equal(s.events("death").length, 1);
        assert.ok(s.events("death")[0].text.includes(s.c.names[4]));
        assert.equal(s.events("disconnect").length, 0);
        assert.equal(s.c.ended, true);
      } else {
        s.until(() => s.c.speaking, 40);
        assert.equal(s.hero.dead, false);
      }
    },
  );
}

test("O Coro • seguir o chamado até a fonte faz cair na armadilha", () => {
  const s = scene();
  s.c.skip("voice");
  s.step();
  const source = { ...s.c.source };
  assert.ok(s.c.reply("onde você tá?"));
  s.advance(4);
  assert.match(s.events("fala").at(-1)!.text, /voz/);
  assert.equal(s.events("voice").length, 2);
  Object.assign(s.hero, source, { y: source.y + 5 });
  s.advance(2);
  assert.equal(s.c.canReply, true);
  s.hero.y = source.y;
  s.advance(2);
  assert.equal(s.events("death").length, 1);
});

test("O Coro • retoma só a cena atual com os mesmos nomes e sem gravar a conversa", () => {
  const a = scene(15, false, { seconds: 2700, cast: 14 });
  a.advance(7);
  a.c.reply("quem é você?");
  const memory = JSON.parse(JSON.stringify(a.c.memory));
  assert.deepEqual(Object.keys(memory).sort(), ["cast", "seconds"]);
  const s = scene(15, false, memory);
  s.step();
  assert.deepEqual(s.c.names, a.c.names);
  assert.equal(s.c.name, a.c.name);
  assert.deepEqual(
    s.events("dress").map((e) => e.value),
    [4],
  );
  const t = s.c.seconds;
  s.hero.dead = true;
  s.advance(60);
  assert.equal(s.c.seconds, t);
});

test("O Coro • retomar o spam não cria uma armadilha na origem do mundo", () => {
  const s = scene(15, false, { seconds: 3310, cast: 12 });
  s.hero.y = 0;
  s.state.airborne = true;
  s.advance(3);
  assert.equal(s.c.chapter, "spam");
  assert.ok(Math.hypot(s.c.source.x, s.c.source.z) > 3.2);
  assert.equal(s.hero.dead, false);
});

test("O Coro • feixe finito, colisão do corpo, dos ombros e do modelo girado", () => {
  const o = { x: 0, y: 0, z: 0 },
    t = { ...o, z: 10 };
  assert.equal(beamRange(o, t, { x: 3, y: 4, z: 5 }), 5);
  assert.equal(beamRange(o, t, { ...o, z: 17 }), 7);
  assert.equal(beamRange(o, t, { ...o, z: -3 }), 3);
  assert.equal(beamRange(o, o, t), 10);
  const d = { x: 0, y: 0, z: -1 };
  assert.equal(intercept({ x: 0, y: 2, z: 100 }, d, o, 0, 0), Infinity);
  assert.equal(intercept({ x: 29, y: 2, z: 100 }, d, o, 0, 1), Infinity);
  assert.ok(Math.abs(intercept({ x: 0, y: 2, z: 100 }, d, o, 0, 1) - 86) < 1e-6);
  assert.ok(Math.abs(intercept({ x: 19, y: 6, z: 100 }, d, o, 0, 1) - 91) < 1e-6);
  assert.ok(
    Math.abs(intercept({ x: 100, y: 2, z: 0 }, { x: -1, y: 0, z: 0 }, o, Math.PI / 2, 1) - 86) <
      1e-6,
  );
});

function hunt(hz: number, trial = true) {
  const s = scene(hz, trial, { cast: 7, seconds: trial ? 95 : 4500 });
  s.step();
  const f = s.c.fight!;
  assert.ok(f);
  return { ...s, f };
}

test("O Coro • não morre sob rajadas, recupera vida e reage aos tiros", () => {
  const { f, advance } = hunt(60);
  assert.equal(f.strike(800), 0);
  advance(7);
  assert.equal(f.strike(Infinity), 0);
  assert.equal(f.strike(-1), 0);
  assert.equal(f.hp, CHORUS_HP);
  for (let i = 0; i < 1001; i++) f.strike(1e9);
  assert.equal(f.hp, 1);
  assert.ok(f.anger > 0);
  assert.equal(f.done, false);
  advance(1);
  assert.ok(f.hp > 1);
});

for (const hz of [15, 60]) {
  for (const mode of ["atingido", "esquiva", "cobertura"]) {
    test("O Coro • laser, selo e fios a " + hz + " Hz, " + mode, () => {
      const s = hunt(hz);
      s.advance(5);
      assert.equal(s.f.anger, 0);
      s.hero.z += 20;
      s.state.blocked = mode === "cobertura";
      let index = 0;
      for (const [spell, inside, outside] of [
        ["laser", 1.3, 1.7],
        ["seal", 4.9, 5.1],
        ["grip", 5.9, 6.1],
      ] as const) {
        s.until(() => s.f.spell === spell);
        const target = { ...s.f.target },
          start = s.now();
        assert.ok(s.f.warning);
        s.hero.x += mode === "esquiva" ? outside : inside;
        s.until(() => s.events("fire").length > index);
        assert.ok(Math.abs(s.now() - start - [1.8, 2.3, 1.6][index]) <= 1 / hz + 1e-6);
        assert.deepEqual(s.f.target, target);
        assert.equal(s.f.warning, "");
        s.until(() => !s.f.spell);
        index++;
      }
      assert.equal(s.events("fire").length, 3);
      assert.deepEqual(
        s.events("wound").map((e) => e.value),
        mode === "atingido" ? [0.38, 0.48] : [],
      );
      const pull = s.events("shove").reduce((n, e) => n - e.value, 0);
      if (mode === "atingido") assert.ok(pull > 7.5 && pull < 9.5);
      else assert.equal(pull, 0);
    });
  }
  test("O Coro • contato mata somente depois da aparição a " + hz + " Hz", () => {
    const s = hunt(hz);
    Object.assign(s.hero, s.f.center);
    s.advance(3);
    assert.equal(s.hero.dead, false);
    s.advance(4);
    assert.equal(s.hero.dead, true);
    assert.equal(s.events("death").length, 1);
    assert.equal(s.events("disconnect").length, 0);
  });
  test("O Coro • sobrevivente sai vivo uma só vez a " + hz + " Hz", () => {
    const s = hunt(hz, false);
    s.state.blocked = true;
    s.advance(22);
    while (s.now() < 85 && !s.f.final) {
      s.hero.z += 1.35 / hz;
      s.step();
    }
    assert.ok(s.f.final > 0);
    assert.ok(s.f.chaos > 0.8);
    assert.equal(s.events("saiu").length, 1);
    assert.equal(s.events("disconnect").length, 0);
    s.advance(15);
    assert.equal(s.events("disconnect").length, 1);
    assert.ok(Math.abs(s.events("disconnect")[0].at - 83) < 0.2);
    assert.equal(s.hero.dead, false);
    assert.equal(s.events("death").length, 0);
    assert.deepEqual(s.c.memory, { seconds: 0 });
    assert.equal(s.c.ended, true);
  });
}
