// Lightweight, optional ops wiring — no required dependencies.
//
// Analytics: set VITE_PLAUSIBLE_DOMAIN to load Plausible (privacy-friendly,
//   cookieless). Without it, track() is a silent no-op.
// Errors: if a Sentry Loader Script is present on the page (paste it into
//   index.html from your Sentry project), uncaught errors are forwarded to it.

declare global {
  interface Window {
    plausible?: (event: string, opts?: { props?: Record<string, unknown> }) => void;
    Sentry?: { captureException?: (e: unknown) => void };
  }
}

export function initOps(): void {
  // Analytics (optional)
  const domain = import.meta.env.VITE_PLAUSIBLE_DOMAIN as string | undefined;
  if (domain) {
    const s = document.createElement("script");
    s.defer = true;
    s.setAttribute("data-domain", domain);
    s.src = "https://plausible.io/js/script.js";
    document.head.appendChild(s);
  }

  // Forward uncaught errors to Sentry if its loader script is present.
  const sentry = () => window.Sentry;
  window.addEventListener("error", (e) => sentry()?.captureException?.(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => sentry()?.captureException?.(e.reason));
}

export function track(event: string, props?: Record<string, unknown>): void {
  try {
    window.plausible?.(event, props ? { props } : undefined);
  } catch {
    /* analytics must never break the app */
  }
}
