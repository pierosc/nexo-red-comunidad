import assert from "node:assert/strict";
import test from "node:test";
import {
  abetoTreeCode, christmasProfileValue, christmasUrl, hasTreeAccess, isChristmasEnabled,
  normalizeAccessCode, readTreeAccess, saveChristmasChoice, shouldPromptForChristmas, treeInputUrl,
} from "../app/holiday.ts";
import { createNexoClient } from "../app/neon.ts";

test("Navidad se activa por defecto y admite desactivación explícita", () => {
  for (const value of [undefined, "", "  ", "true", "1"]) assert.equal(isChristmasEnabled(value), true);
  for (const value of ["false", " False ", "0", "OFF", "no"]) assert.equal(isChristmasEnabled(value), false);
});

test("admite enlaces web, conserva parámetros y añade https si falta", () => {
  assert.equal(christmasUrl("abeto.app/a/Arb123"), "https://abeto.app/a/Arb123");
  assert.equal(christmasUrl("  ejemplo.com/árbol  "), "https://ejemplo.com/%C3%A1rbol");
  assert.equal(christmasUrl("http://example.org/lista?a=1&b=2#star"), "http://example.org/lista?a=1&b=2#star");
  assert.equal(christmasUrl("https://example.org?para=@ana"), "https://example.org/?para=@ana");
});

test("genera el enlace del árbol a partir del código o de un enlace de Abeto", () => {
  for (const input of [
    " Arb123 ", "abeto.app/a/Arb123", "http://WWW.ABETO.APP/a/Arb123/",
    "https://abeto.app/a/Arb123?origen=app#detalle",
  ]) {
    assert.equal(abetoTreeCode(input), "Arb123");
    assert.equal(treeInputUrl(input), "https://abeto.app/a/Arb123");
    assert.equal(christmasProfileValue(true, input), "https://abeto.app/a/Arb123");
  }
  assert.equal(treeInputUrl("123456"), "https://abeto.app/a/123456");
  assert.equal(treeInputUrl("abcdef"), "https://abeto.app/a/abcdef");
});

test("evita que el código de acceso llegue al enlace público", () => {
  for (const input of [
    "TEST-A123", "TESTA123", "12345678", "abeto.app/a/TEST-A123", "abeto.app/a/TESTA123",
    "https://example.org/a/TEST-A123", "https://example.org/tree?code=TESTA123", "https://example.org/#TEST%2DA123",
    "https://example.org/a/testa123", "https://example.org/#test-a123",
  ]) {
    assert.equal(abetoTreeCode(input), null);
    assert.equal(treeInputUrl(input), null);
    assert.throws(() => christmasProfileValue(true, input), /código del árbol/);
  }
  assert.equal(treeInputUrl("abeto.app/a/Arb123?key=TEST-A123#TESTA123"), "https://abeto.app/a/Arb123");
});

test("los enlaces de otros servicios no proporcionan código de Abeto", () => {
  for (const url of [
    "https://example.org/a/Arb123", "https://abeto.app.example.org/a/Arb123", "http://example.org/lista?a=1#star",
    "https://example.org/wishlist?campaign=navidad",
  ]) {
    assert.equal(abetoTreeCode(url), null);
    assert.equal(treeInputUrl(url), url);
  }
});

test("solo admite rutas de árbol y códigos públicos válidos de Abeto", () => {
  for (const input of [
    null, "", "12345", "1234567", "Arb-12", "árbol1", "abeto.app", "https://abeto.app/",
    "https://abeto.app/a/abcde", "abeto.app/b/Arb123", "abeto.app/a/Arb123/extra",
    "abeto.app:8080/a/Arb123", "sub.abeto.app/a/Arb123", "https://x@abeto.app/a/Arb123",
  ]) {
    assert.equal(abetoTreeCode(input), null);
    assert.equal(treeInputUrl(input), null);
  }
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
  for (const input of [null, "", "enlace anterior", "https://abeto.app/a/Arb123"]) {
    const draft = { full_name: "Ana", christmas_url: input };
    await client.from("profiles").upsert({ ...draft, christmas_url: christmasProfileValue(false, input) });
    assert.deepEqual(await requests.at(-1).json(), { full_name: "Ana" });
  }
  assert.equal(christmasProfileValue(true, ""), null);
  assert.equal(christmasProfileValue(true, "abeto.app/a/nuevo1"), "https://abeto.app/a/nuevo1");
  assert.throws(() => christmasProfileValue(true, "enlace inválido"), /6 caracteres del código del árbol/);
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

function accessFixture(t, ...responses) {
  const calls = [];
  const endpoint = "https://example.invalid/rest/v1";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const request = new Request(url, init);
    calls.push({ method: request.method, url: request.url, body: request.body ? await request.json() : null });
    return responses.shift();
  });
  return { calls, client: createNexoClient(endpoint, async () => "session") };
}

function rpc(name, body) {
  return { method: "POST", url: "https://example.invalid/rest/v1/rpc/" + name, body };
}

test("el acceso admite dos grupos de cuatro caracteres y nunca el código público de seis", () => {
  for (const value of ["TEST-A123", "testa123", "  TesT-a123  "]) {
    assert.equal(normalizeAccessCode(value), "TEST-A123");
  }
  for (const value of ["", "Arb123", "TEST-A12", "TEST-A1234", "TES-TA123", "TEST A123", "TÉST-A123", "https://abeto.app/a/Arb123"]) {
    assert.equal(normalizeAccessCode(value), null);
  }
});

