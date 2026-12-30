import assert from "node:assert/strict";
import test from "node:test";
import { DirectionInput, UP, DOWN, LEFT, RIGHT, direction, keysAt } from "./dpad.ts";

test("as setas correspondem às direções de WASD em qualquer tamanho", () => {
  for (const size of [105, 126, 138, 153]) {
    const bounds = { left: 8, top: 300, width: size, height: size };
    const hit = (x: number, y: number) => direction(keysAt(8 + x * size, 300 + y * size, bounds));
    assert.deepEqual(hit(0.5, 0.15), { x: 0, y: 1 });
    assert.deepEqual(hit(0.5, 0.85), { x: 0, y: -1 });
    assert.deepEqual(hit(0.15, 0.5), { x: -1, y: 0 });
    assert.deepEqual(hit(0.85, 0.5), { x: 1, y: 0 });
    assert.deepEqual(hit(0.5, 0.5), { x: 0, y: 0 });
    assert.deepEqual(hit(1.3, 0.5), { x: 0, y: 0 });
  }
});

test("deslizar entre as setas e segurar duas setas dão a mesma diagonal sem ganhar velocidade", () => {
  const input = new DirectionInput();
  for (const x of [LEFT, RIGHT]) {
    for (const y of [UP, DOWN]) {
      const corner = keysAt(x === LEFT ? 10 : 120, y === UP ? 10 : 120, {
        left: 0,
        top: 0,
        width: 138,
        height: 138,
      });
      input.press(10, x, 10);
      assert.equal(input.move(10, corner), true);
      assert.equal(input.keys, x | y);
      const move = direction(input.keys);
      assert.ok(Math.abs(Math.hypot(move.x, move.y) - 1) < 1e-9);
      input.move(10, x);
      assert.equal(input.press(22, y, 20), false);
      assert.deepEqual(direction(input.keys), move);
      input.release(22, 40, true);
      assert.equal(input.keys, x);
      input.release(10, 50);
      assert.equal(input.keys, 0);
    }
  }
});

test("dedos opostos se anulam, liberar um não solta os outros e reset ignora eventos antigos", () => {
  const input = new DirectionInput();
  input.press(1, LEFT, 20);
  input.press(2, LEFT, 40);
  input.press(3, RIGHT, 60);
  assert.deepEqual(direction(input.keys), { x: 0, y: 0 });
  input.release(2, 80);
  input.release(3, 100, true);
  assert.equal(input.keys, LEFT);
  input.reset();
  assert.equal(input.move(1, DOWN), false);
  assert.equal(input.release(1, 120), false);
  assert.equal(input.keys, 0);
  assert.equal(input.press(1, LEFT, 150), false);
});

test("somente toque duplo na mesma seta dispara a esquiva ou o passo seguro", () => {
  const input = new DirectionInput();
  assert.equal(input.press(1, UP, 0), false);
  input.release(1, 40);
  assert.equal(input.press(2, UP, 180), true);
  input.release(2, 210);
  assert.equal(input.press(3, UP, 260), false);
  input.release(3, 300);
  assert.equal(input.press(4, RIGHT, 320), false);
  input.release(4, 360, true);
  assert.equal(input.press(5, RIGHT, 400), false);
  input.release(5, 650);
  assert.equal(input.press(6, RIGHT, 700), false);
  input.move(6, RIGHT | UP);
  input.move(6, RIGHT);
  input.release(6, 760);
  assert.equal(input.press(7, RIGHT, 790), false);
  input.release(7, 800);
  assert.equal(input.press(8, RIGHT, 1200), false);
});
