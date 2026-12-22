import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Check, Copy, Link2, Plus, X } from "lucide-react";
import { christmasUrl, christmasUrlError, saveChristmasChoice, shouldPromptForChristmas } from "./holiday";
import type { NexoClient } from "./neon";
import "./christmas.css";

function Tree() {
  return (
    <svg className="christmas-tree" viewBox="0 0 64 72" aria-hidden="true">
      <path fill="#edb076" d="M28 53h8v14h-8z" />
      <path fill="#188264" d="M32 20 5 57Q32 66 59 57Z" />
      <path fill="#0d614f" d="M17 41h30l5 7Q32 55 12 48Z" />
      <path fill="#2caa80" d="M32 12 10 43Q32 51 54 43Z" />
      <path fill="#188264" d="M19 30h26l4 6Q32 42 15 36Z" />
      <path fill="#57cc97" d="m32 8-16 23q16 6 32 0Z" />
      <path stroke="#ffdd91" strokeWidth="1.8" fill="none" d="M20 25q10 6 23 0M16 36q11 8 31 3M13 48q17 10 37 1" />
      <g fill="#ff7758"><circle cx="24" cy="28" r="3.5" /><circle cx="42" cy="40" r="3.5" /><circle cx="26" cy="54" r="4" /></g>
      <g fill="#ffedb2"><circle cx="38" cy="27" r="2.5" /><circle cx="22" cy="39" r="2.5" /><circle cx="45" cy="51" r="3" /></g>
      <path className="christmas-star" fill="#ffdb81" d="m32 1 3.2 6.3 7 1-5.1 5 1.3 7-6.4-3.4-6.4 3.4 1.3-7-5.1-5 7-1Z" />
    </svg>
  );
}

function ChristmasDialog({ title, children, onDismiss, busy = false }: {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog className="christmas-dialog" ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onDismiss(); }}>
      <div className="christmas-sky" aria-hidden="true">
        <div className="christmas-snow" />
        <div className="christmas-hill" />
        <Tree />
        <i className="christmas-present" /><i className="christmas-present gift-small" />
      </div>
      <button className="christmas-close" type="button" aria-label="Cerrar" disabled={busy} onClick={onDismiss}><X size={18} /></button>
      <div className="christmas-content">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

function ChristmasPreview({ name, url, onClose }: { name: string; url: string; onClose: () => void }) {
  const [copyState, setCopyState] = useState("Copiar enlace");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("Copiado");
    } catch {
      setCopyState("Copia el enlace manualmente");
    }
  }
  return (
    <ChristmasDialog title="Enlace de Navidad" onDismiss={onClose}>
      <p>{name} compartió este enlace con la comunidad.</p>
      <div className="christmas-address">{url}</div>
      <div className="christmas-actions">
        <button type="button" onClick={copy} aria-live="polite">
          {copyState === "Copiado" ? <Check size={16} /> : <Copy size={16} />}{copyState}
        </button>
        <a href={url} target="_blank" rel="noopener noreferrer ugc" className="christmas-primary">
          Abrir enlace <ArrowUpRight size={17} />
        </a>
      </div>
    </ChristmasDialog>
  );
}

export function ProfileName({ as: Heading, name, link, onAdd }: {
  as: "h1" | "h2";
  name: string;
  link?: string | null;
  onAdd?: () => void;
}) {
  const [preview, setPreview] = useState(false);
  const url = christmasUrl(link);
  const label = url ? "Ver enlace de Navidad de " + name : "Añadir mi enlace de Navidad";
  return (
    <>
      <header className="profile-name">
        <Heading>{name}</Heading>
        {(url || onAdd) && (
          <button type="button" className="christmas-button" aria-label={label} title={label} aria-haspopup="dialog"
            onClick={url ? () => setPreview(true) : onAdd}>
            <Tree />
            {!url && <Plus size={15} strokeWidth={3} />}
          </button>
        )}
      </header>
      {url && preview && <ChristmasPreview name={name} url={url} onClose={() => setPreview(false)} />}
    </>
  );
}

export function ChristmasField({ value, onChange }: { value?: string | null; onChange: (value: string) => void }) {
  return (
    <label className="field field-wide christmas-field">
      <span>Enlace de Navidad (opcional)</span>
      <input inputMode="url" autoComplete="url" maxLength={2048} value={value ?? ""}
        placeholder="https://ejemplo.com/mi-arbol" onChange={(event) => {
          const input = event.currentTarget;
          input.setCustomValidity(input.value.trim() && !christmasUrl(input.value) ? christmasUrlError : "");
          onChange(input.value);
        }} />
      <small>Los miembros podrán abrirlo desde el árbol junto a tu nombre. Deja el campo vacío para quitarlo.</small>
    </label>
  );
}

export function ChristmasPrompt({ client, profileId, sessionId, hasLink, manual, onDone }: {
  client: NexoClient;
  profileId: string;
  sessionId: string;
  hasLink: boolean;
  manual: boolean;
  onDone: (url: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [hide, setHide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sessionKey = "nexo-christmas:" + profileId;

  useEffect(() => {
    // Omitir dura una sesión de Clerk, incluso si se vuelve a cargar la página.
    try {
      if (hasLink) localStorage.setItem(sessionKey, sessionId);
      if (localStorage.getItem(sessionKey) === sessionId) return;
    } catch { /* El navegador puede bloquear el almacenamiento local. */ }
    if (hasLink) return;
    const request = new AbortController();
    void shouldPromptForChristmas(client, profileId, request.signal).then((show) => {
      if (show && !request.signal.aborted) setOpen(true);
    });
    return () => request.abort();
  }, [client, profileId, sessionKey, sessionId, hasLink]);

  async function finish(skip: boolean) {
    if (busy) return;
    const url = skip ? null : christmasUrl(value);
    if (!skip && !url) {
      setError(christmasUrlError);
      return;
    }
    setBusy(true);
    try {
      await saveChristmasChoice(client, profileId, url, hide);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar los cambios.");
      setBusy(false);
      return;
    }
    try { localStorage.setItem(sessionKey, sessionId); } catch { /* Sigue disponible en memoria. */ }
    setBusy(false);
    setOpen(false);
    setValue("");
    setHide(false);
    setError("");
    onDone(url);
  }

  if (hasLink || (!open && !manual)) return null;
  return (
    <ChristmasDialog title="Tu enlace de Navidad" busy={busy} onDismiss={() => void finish(true)}>
      <p>{!manual && "Aún no tienes un enlace navideño. "}Compártelo con la comunidad y aparecerá un árbol junto a tu nombre.</p>
      <form onSubmit={(event) => { event.preventDefault(); void finish(false); }}>
        <label className="christmas-input">
          <Link2 size={18} aria-hidden="true" />
          <input aria-label="Enlace de Navidad" placeholder="https://ejemplo.com/mi-arbol" inputMode="url"
            maxLength={2048} disabled={busy} value={value} onChange={(event) => { setValue(event.target.value); setError(""); }} />
        </label>
        {error && <p className="christmas-error" role="alert">{error}</p>}
        {!manual && (
          <label className="christmas-choice">
            <input type="checkbox" checked={hide} disabled={busy} onChange={(event) => setHide(event.target.checked)} />
            No volver a mostrar
          </label>
        )}
        <div className="christmas-actions">
          <button type="button" disabled={busy} onClick={() => void finish(true)}>{manual ? "Cancelar" : "Omitir"}</button>
          <button type="submit" className="christmas-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar enlace"}</button>
        </div>
      </form>
    </ChristmasDialog>
  );
}