test("comprobar si hay acceso no solicita el secreto, que solo se pide al leerlo", async (t) => {
  const { client, calls } = accessFixture(t, Response.json(false), Response.json(true), Response.json("testa123"));
  const { signal } = new AbortController();
  assert.equal(await hasTreeAccess(client, "Arb123", signal), false);
  assert.equal(await hasTreeAccess(client, "Arb123", signal), true);
  const statusCall = rpc("my_christmas_access_status", { p_tree_code: "Arb123" });
  assert.deepEqual(calls, [statusCall, statusCall]);
  assert.equal(await readTreeAccess(client, "Arb123", signal), "TEST-A123");
  assert.deepEqual(calls, [statusCall, statusCall, rpc("read_my_christmas_access", { p_tree_code: "Arb123" })]);
});

test("guardar, conservar y quitar el acceso solo envía datos en el cuerpo de la operación privada", async (t) => {
  const { client, calls } = accessFixture(t, Response.json(true), Response.json(true), Response.json(true));
  const profileId = "id-que-no-debe-enviarse";
  await saveChristmasChoice(client, profileId, "abeto.app/a/Arb123?tracking=test", true, { value: "testa123" });
  await saveChristmasChoice(client, profileId, "Arb123", false);
  await saveChristmasChoice(client, profileId, "Arb123", false, { remove: true });
  const save = (code, remove, hide) => rpc("save_my_christmas_tree", {
    p_tree_code: "Arb123", p_access_code: code, p_remove_access: remove, p_hide_prompt: hide,
  });
  // La comparación completa descarta parámetros en la URL y escrituras adicionales en profiles.
  assert.deepEqual(calls, [save("TEST-A123", false, true), save(null, false, false), save(null, true, false)]);
});

test("un acceso inválido o sin árbol de Abeto no se envía al servidor ni al perfil compartido", async (t) => {
  const { client, calls } = accessFixture(t);
  for (const [url, access] of [
    [null, { value: "TEST-A123" }],
    ["https://example.org/tree", { value: "TEST-A123" }],
    ["https://example.org/tree", { remove: true }],
    ["TEST-A123", {}],
    ["https://abeto.app/a/TEST-A123", {}],
    ["Arb123", { value: "Arb123" }],
    ["Arb123", { value: "TEST-A123", remove: true }],
  ]) {
    await assert.rejects(saveChristmasChoice(client, "me", url, true, access), /código/);
  }
  assert.deepEqual(calls, []);
});

test("un fallo del servidor nunca muestra los códigos ni los detalles internos de Neon", async (t) => {
  const failure = () => Response.json({ message: "detalle interno TEST-A123", details: "TEST-A123" }, { status: 400 });
  const { client } = accessFixture(t, failure(), failure(), failure());
  const { signal } = new AbortController();
  const privateError = (error) => {
    assert.match(error.message, /^No pudimos/);
    assert.doesNotMatch(error.message, /TEST-A123|detalle interno/);
    return true;
  };
  await assert.rejects(hasTreeAccess(client, "Arb123", signal), privateError);
  await assert.rejects(readTreeAccess(client, "Arb123", signal), privateError);
  await assert.rejects(saveChristmasChoice(client, "me", "Arb123", false, { value: "TEST-A123" }), privateError);
});

test("si la función no está disponible se puede reintentar sin guardar el enlace por separado", async (t) => {
  const { client, calls } = accessFixture(t,
    Response.json({ code: "PGRST202", message: "detalle interno TEST-A123" }, { status: 404 }),
    Response.json(true),
  );
  const save = () => saveChristmasChoice(client, "me", "Arb123", true, { value: "TEST-A123" });
  await assert.rejects(save(), (error) => {
    assert.match(error.message, /servicio de Navidad/);
    assert.doesNotMatch(error.message, /TEST-A123|detalle interno/);
    return true;
  });
  assert.equal(calls.length, 1);
  await save();
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], calls[0]);
  assert.match(calls[0].url, /\/rpc\/save_my_christmas_tree$/);
});

test("el guardado distingue errores de sesión, permisos, formato, servidor y conexión", async (t) => {
  const failure = (status, code) => Response.json({ code, message: "detalle interno TEST-A123" }, { status });
  const { client } = accessFixture(t, failure(401, "PGRST301"), failure(403, "42501"),
    failure(400, "22023"), failure(503, "PGRST002"));
  for (const expected of [/sesión/, /perfil/, /6 caracteres/, /servicio de Navidad/]) {
    await assert.rejects(saveChristmasChoice(client, "me", "Arb123", false), expected);
  }
  const expired = createNexoClient("https://example.invalid/rest/v1", async () => null);
  await assert.rejects(saveChristmasChoice(expired, "me", "Arb123", false), /sesión/);
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  const offline = createNexoClient("https://example.invalid/rest/v1", async () => "session");
  await assert.rejects(saveChristmasChoice(offline, "me", "Arb123", false), /conexión/);
});

test("los resultados inesperados o una lectura cancelada no revelan códigos ni confirman el guardado", async (t) => {
  const { client } = accessFixture(t, Response.json("TEST-A123"), Response.json("Arb123"), Response.json("TEST-A123"), Response.json(false));
  const { signal } = new AbortController();
  await assert.rejects(hasTreeAccess(client, "Arb123", signal), /comprobar/);
  await assert.rejects(readTreeAccess(client, "Arb123", signal), /leer/);
  const cancel = new AbortController();
  const pending = readTreeAccess(client, "Arb123", cancel.signal);
  cancel.abort();
  await assert.rejects(pending, /leer/);
  await assert.rejects(saveChristmasChoice(client, "me", "Arb123", false, { value: "TEST-A123" }), /guardar/);
});
