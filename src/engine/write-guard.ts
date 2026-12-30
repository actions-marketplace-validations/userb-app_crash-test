/**
 * Keeps the crash test read-only while it taps buttons. The page loads like it would for any
 * visitor; from just before the first tap, whatever the app tries to send (POST, PUT, PATCH,
 * DELETE, beacons, WebSocket messages) is cut before it leaves the browser. That's also what
 * makes it safe to tap "Buy" or "Sign up": trying to send proves the button is wired up.
 */
import type { BrowserContext, Page } from "playwright";

/** Never tapped, even with sending cut off: they delete, sign out, publish or confirm something. */
const NEVER = /enviar|send|submit|eliminar|borrar|delete|remove|salir|cerrar sesi|log ?out|sign ?out|cancelar|cancel|confirm|aceptar|publicar|publish|guardar|save|excluir|remover|sair|salvar/i;
/** Buttons that bring customers or money. Tapped only signed out, to see whether they respond. */
const MONEY = /(?<!\p{L})(buy|pay|checkout|purchase|subscribe|sign ?up|register|create (an )?account|comprar|pagar|suscr[ií]b\p{L}*|contratar|reservar|reg[ií]str\p{L}*|crear (una )?cuenta|assinar|cadastr\p{L}*|criar (uma )?conta)(?!\p{L})/iu;

export type TapPolicy = "never" | "money" | "normal";
/** How a button is treated, from its label. With a signed-in session, money buttons are left alone (one-click purchases). */
export function tapPolicy(label: string, signedIn = false): TapPolicy {
  if (NEVER.test(label)) return "never";
  if (MONEY.test(label)) return signedIn ? "never" : "money";
  return "normal";
}

/** Analytics and error trackers: every tap may trigger them, so they don't prove a button works. */
const TRACKER = /(^|\.)(google-analytics|googletagmanager|analytics\.google|doubleclick|googleadservices|facebook|connect\.facebook|segment|posthog|mixpanel|amplitude|sentry|hotjar|clarity|plausible|fullstory|logrocket|datadoghq|bugsnag|heap|heapanalytics|tiktok|linkedin|cloudflareinsights|vercel-insights)\.(com|net|io|ms|dev|eu)$/i;
const TRACKER_PATH = /\/_vercel\/(insights|speed-insights)\/|\/(ingest|collect|analytics|telemetry|beacon|track)(\/|$)/i;
export function isTracker(url: string, resourceType = ""): boolean {
  if (resourceType === "ping") return true;
  try {
    const u = new URL(url);
    return TRACKER.test(u.hostname) || TRACKER_PATH.test(u.pathname);
  } catch {
    return false;
  }
}

const site = (u: string) => { try { return new URL(u).host.replace(/^www\./, ""); } catch { return ""; } };
/** Console noise that our own cut causes (not a problem of the app). */
export const CUT_NOISE = /ERR_FAILED|ERR_ABORTED|ERR_BLOCKED|Failed to load resource|Failed to fetch|NetworkError|Load failed/i;

export type GuardState = {
  /** Things the app tried to send since the first tap, trackers aside. */
  writes: number;
  /** Tracker requests that were cut. */
  trackers: number;
  /** The tap tried to leave for this other site (a payment page, "Sign up with Google"): not followed. */
  leaving: string[];
  /** Tabs or windows and browser dialogs the tap opened. */
  opened: number;
};

export class WriteGuard {
  on = false;
  private resetting = false;
  readonly state: GuardState = { writes: 0, trackers: 0, leaving: [], opened: 0 };
  constructor(private page: Page) {}

  /** Installs the cut in the context, so windows opened by a tap are covered too. */
  async install(context: BrowserContext): Promise<void> {
    await context.routeWebSocket(/.*/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => { if (this.on) this.state.writes++; else server.send(m); });
    });
    await context.route("**/*", (route) => {
      const r = route.request();
      if (!this.on) return route.fallback();
      if (!["GET", "HEAD", "OPTIONS"].includes(r.method())) {
        if (isTracker(r.url(), r.resourceType())) this.state.trackers++;
        else this.state.writes++;
        return route.abort();
      }
      // A tab opened with noopener: its first request comes before its frame exists, and asking for it
      // throws (nobody catches it, so it used to take the whole test down).
      let top = false;
      if (r.isNavigationRequest()) {
        try { top = !r.frame().parentFrame(); } catch { this.state.opened++; return route.abort(); }
      }
      if (top && /^https?:/.test(r.url()) && site(r.url()) !== site(this.page.url())) {
        this.state.leaving.push(new URL(r.url()).hostname);
        return route.abort();
      }
      return route.fallback();
    });
    this.page.on("framenavigated", (f) => {
      if (this.resetting && f === this.page.mainFrame()) { this.resetting = false; this.on = false; }
    });
    this.page.on("dialog", (d) => { if (d.type() === "beforeunload") return void d.accept().catch(() => {}); if (this.on) this.state.opened++; void d.dismiss().catch(() => {}); });
    context.on("page", (p) => { if (p !== this.page) { if (this.on) this.state.opened++; void p.close().catch(() => {}); } });
  }

  start(): void { this.on = true; }
  /** Reloads the page: the old one stays cut until it's gone, and the new one loads normally. */
  reload(): void { this.resetting = true; }
  snapshot(): GuardState { return { ...this.state, leaving: [...this.state.leaving] }; }
}
