import assert from "node:assert/strict";
import test from "node:test";
import { christmasProfileValue, christmasUrl, isChristmasEnabled, saveChristmasChoice, shouldPromptForChristmas } from "../app/holiday.ts";
import { createNexoClient } from "../app/neon.ts";

test("Navidad se activa por defecto y admite desactivación explícita", () => {
  for (const value of [undefined, "", "  ", "true", "1"]) assert.equal(isChristmasEnabled(value), true);
  for (const value of ["false", " False ", "0", "OFF", "no"]) assert.equal(isChristmasEnabled(value), false);
});

test("admite enlaces web, conserva parámetros y añade https si falta", () => {
  assert.equal(christmasUrl("abeto.app/a/mi-arbol"), "https://abeto.app/a/mi-arbol");
  assert.equal(christmasUrl("  ejemplo.com/árbol  "), "https://ejemplo.com/%C3%A1rbol");
  assert.equal(christmasUrl("http://example.org/lista?a=1&b=2#star"), "http://example.org/lista?a=1&b=2#star");
  assert.equal(christmasUrl("https://example.org?para=@ana"), "https://example.org/?para=@ana");
});

test("rechaza enlaces no navegables, con credenciales o demasiado largos", () => {
  for (const input of [
    null, "", " ", "texto", "a b.com", "javascript:alert(1)", "data:text/html,prueba",
    "ftp://example.org", "https:///example.org", "https://no:clave@example.org",
    "https://example.org\\@other.org", "https://example.org/" + "ü".repeat(500),
  ]) assert.equal(christmasUrl(input), null);
});

function fixture(t, hidden = false) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const request = new Request(url, init);
    requests.push(request);
    if (request.method === "GET") return Response.json(hidden ? [{ hide_christmas_prompt: true }] : []);
    if (request.method === "POST") hidden = (await request.clone().json()).hide_christmas_prompt;
    return Response.json({ id: "me" });
  });
  return { requests, client: createNexoClient("https://example.invalid/rest/v1", async () => "session") };
}

test("fuera de temporada, editar un perfil no valida ni sobrescribe el enlace de Navidad", async (t) => {
  const { requests, client } = fixture(t);
  for (const input of [null, "", "enlace anterior", "https://abeto.app/a/mi-arbol"]) {
    const draft = { full_name: "Ana", christmas_url: input };
    await client.from("profiles").upsert({ ...draft, christmas_url: christmasProfileValue(false, input) });
    assert.deepEqual(await requests.at(-1).json(), { full_name: "Ana" });
  }
  assert.equal(christmasProfileValue(true, ""), null);
  assert.equal(christmasProfileValue(true, "abeto.app/a/nuevo"), "https://abeto.app/a/nuevo");
  assert.throws(() => christmasProfileValue(true, "enlace inválido"), /enlace válido/);
});

test("omitir permite volver a mostrar el aviso sin escribir en Neon", async (t) => {
  const { requests, client } = fixture(t);
  assert.equal(await shouldPromptForChristmas(client, "me", new AbortController().signal), true);
  assert.equal(new URL(requests[0].url).searchParams.get("profile_id"), "eq.me");
  await saveChristmasChoice(client, "me", null, false);
  assert.equal(requests.length, 1);
  assert.equal(await shouldPromptForChristmas(client, "me", new AbortController().signal), true);
});

test("omitir con No volver a mostrar guarda la preferencia para las siguientes visitas", async (t) => {
  const { requests, client } = fixture(t);
  await saveChristmasChoice(client, "me", null, true);
  assert.equal(requests.length, 1);
  assert.equal(new URL(requests[0].url).pathname, "/rest/v1/profile_preferences");
  assert.deepEqual(await requests[0].json(), { profile_id: "me", hide_christmas_prompt: true });
  assert.equal(await shouldPromptForChristmas(client, "me", new AbortController().signal), false);
});

test("respeta la preferencia privada y permite añadir el enlace por separado", async (t) => {
  const { requests, client } = fixture(t, true);
  assert.equal(await shouldPromptForChristmas(client, "me", new AbortController().signal), false);
  await saveChristmasChoice(client, "me", "https://example.org/tree", false);
  assert.equal(requests.length, 2);
  const update = requests[1];
  assert.equal(update.method, "PATCH");
  assert.equal(new URL(update.url).searchParams.get("id"), "eq.me");
  assert.deepEqual(await update.json(), { christmas_url: "https://example.org/tree" });
});

test("un fallo de red evita el aviso y permite volver a intentar el guardado", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ message: "Unavailable" }, { status: 503 }));
  const client = createNexoClient("https://example.invalid/rest/v1", async () => "session");
  assert.equal(await shouldPromptForChristmas(client, "me", new AbortController().signal), false);
  await assert.rejects(saveChristmasChoice(client, "me", null, true), /preferencia/);
  await assert.rejects(saveChristmasChoice(client, "me", "https://example.org/tree", false), /enlace/);
});
