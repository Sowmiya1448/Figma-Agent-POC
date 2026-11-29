import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

// Long-running processes (HTTP API, MCP server) keep one headless Chromium tab with
// the Figma cookies loaded between extractions. Re-opening a file in the SAME tab
// took ~30 s vs ~50–60 s in a fresh tab (measured on a large file), because Figma
// keeps the file's data warm in that tab. One-shot processes (CLI) leave this off
// so the process can exit.

const IDLE_CLOSE_MS = 15 * 60_000;
export const VIEWPORT = {
  width: Number(process.env.FIGMA_VIEWPORT_W ?? 1600),
  height: Number(process.env.FIGMA_VIEWPORT_H ?? 2400)
};

interface Warm {
  browser: Browser;
  context: BrowserContext;
  page: Page | null;
  credential: string;
}

let enabled = false;
let warm: Warm | null = null;
let idleTimer: NodeJS.Timeout | null = null;
let queue: Promise<unknown> = Promise.resolve();

export function keepBrowserWarm(on = true) {
  enabled = on;
}

export function isWarmEnabled() {
  return enabled;
}

export async function closeWarmBrowser() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  const w = warm;
  warm = null;
  await w?.browser.close().catch(() => {});
}

async function launch(credential: string): Promise<Warm> {
  const browser = await chromium.launch({ headless: true });
  const probe = await browser.newPage();
  const userAgent = (await probe.evaluate(() => navigator.userAgent)).replace("Headless", "");
  await probe.close();
  const context = await browser.newContext({ userAgent, viewport: VIEWPORT });
  await context.addCookies(JSON.parse(credential));
  return { browser, context, page: null, credential };
}

/**
 * Run `fn` on a fresh tab of the shared browser. Runs are serialized (Figma's
 * export panel and keyboard selection are not safe to drive concurrently).
 */
export function withWarmPage<T>(
  credential: string,
  fn: (page: Page, reused: boolean) => Promise<T>
): Promise<T> {
  const run = async () => {
    if (idleTimer) clearTimeout(idleTimer);
    let reused = !!warm && warm.credential === credential && warm.browser.isConnected();
    if (!reused) {
      await closeWarmBrowser();
      warm = await launch(credential);
    }
    const w = warm!;
    if (!w.page || w.page.isClosed()) w.page = await w.context.newPage();
    try {
      return await fn(w.page, reused);
    } catch (error) {
      // A broken browser should not poison the next run.
      await closeWarmBrowser();
      throw error;
    } finally {
      if (warm) {
        idleTimer = setTimeout(() => void closeWarmBrowser(), IDLE_CLOSE_MS);
        idleTimer.unref();
      }
    }
  };
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}
