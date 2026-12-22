export function startMessagePolling(poll: (signal: AbortSignal) => Promise<void>): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AbortController | undefined;
  let stopped = false;

  function schedule() {
    if (!stopped && !document.hidden) timer = setTimeout(run, 5000);
  }

  async function run() {
    if (stopped || document.hidden || active) return;
    const request = new AbortController();
    active = request;
    try {
      await poll(request.signal);
    } catch {
      // Un fallo de red no debe detener las siguientes actualizaciones.
    } finally {
      active = undefined;
      // La pestaña pudo volver a estar visible mientras se cancelaba la petición.
      if (request.signal.aborted) void run();
      else schedule();
    }
  }

  function onVisibilityChange() {
    clearTimeout(timer);
    if (document.hidden) active?.abort();
    else void run();
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  queueMicrotask(run);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    clearTimeout(timer);
    active?.abort();
  };
}
