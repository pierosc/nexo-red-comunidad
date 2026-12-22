import assert from "node:assert/strict";
import test from "node:test";
import { createNexoClient, loadMessages, mergeMessages } from "../app/neon.ts";

const api = "https://example.invalid/neondb/rest/v1";

test("cada petición a Neon usa la sesión vigente de Clerk", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push(new Request(url, init));
    return Response.json([]);
  });
  let token = "session-1";
  const client = createNexoClient(api, async () => token);
  const profile = { clerk_user_id: "user_test", full_name: "Perfil de prueba" };
  await client.from("profiles").upsert(profile, { onConflict: "clerk_user_id" }).select().single();
  token = "session-2";
  await client.rpc("post_community_message", {
    p_channel_type: "hobby", p_channel_key: "arte", p_body: "Hola",
  });
  const [save, post] = requests;
  assert.equal(save.method, "POST");
  assert.equal(new URL(save.url).searchParams.get("on_conflict"), "clerk_user_id");
  assert.equal(save.headers.get("authorization"), "Bearer session-1");
  assert.match(save.headers.get("prefer"), /resolution=merge-duplicates/);
  assert.deepEqual(await save.json(), profile);
  assert.equal(post.url, api + "/rpc/post_community_message");
  assert.equal(post.headers.get("authorization"), "Bearer session-2");
  assert.equal(post.headers.has("apikey"), false);
  token = null;
  const { error } = await client.from("profiles").select();
  assert.ok(error);
  assert.equal(requests.length, 2);
});

test("el chat solo vuelve a pedir los mensajes desde la última fecha recibida", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push(new Request(url, init));
    return Response.json([]);
  });
  const client = createNexoClient(api, async () => "session");
  const controller = new AbortController();
  const since = "2026-08-14T05:00:00.123456+00:00";
  await loadMessages(client, controller.signal);
  await loadMessages(client, controller.signal, since);
  const [first, next] = requests.map(({ url }) => new URL(url).searchParams);
  assert.equal(first.has("created_at"), false);
  assert.equal(first.get("limit"), "600");
  assert.equal(next.get("created_at"), "gte." + since);
  assert.equal(next.get("order"), "created_at.desc,id.desc");
  controller.abort();
  assert.ok(requests.every(({ signal }) => signal.aborted));
});

test("el chat conserva envíos simultáneos sin duplicados y limita el historial", () => {
  const message = (id) => ({ id, created_at: "2026-08-14T05:00:00Z" });
  const current = [message("a"), message("c")];
  assert.equal(mergeMessages(current, [message("c")]), current);
  assert.deepEqual(mergeMessages(current, [message("b"), message("a")]).map((m) => m.id), ["a", "b", "c"]);
  const history = Array.from({ length: 601 }, (_, i) => message(String(1000 + i)));
  assert.deepEqual(mergeMessages([], history), history.slice(1));
});
