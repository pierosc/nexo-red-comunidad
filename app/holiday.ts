import type { NexoClient } from "./neon";

export function isChristmasEnabled(value?: string) {
  return !["false", "0", "off", "no"].includes((value ?? "").trim().toLowerCase());
}

export const christmasUrlError = "Escribe los 6 caracteres del código del árbol. El código de acceso es privado.";

export function christmasUrl(input?: string | null) {
  const value = input?.trim();
  if (!value || /[\s\\\p{Cc}]/u.test(value)) return null;
  const candidate = /^https?:\/\//i.test(value) ? value : "https://" + value;
  // Evita que el navegador interprete credenciales o corrija un protocolo inválido.
  const authority = candidate.split(/[/?#]/)[2];
  if (!authority || authority.includes("@")) return null;
  try {
    const url = new URL(candidate);
    if (!/^[a-z0-9_-]+(\.[a-z0-9_-]+)+\.?$/i.test(url.hostname)) return null;
    if (url.username || url.password || url.href.length > 2048) return null;
    return url.href;
  } catch {
    return null;
  }
}

const treePrefix = "https://abeto.app/a/";

export function treeInputUrl(input?: string | null): string | null {
  const value = input?.trim();
  if (!value) return null;
  if (/^[a-zA-Z0-9]{6}$/.test(value)) return treePrefix + value;
  // El navegador puede interpretar un número aislado como una dirección IPv4.
  if (!value.includes(".")) return null;

  const href = christmasUrl(value);
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.replace(/\.$/, "");
  if (host === "abeto.app" || host === "www.abeto.app") {
    const code = /^\/a\/([a-zA-Z0-9]{6})\/?$/.exec(url.pathname)?.[1];
    // Reconstruir desde el código público evita compartir parámetros y fragmentos.
    return code && !url.port ? treePrefix + code : null;
  }
  if (host.endsWith(".abeto.app")) return null;

  // En otros servicios, distinguir códigos de acceso de rutas como /wishlist.
  try {
    const details = decodeURIComponent(url.pathname + url.search + url.hash);
    const tokens = details.split(/[^a-zA-Z0-9-]+/);
    if (tokens.some((token) =>
      /^[a-z0-9]{4}-[a-z0-9]{4}$/i.test(token) ||
      (/^[a-z0-9]{8}$/i.test(token) && /[A-Z0-9]/.test(token))
    )) return null;
  } catch {
    return null;
  }
  return href;
}

export function abetoTreeCode(input?: string | null): string | null {
  const url = treeInputUrl(input);
  return url?.startsWith(treePrefix) ? url.slice(treePrefix.length) : null;
}

// Durante el resto del año el upsert debe omitir la columna, incluso si el borrador
// conserva un enlace antiguo. En temporada, un campo vacío sí elimina el enlace.
export function christmasProfileValue(enabled: boolean, input?: string | null) {
  if (!enabled) return undefined;
  const url = treeInputUrl(input);
  if (input?.trim() && !url) throw new Error(christmasUrlError);
  return url;
}

export async function shouldPromptForChristmas(client: NexoClient, profileId: string, signal: AbortSignal) {
  const { data, error } = await client.from("profile_preferences")
    .select("hide_christmas_prompt")
    .eq("profile_id", profileId)
    .abortSignal(signal);
  return !error && !signal.aborted && !data?.[0]?.hide_christmas_prompt;
}

export function normalizeAccessCode(value: string) {
  const raw = value.trim();
  if (!/^[a-zA-Z0-9]{4}-?[a-zA-Z0-9]{4}$/.test(raw)) return null;
  return (raw.slice(0, 4) + "-" + raw.slice(-4)).toUpperCase();
}

export async function hasTreeAccess(client: NexoClient, treeCode: string, signal: AbortSignal) {
  const { data, error } = await client.rpc("my_christmas_access_status", { p_tree_code: treeCode }).abortSignal(signal);
  if (error || typeof data !== "boolean") throw new Error("No pudimos comprobar tu acceso.");
  return data;
}

// Cargar el secreto solo cuando su dueño pide verlo o copiarlo. Nunca viaja en la URL.
export async function readTreeAccess(client: NexoClient, treeCode: string, signal: AbortSignal) {
  const { data, error } = await client.rpc("read_my_christmas_access", { p_tree_code: treeCode }).abortSignal(signal);
  const access = !error && typeof data === "string" && normalizeAccessCode(data);
  if (!access || signal.aborted) throw new Error("No pudimos leer tu código. Vuelve a abrir Navidad.");
  return access;
}

// Los detalles de un error de Postgres pueden incluir valores del formulario.
// Solo mostramos mensajes propios, incluso cuando falla la sesión antes del envío.
function treeSaveError(status: number, error: { code: string; message: string } | null) {
  if (status === 401 || (status === 0 && error?.message?.startsWith("AuthRequiredError:"))) {
    return "Tu sesión ha caducado. Vuelve a iniciar sesión para guardar tu árbol.";
  }
  if (status === 403 || error?.code === "42501") {
    return "No pudimos guardar el árbol en este perfil. Comprueba que estés usando tu cuenta de Nexo.";
  }
  if (status === 0) {
    return "No pudimos confirmar el guardado. Revisa tu conexión y vuelve a pulsar Guardar.";
  }
  if (error?.code === "22023") {
    return "Revisa los códigos. El del árbol tiene 6 caracteres y el de acceso tiene dos grupos de 4.";
  }
  if (status === 404 || status >= 500 || error?.code === "PGRST202") {
    return "El servicio de Navidad no está disponible ahora. Espera unos segundos y vuelve a pulsar Guardar.";
  }
  return "No pudimos guardar tu árbol. Vuelve a intentarlo.";
}

export async function saveChristmasChoice(
  client: NexoClient, profileId: string, url: string | null, hide: boolean,
  access: { value?: string; remove?: boolean } = {},
) {
  const tree = abetoTreeCode(url);
  const input = access.value?.trim();
  if (!tree && (input || access.remove)) throw new Error("El acceso privado requiere un código de árbol de Abeto.");
  if (tree) {
    const code = input ? normalizeAccessCode(input) : null;
    if (input && (!code || access.remove)) throw new Error("Revisa el código de acceso. Debe tener dos grupos de cuatro letras o números.");
    const { data, error, status } = await client.rpc("save_my_christmas_tree", {
      p_tree_code: tree, p_access_code: code, p_remove_access: Boolean(access.remove), p_hide_prompt: hide,
    });
    if (error || data !== true) throw new Error(treeSaveError(status, error));
    return;
  }
  const publicUrl = treeInputUrl(url);
  if (url && !publicUrl) throw new Error(christmasUrlError);
  if (hide) {
    const { error } = await client.from("profile_preferences")
      .upsert({ profile_id: profileId, hide_christmas_prompt: true }, { onConflict: "profile_id" });
    if (error) throw new Error("No pudimos guardar tu preferencia. Vuelve a intentarlo o desmarca la casilla.");
  }
  if (publicUrl) {
    // No sobrescribir cambios simultáneos en los demás campos del perfil.
    const { error } = await client.from("profiles")
      .update({ christmas_url: publicUrl })
      .eq("id", profileId)
      .select("id")
      .single();
    if (error) throw new Error("No pudimos guardar el enlace. Vuelve a intentarlo.");
  }
}
