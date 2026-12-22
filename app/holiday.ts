import type { NexoClient } from "./neon";

export function isChristmasEnabled(value?: string) {
  return !["false", "0", "off", "no"].includes((value ?? "").trim().toLowerCase());
}

export const christmasUrlError = "Pega un enlace válido, por ejemplo el que obtienes al compartir tu árbol en Abeto.";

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

// Durante el resto del año el upsert debe omitir la columna, incluso si el borrador
// conserva un enlace antiguo. En temporada, un campo vacío sí elimina el enlace.
export function christmasProfileValue(enabled: boolean, input?: string | null) {
  if (!enabled) return undefined;
  const url = christmasUrl(input);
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

export async function saveChristmasChoice(client: NexoClient, profileId: string, url: string | null, hide: boolean) {
  if (hide) {
    const { error } = await client.from("profile_preferences")
      .upsert({ profile_id: profileId, hide_christmas_prompt: true }, { onConflict: "profile_id" });
    if (error) throw new Error("No pudimos guardar tu preferencia. Vuelve a intentarlo o desmarca la casilla.");
  }
  if (url) {
    // No sobrescribir cambios simultáneos en los demás campos del perfil.
    const { error } = await client.from("profiles")
      .update({ christmas_url: url })
      .eq("id", profileId)
      .select("id")
      .single();
    if (error) throw new Error("No pudimos guardar el enlace. Vuelve a intentarlo.");
  }
}
