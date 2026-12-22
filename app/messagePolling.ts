export function startMessagePolling(poll: (signal: AbortSignal) => Promise<void>): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  let active: AbortController | undefined;
  let enabled = false;
  let stopped = false;

  function canPoll() {
    return !document.hidden && document.hasFocus();
  }

  function pause() {
    enabled = false;
    clearInterval(timer);
    active?.abort();
  }

  function sync() {
    if (stopped) return;
    if (!canPoll()) pause();
    else if (!enabled) {
      enabled = true;
      timer = setInterval(run, 2500);
      void run();
    }
  }

  async function run() {
    if (!enabled || active) return;
    if (!canPoll()) return pause();
    const request = new AbortController();
    active = request;
    try {
      await poll(request.signal);
    } catch {
      // Un fallo de red no debe detener las siguientes actualizaciones.
    } finally {
      active = undefined;
      // Si volvió el foco durante la cancelación, reanudar sin solapar peticiones.
      if (enabled && request.signal.aborted) void run();
    }
  }

  document.addEventListener("visibilitychange", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("blur", pause);
  queueMicrotask(sync);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("focus", sync);
    window.removeEventListener("blur", pause);
    pause();
  };
}
