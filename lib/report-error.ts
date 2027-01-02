/**
 * Structured client-side error reporting.
 *
 * The app has three failure paths that look identical to a user ("the board
 * is broken") but need very different fixes: Clerk/Liveblocks auth, joining a
 * room, and keeping the room in sync. Every report carries a `kind` so those
 * can be told apart in logs or an ingestion endpoint without parsing messages.
 *
 * Sinks are deliberately tiny. The console sink is always on; the beacon sink
 * is enabled by setting `NEXT_PUBLIC_ERROR_REPORT_URL` (see `.env.example`).
 * Nothing here touches document payloads or secrets - only error metadata and
 * the small, explicit `context` the caller passes in.
 */

export type ErrorKind = "auth" | "room-join" | "sync" | "board-load";

export type ErrorContext = Record<string, string | number | boolean | null>;

export interface ErrorReport {
  kind: ErrorKind;
  name: string;
  message: string;
  stack?: string;
  context: ErrorContext;
  url: string | null;
  timestamp: number;
}

export type ErrorSink = (report: ErrorReport) => void;

export interface ErrorReporter {
  report: (kind: ErrorKind, error: unknown, context?: ErrorContext) => ErrorReport;
}

/** Turn anything that was thrown into a predictable shape. */
export function normalizeError(error: unknown): Pick<ErrorReport, "name" | "message" | "stack"> {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  if (typeof error === "string") {
    return { name: "Error", message: error };
  }
  if (error && typeof error === "object" && "message" in error) {
    return { name: "Error", message: String((error as { message: unknown }).message) };
  }
  return { name: "Error", message: String(error) };
}

export const consoleSink: ErrorSink = (report) => {
  console.error(`[${report.kind}] ${report.message}`, report);
};

interface BeaconTransport {
  sendBeacon?: (url: string, data: string) => boolean;
  fetch?: (url: string, init: RequestInit) => Promise<unknown>;
}

/**
 * Posts reports as JSON to `endpoint`. Prefers `navigator.sendBeacon` so a
 * report survives the page unloading (auth redirects, tab closes); falls back
 * to a keep-alive `fetch` when the beacon is unavailable or the queue is full.
 */
export function createBeaconSink(endpoint: string, transport?: BeaconTransport): ErrorSink {
  return (report) => {
    const body = JSON.stringify(report);
    const nav = transport ?? (typeof navigator !== "undefined" ? navigator : {});
    const doFetch = transport?.fetch ?? (typeof fetch === "function" ? fetch : undefined);

    const sendBeacon = nav.sendBeacon?.bind(nav);
    if (sendBeacon && sendBeacon(endpoint, body)) return;

    doFetch?.(endpoint, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
      keepalive: true,
    }).catch(() => {
      // Reporting must never throw into the app.
    });
  };
}

export interface CreateErrorReporterOptions {
  sinks: ErrorSink[];
  now?: () => number;
  getUrl?: () => string | null;
}

export function createErrorReporter({
  sinks,
  now = () => Date.now(),
  getUrl = () => (typeof window !== "undefined" ? window.location.href : null),
}: CreateErrorReporterOptions): ErrorReporter {
  return {
    report(kind, error, context = {}) {
      const report: ErrorReport = {
        kind,
        ...normalizeError(error),
        context,
        url: getUrl(),
        timestamp: now(),
      };

      for (const sink of sinks) {
        try {
          sink(report);
        } catch {
          // A broken sink must not stop the others, nor the app.
        }
      }

      return report;
    },
  };
}

/**
 * Minimal structural view of a Liveblocks error so classification can be
 * tested without constructing `LiveblocksError` instances.
 */
export interface LiveblocksErrorLike {
  message: string;
  context: { type: string; code?: number | string; roomId?: string };
}

/**
 * Maps a Liveblocks room error onto an error kind.
 * Close codes follow `WebsocketCloseCodes` in `@liveblocks/core`:
 * -1 = the auth endpoint rejected us, 4001 = not allowed, 4005 = room full.
 */
export function classifyLiveblocksError(error: LiveblocksErrorLike): {
  kind: ErrorKind;
  context: ErrorContext;
} {
  const { type, code, roomId } = error.context;
  const context: ErrorContext = {
    liveblocksType: type,
    code: code ?? null,
    roomId: roomId ?? null,
  };

  if (type === "ROOM_CONNECTION_ERROR") {
    return { kind: code === -1 ? "auth" : "room-join", context };
  }
  return { kind: "sync", context };
}

function defaultSinks(): ErrorSink[] {
  const sinks: ErrorSink[] = [consoleSink];
  const endpoint = process.env.NEXT_PUBLIC_ERROR_REPORT_URL;
  if (endpoint) sinks.push(createBeaconSink(endpoint));
  return sinks;
}

/** App-wide reporter. Use `createErrorReporter` directly in tests. */
export const errorReporter = createErrorReporter({ sinks: defaultSinks() });

export const reportError = errorReporter.report;
