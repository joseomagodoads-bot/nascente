import type { WebGLRenderer } from "three";
import { gameAudio } from "./audio";
import { ENTRANCE_TIME, soundEvents, type Entrance } from "./entrance-list";
import { createEntrance } from "./entrance-scene";

type Options = {
  low: boolean;
  steady: boolean;
  ready?: () => void;
  frame?: (progress: number) => void;
  complete: (failed: boolean) => void;
};

// Both the gallery and an encounter use this clock. Nothing in the mini-scene
// owns a Mob, a world timer, collision state or the real boss's skeleton.
export function screenEntrance(renderer: WebGLRenderer, s: Entrance, options: Options) {
  let film: Awaited<ReturnType<typeof createEntrance>> | undefined;
  let closed = false;
  let paused = false;
  let time = 0,
    next = 0,
    last = 0,
    request = 0;
  const stops: (() => void)[] = [];
  const events = soundEvents(s);
  const play = gameAudio.cinematic();
  const clear = () => {
    for (const stop of stops.splice(0)) stop();
  };
  const dispose = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    cancelAnimationFrame(request);
    clear();
    film?.dispose();
    film = undefined;
  };
  const finish = (failed: boolean) => {
    if (closed) return;
    dispose();
    options.complete(failed);
  };
  const timeout = window.setTimeout(() => finish(true), 12000);
  const fail = (err: unknown) => {
    if (!closed) console.warn("Falha na abertura de " + s.name, err);
    finish(true);
  };
  function tick(now: number) {
    if (closed || !film) return;
    if (paused || document.hidden) {
      last = 0;
    } else {
      // Allow a slow phone to hit the same cues once, even across a long frame.
      if (last) time += Math.max(0, Math.min(0.35, (now - last) / 1000));
      last = now;
      if (time >= ENTRANCE_TIME) return finish(false);
      try {
        film.draw(time);
        while (next < events.length && events[next][0] <= time) {
          const [, cue, gain, pitch] = events[next++];
          const stop = play(cue, gain, pitch, 0);
          if (stop) stops.push(stop);
        }
        options.frame?.(time / ENTRANCE_TIME);
      } catch (err) {
        return fail(err);
      }
    }
    request = requestAnimationFrame(tick);
  }
  createEntrance(renderer, s, options.low, options.steady)
    .then((scene) => {
      if (closed) {
        scene.dispose();
        return;
      }
      film = scene;
      clearTimeout(timeout);
      film.draw(0);
      options.ready?.();
      request = requestAnimationFrame(tick);
    })
    .catch(fail);
  return {
    dispose,
    pause(value: boolean) {
      paused = value;
      if (value) clear();
    },
  };
}

export function encounter(
  renderer: WebGLRenderer,
  entry: Entrance,
  low: boolean,
  steady: boolean,
  done: (ok: boolean) => void,
) {
  const canvas = renderer.domElement;
  const stage = canvas.parentElement!;
  const skip = document.createElement("button");
  skip.type = "button";
  skip.className = "nv-skip-intro";
  skip.textContent =
    document.pointerLockElement === canvas ? "Espaço para pular" : "Pular abertura";
  stage.setAttribute("data-intro", "loading");
  stage.appendChild(skip);
  const events = new AbortController();
  const opts = { capture: true, signal: events.signal };
  let closed = false;
  function end(notify: boolean, ok: boolean) {
    if (closed) return;
    closed = true;
    events.abort();
    skip.remove();
    stage.removeAttribute("data-intro");
    handle.dispose();
    if (notify) done(ok);
  }
  const handle = screenEntrance(renderer, entry, {
    low,
    steady,
    ready: () => stage.setAttribute("data-intro", "playing"),
    complete: (failed) => end(true, !failed),
  });
  const stop = (e: Event) => {
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      stop(e);
      if (!e.repeat && ["Space", "Escape", "Enter"].includes(e.code)) end(true, true);
    },
    opts,
  );
  window.addEventListener("keyup", stop, opts);
  window.addEventListener("wheel", stop, { ...opts, passive: false });
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === skip) return;
      stop(e);
    },
    opts,
  );
  for (const kind of ["mousedown", "pointermove", "touchstart"])
    window.addEventListener(
      kind,
      (e) => {
        if (e.target !== skip) stop(e);
      },
      { ...opts, passive: false },
    );
  window.addEventListener(
    "click",
    (e) => {
      if (document.pointerLockElement === canvas && e.button === 0) {
        stop(e);
        end(true, true);
      }
    },
    opts,
  );
  skip.addEventListener(
    "click",
    (e) => {
      stop(e);
      end(true, true);
    },
    opts,
  );
  document.addEventListener(
    "pointerlockchange",
    () => {
      skip.textContent =
        document.pointerLockElement === canvas ? "Espaço para pular" : "Pular abertura";
    },
    opts,
  );
  return () => end(false, false);
}
