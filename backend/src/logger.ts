// One place to log failures so every error line looks the same and is easy to grep:
//   2026-12-26T10:15:02.123Z [ERROR] [mcp:extract_design] Could not connect to MongoDB (url=…)
//       at …stack…
// Everything goes to stderr (console.error): the MCP server uses stdout for JSON-RPC.
// Set LOG_STACK=0 to print one line per error without the stack trace.

const SHOW_STACK = process.env.LOG_STACK !== "0";

/** The error's message, whatever was thrown. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function format(context?: Record<string, unknown>) {
  if (!context) return "";
  const parts = Object.entries(context)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`);
  return parts.length ? ` (${parts.join(", ")})` : "";
}

/** Log a failure with its scope, the inputs that matter, and the stack (incl. `cause`). */
export function logError(scope: string, error: unknown, context?: Record<string, unknown>) {
  let line = `${new Date().toISOString()} [ERROR] [${scope}] ${errorMessage(error)}${format(context)}`;
  if (SHOW_STACK && error instanceof Error && error.stack) {
    line += `\n${error.stack.split("\n").slice(1).join("\n")}`;
    const cause = (error as { cause?: unknown }).cause;
    if (cause) line += `\n  caused by: ${errorMessage(cause)}`;
  }
  console.error(line);
}

export function logWarn(scope: string, message: string, context?: Record<string, unknown>) {
  console.error(`${new Date().toISOString()} [WARN] [${scope}] ${message}${format(context)}`);
}

/**
 * Last-resort handlers for long-running processes (API, MCP server): log errors that
 * escaped every try/catch instead of dying silently. A stray rejected promise (e.g. a
 * Playwright call nobody awaited) is logged and the server keeps serving; an uncaught
 * exception leaves the process in an unknown state, so it is logged and the process exits.
 */
export function installProcessHandlers(scope: string) {
  process.on("unhandledRejection", (reason) => logError(`${scope}:unhandledRejection`, reason));
  process.on("uncaughtException", (error) => {
    logError(`${scope}:uncaughtException`, error);
    process.exit(1);
  });
}
