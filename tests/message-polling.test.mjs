import assert from "node:assert/strict";
import test from "node:test";
import { startMessagePolling } from "../app/messagePolling.ts";

function setup(t, poll, { hidden = false, focused = true } = {}) {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const tab = Object.assign(new EventTarget(), { hidden, hasFocus: () => focused });
  const browser = new EventTarget();
  globalThis.document = tab;
  globalThis.window = browser;
  const stop = startMessagePolling(poll);
  t.after(() => {
    stop();
    delete globalThis.document;
    delete globalThis.window;
  });
  return {
    stop,
    setHidden(value) {
      tab.hidden = value;
      tab.dispatchEvent(new Event("visibilitychange"));
    },
    setFocused(value) {
      focused = value;
      browser.dispatchEvent(new Event(value ? "focus" : "blur"));
    },
  };
}

test("carga al abrir y sigue consultando cada 2,5 segundos después de un error", async (t) => {
  let calls = 0;
  const { stop } = setup(t, async () => {
    if (++calls === 1) throw new Error("Sin conexión");
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(calls, 1);
  t.mock.timers.tick(2499);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  assert.equal(calls, 2);
  await Promise.resolve();
  stop();
  t.mock.timers.tick(5000);
  assert.equal(calls, 2);
});

test("pausa el sondeo en segundo plano y consulta al volver", async (t) => {
  let calls = 0;
  const { setHidden } = setup(t, async () => { calls++; }, { hidden: true });
  await Promise.resolve();
  t.mock.timers.tick(15000);
  assert.equal(calls, 0);
  setHidden(false);
  assert.equal(calls, 1);
  await Promise.resolve();
  setHidden(true);
  t.mock.timers.tick(15000);
  assert.equal(calls, 1);
  setHidden(false);
  assert.equal(calls, 2);
});

test("el tiempo de red no se añade al intervalo entre consultas", async (t) => {
  let calls = 0;
  setup(t, async () => { calls++; });
  await Promise.resolve();
  t.mock.timers.tick(700);
  await Promise.resolve();
  t.mock.timers.tick(1799);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  assert.equal(calls, 2);
});

test("solo sondea si coinciden visibilidad y foco, sin repetir la consulta al activarse", async (t) => {
  let calls = 0;
  const { setHidden, setFocused } = setup(t, async () => { calls++; }, { focused: false });
  await Promise.resolve();
  t.mock.timers.tick(15000);
  assert.equal(calls, 0);
  setHidden(true);
  setFocused(true);
  assert.equal(calls, 0);
  setHidden(false);
  assert.equal(calls, 1);
  await Promise.resolve();
  setFocused(true);
  assert.equal(calls, 1);
  t.mock.timers.tick(2499);
  setFocused(false);
  t.mock.timers.tick(15000);
  assert.equal(calls, 1);
  setFocused(true);
  assert.equal(calls, 2);
});

test("evita solapes y cancela peticiones al ocultar, perder foco o desmontar", async (t) => {
  const requests = [];
  const { setHidden, setFocused, stop } = setup(t, (signal) => {
    const { promise, resolve } = Promise.withResolvers();
    requests.push({ signal, resolve });
    return promise;
  });
  await Promise.resolve();
  t.mock.timers.tick(5000);
  t.mock.timers.tick(15000);
  assert.equal(requests.length, 1);
  setHidden(true);
  assert.ok(requests[0].signal.aborted);
  setHidden(false);
  assert.equal(requests.length, 1);
  requests[0].resolve();
  await Promise.resolve();
  assert.equal(requests.length, 2);
  setFocused(false);
  assert.ok(requests[1].signal.aborted);
  setFocused(true);
  assert.equal(requests.length, 2);
  requests[1].resolve();
  await Promise.resolve();
  assert.equal(requests.length, 3);
  stop();
  assert.ok(requests[2].signal.aborted);
  requests[2].resolve();
  await Promise.resolve();
  setFocused(false);
  setFocused(true);
  setHidden(true);
  setHidden(false);
  t.mock.timers.tick(15000);
  assert.equal(requests.length, 3);
});

test("al desmontar antes del primer turno no inicia ninguna petición", async (t) => {
  let calls = 0;
  const { stop } = setup(t, async () => { calls++; });
  stop();
  await Promise.resolve();
  t.mock.timers.tick(15000);
  assert.equal(calls, 0);
});
