import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Check, Copy, Eye, EyeOff, LockKeyhole, Pencil, Plus, TreePine, X } from "lucide-react";
import {
  abetoTreeCode, christmasUrl, christmasUrlError, hasTreeAccess, readTreeAccess,
  saveChristmasChoice, shouldPromptForChristmas, treeInputUrl,
} from "./holiday";
import type { NexoClient } from "./neon";
import "./christmas.css";

const ChristmasContext = createContext(false);

export function ChristmasSeason({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return (
    <ChristmasContext.Provider value={enabled}>
      <div className={enabled ? "christmas-season" : undefined}>{children}</div>
    </ChristmasContext.Provider>
  );
}

export function useChristmas() {
  return useContext(ChristmasContext);
}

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

export function ChristmasNavButton({ hasLink, saved, onOpen }: {
  hasLink: boolean;
  saved: boolean;
  onOpen: () => void;
}) {
  const action = hasLink ? "Actualizar" : "Añadir";
  const Icon = hasLink ? Pencil : Plus;
  const label = action + " mi árbol y mis códigos de Navidad";
  return (
    <div className="christmas-nav">
      <button type="button" className="christmas-nav-button" aria-label={label} title={label}
        aria-haspopup="dialog" onClick={onOpen}>
        <Tree />
        <span>Navidad<small>{hasLink ? "Mis códigos" : "Añadir árbol"}</small></span>
        <Icon className="christmas-nav-icon" size={15} aria-hidden="true" />
      </button>
      <span className="christmas-saved" role="status">
        {saved && <><Check size={16} aria-hidden="true" /> Cambios guardados</>}
      </span>
    </div>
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

function ChristmasPreview({ name, url, onClose, onManage }: { name: string; url: string; onClose: () => void; onManage?: () => void }) {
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
      {onManage && (
        <button className="christmas-manage" type="button" onClick={() => { onClose(); onManage(); }}>
          <LockKeyhole size={15} aria-hidden="true" /> Gestionar mi árbol y mis códigos
        </button>
      )}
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
  const enabled = useChristmas();
  if (!enabled) return <Heading>{name}</Heading>;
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
      {url && preview && <ChristmasPreview name={name} url={url} onClose={() => setPreview(false)} onManage={onAdd} />}
    </>
  );
}

function AbetoGuide() {
  return (
    <>
      Crea tu árbol en{" "}
      <a className="abeto-link" href="https://abeto.app/" target="_blank" rel="noopener noreferrer">
        abeto.app<ArrowUpRight size={14} aria-hidden="true" />
      </a> y escribe aquí el código del árbol.
    </>
  );
}

export function ChristmasField({ value, onChange }: { value?: string | null; onChange: (value: string) => void }) {
  const inputId = useId();
  const enabled = useChristmas();
  if (!enabled) return null;
  return (
    <div className="field field-wide christmas-field">
      <span><label htmlFor={inputId}>Código del árbol</label></span>
      <input id={inputId} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={2048} value={abetoTreeCode(value) ?? value ?? ""}
        placeholder="6 caracteres" onChange={(event) => {
          const input = event.currentTarget;
          input.setCustomValidity(input.value.trim() && !treeInputUrl(input.value) ? christmasUrlError : "");
          onChange(input.value);
        }} />
      <small>Opcional. <AbetoGuide /> Nexo generará el enlace para tu perfil. Deja el campo vacío para quitarlo. Guarda tu acceso privado desde el botón de Navidad.</small>
    </div>
  );
}

function SavedAccess({ client, treeCode, disabled }: { client: NexoClient; treeCode: string; disabled: boolean }) {
  const [revealed, setRevealed] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    function hide() {
      if (document.hidden) {
        pending.current?.abort();
        setRevealed("");
        setLoading(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      pending.current?.abort();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => {
    if (!revealed) return;
    const id = setTimeout(() => setRevealed(""), 30000);
    return () => clearTimeout(id);
  }, [revealed]);

  async function showOrCopyCode(copy: boolean) {
    setNotice("");
    if (revealed && !copy) { setRevealed(""); return; }
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    try {
      const code = revealed || await readTreeAccess(client, treeCode, request.signal);
      if (request.signal.aborted || document.hidden) return;
      if (copy) {
        await navigator.clipboard.writeText(code);
        setNotice("Código de acceso copiado.");
      } else setRevealed(code);
    } catch {
      setNotice(copy ? "No se pudo copiar. Usa el botón para verlo." : "No pudimos mostrar el código. Vuelve a intentarlo.");
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }

  return (
    <>
      <div className="tree-saved-access">
        <code>{revealed || "••••-••••"}</code>
        <button type="button" disabled={disabled || loading} aria-label={revealed ? "Ocultar código de acceso" : "Mostrar código de acceso"}
          onClick={() => void showOrCopyCode(false)}>{revealed ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        <button type="button" disabled={disabled || loading} aria-label="Copiar código de acceso" onClick={() => void showOrCopyCode(true)}>
          <Copy size={17} /> Copiar
        </button>
      </div>
      <small role="status">{loading ? "Consultando…" : notice}</small>
    </>
  );
}

type AccessDraft = { value: string; remove: boolean };
const blankAccess: AccessDraft = { value: "", remove: false };

function TreeAccess({ client, treeCode, existing, busy, access, onChange }: {
  client: NexoClient;
  treeCode: string | null;
  existing: boolean;
  busy: boolean;
  access: AccessDraft;
  onChange: (access: AccessDraft) => void;
}) {
  const [status, setStatus] = useState<"checking" | "saved" | "empty" | "error">(existing ? "checking" : "empty");
  // Al volver al árbol original, un código recién escrito debe seguir visible
  // como reemplazo pendiente, incluso si ya hay un acceso guardado.
  const [replace, setReplace] = useState(existing && Boolean(access.value));
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!existing || !treeCode) return;
    const request = new AbortController();
    void hasTreeAccess(client, treeCode, request.signal)
      .then((ok) => { if (!request.signal.aborted) setStatus(ok ? "saved" : "empty"); })
      .catch(() => { if (!request.signal.aborted) setStatus("error"); });
    return () => request.abort();
  }, [client, treeCode, existing]);

  useEffect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    const id = setTimeout(hide, 30000);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [visible]);

  const entering = status === "empty" || replace;
  return (
    <fieldset className="tree-private" disabled={busy}>
      <legend><LockKeyhole size={14} aria-hidden="true" /> Código de acceso <span>Solo para ti</span></legend>
      {status === "checking" && <small role="status">Comprobando si tienes un código guardado…</small>}
      {status === "error" && <small role="alert">No pudimos comprobar tu acceso privado. Vuelve a abrir Navidad para gestionarlo.</small>}
      {entering && (
        <>
          <div className="christmas-input">
            <input type={visible ? "text" : "password"} aria-label="Código de acceso privado"
              autoComplete="new-password" autoCapitalize="none" spellCheck={false} placeholder="XXXX-XXXX"
              value={access.value} maxLength={24} onChange={event => onChange({ value: event.target.value, remove: false })} />
            <button type="button" aria-label={visible ? "Ocultar código de acceso" : "Mostrar código de acceso"}
              onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <small>{replace && status === "saved"
            ? "Al guardar, el nuevo código sustituirá al anterior."
            : treeCode ? "Opcional. Guárdalo aquí para volver a entrar a tu árbol. No lo compartas."
              : "Opcional. Puedes escribirlo antes del código del árbol. No lo compartas."}</small>
        </>
      )}
      {status === "saved" && (
        <>
          {access.remove ? (
            <small role="alert">Al guardar, se borrará tu acceso de Nexo. Conserva una copia antes de quitarlo.</small>
          ) : !replace && treeCode && <SavedAccess client={client} treeCode={treeCode} disabled={busy} />}
          <div className="tree-private-actions">
            {replace || access.remove ? (
              <button type="button" onClick={() => { setReplace(false); setVisible(false); onChange(blankAccess); }}>Conservar código guardado</button>
            ) : (
              <>
                <button type="button" onClick={() => setReplace(true)}>Cambiar código</button>
                <button type="button" onClick={() => onChange({ value: "", remove: true })}>Quitar de Nexo</button>
              </>
            )}
          </div>
        </>
      )}
      {treeCode && (
        <small className="tree-login">
          <a className="abeto-link" href="https://abeto.app/" target="_blank" rel="noopener noreferrer">
            Entrar a mi árbol <ArrowUpRight size={14} aria-hidden="true" />
          </a>{" "}En Abeto, elige abrir tu árbol e ingresa ambos códigos.
        </small>
      )}
    </fieldset>
  );
}

export function ChristmasPrompt({ client, profileId, manual, initialUrl, onDone }: {
  client: NexoClient;
  profileId: string;
  manual: boolean;
  initialUrl?: string | null;
  onDone: (url: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const initialTree = abetoTreeCode(initialUrl);
  const [value, setValue] = useState(initialTree ?? initialUrl ?? "");
  const [access, setAccess] = useState<AccessDraft>(blankAccess);
  const treeCode = abetoTreeCode(value);
  const publicUrl = treeInputUrl(value);
  const [hide, setHide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (manual) return;
    const request = new AbortController();
    void shouldPromptForChristmas(client, profileId, request.signal).then((show) => {
      if (show && !request.signal.aborted) setOpen(true);
    });
    return () => request.abort();
  }, [client, profileId, manual]);

  async function finish(skip: boolean) {
    if (busy) return;
    const url = skip ? null : publicUrl;
    if (!skip && !url) {
      setError(christmasUrlError);
      return;
    }
    setError("");
    setBusy(true);
    try {
      await saveChristmasChoice(client, profileId, url, hide, skip ? blankAccess : access);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar los cambios.");
      setBusy(false);
      return;
    }
    onDone(url);
  }

  if (!open && !manual) return null;
  return (
    <ChristmasDialog title="Mi árbol de Navidad" busy={busy} onDismiss={() => void finish(true)}>
      <p>{initialTree ? "Solo el enlace del árbol aparece en tu perfil." : <>{!manual && "Aún no tienes un enlace navideño. "}<AbetoGuide /></>}</p>
      <form autoComplete="off" onSubmit={(event) => { event.preventDefault(); void finish(false); }}>
        <label className="tree-public">
          Código del árbol
          <span className="christmas-input">
            <TreePine size={18} aria-hidden="true" />
            <input placeholder="6 caracteres" autoCapitalize="none" autoComplete="off" spellCheck={false}
              maxLength={2048} disabled={busy} value={value} onChange={(event) => {
                const next = event.target.value;
                const nextCode = abetoTreeCode(next);
                // Solo la solicitud de borrado pertenece a un árbol concreto.
                if (access.remove && nextCode !== treeCode) setAccess(blankAccess);
                setValue(nextCode ?? next);
                setError("");
              }} />
          </span>
        </label>
        <small className="tree-share-hint">
          {publicUrl ? <>La comunidad verá <a className="abeto-link" href={publicUrl} target="_blank" rel="noopener noreferrer ugc">{publicUrl}<ArrowUpRight size={14} aria-hidden="true" /></a></>
            : "Este código se comparte. No pegues aquí tu código de acceso."}
        </small>
        <TreeAccess key={treeCode ?? "new"} client={client} treeCode={treeCode} existing={Boolean(treeCode && treeCode === initialTree)}
          access={access} onChange={(next) => { setAccess(next); setError(""); }} busy={busy} />
        {error && <p className="christmas-error" role="alert">{error}</p>}
        {!manual && (
          <>
            <label className="christmas-choice">
              <input type="checkbox" autoComplete="off" checked={hide} disabled={busy} onChange={(event) => setHide(event.target.checked)} />
              No volver a mostrar
            </label>
            <small className="christmas-reminder" aria-live="polite">
              {hide ? "Podrás añadirlo desde el árbol de la barra superior." : "Si pulsas «Omitir», verás el aviso al recargar."}
            </small>
          </>
        )}
        <div className="christmas-actions">
          <button type="button" disabled={busy} onClick={() => void finish(true)}>{manual ? "Cancelar" : "Omitir"}</button>
          <button type="submit" className="christmas-primary" disabled={busy}>
            {busy ? "Guardando…" : initialUrl ? "Guardar cambios" : "Guardar árbol"}
          </button>
        </div>
      </form>
    </ChristmasDialog>
  );
}
