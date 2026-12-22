import assert from "node:assert/strict";
import test from "node:test";
import { startMessagePolling } from "../app/messagePolling.ts";

function setup(t, poll, hidden = false) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const tab = Object.assign(new EventTarget(), { hidden });
  globalThis.document = tab;
  const stop = startMessagePolling(poll);
  t.after(() => {
    stop();
    delete globalThis.document;
  });
  return {
    stop,
    setHidden(value) {
      tab.hidden = value;
      tab.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

test("carga al abrir y sigue consultando cada cinco segundos después de un error", async (t) => {
  let calls = 0;
  const { stop } = setup(t, async () => {
    if (++calls === 1) throw new Error("Sin conexión");
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(calls, 1);
  t.mock.timers.tick(4999);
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
  const { setHidden } = setup(t, async () => { calls++; }, true);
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

test("evita solapes y cancela las peticiones al ocultar o desmontar", async (t) => {
  const requests = [];
  const { setHidden, stop } = setup(t, (signal) => {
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
  stop();
  assert.ok(requests[1].signal.aborted);
  requests[1].resolve();
  await Promise.resolve();
  setHidden(true);
  setHidden(false);
  t.mock.timers.tick(15000);
  assert.equal(requests.length, 2);
});
