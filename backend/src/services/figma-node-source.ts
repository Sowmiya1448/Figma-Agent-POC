import { PlaywrightFigmaNodeSource } from "@figtools/core";
import { chromium, type Page, type Response } from "playwright";
import { progress } from "./progress.js";

// Figma's layers panel is virtualized: only rows currently scrolled into view
// exist in the DOM. @figtools/core 0.4 assumes every row is present, so on
// pages with many frames it can't find the requested node (INCOMPLETE_NODE_DATA)
// and silently drops children that are scrolled out of view.
//
// This subclass keeps the library's extraction logic and adds:
//   1. revealRow()      — scroll the layers panel until a node's row is rendered
//   2. readChildIds()   — scroll through the panel to collect *all* children
//   3. withPage()       — a taller viewport so more rows render at once
//
// The base methods are declared private in the library's typings, so we extend
// an `any`-typed alias. Method names match @figtools/core@0.4.0 — re-check
// them if the library is upgraded.

const Base = PlaywrightFigmaNodeSource as unknown as new () => any;

const rowSelector = (nodeId: string) =>
  `[data-testid="objects-panel"] [data-testid="${nodeId}-layers-panel-row"]`;

const VIEWPORT = { width: 1600, height: 2400 };

const isLoginUrl = (u: URL) =>
  /(^|\.)figma\.com$/.test(u.hostname) && /^\/(login|signup)\b/.test(u.pathname);

/** How long the layers panel may still take to appear after Figma's API rejected the session. */
const REJECTED_SESSION_GRACE_MS = 15_000;

const isRejectedApiCall = (response: Response) => {
  if (response.status() !== 401) return false;
  const u = new URL(response.url());
  return /(^|\.)figma\.com$/.test(u.hostname) && u.pathname.startsWith("/api/");
};

/**
 * Wait until the file's layers panel renders, or until Figma shows that the
 * session is no longer valid. "login" lets the caller report `session-expired`
 * and @figtools/core opens the sign-in browser automatically. Two ways a dead
 * session shows up:
 *   - Figma redirects the page to /login (status 200, not 401/403);
 *   - the page loads (200) but Figma's own /api/ calls answer 401 and the
 *     editor stays blank forever. That happens when Figma revokes the session
 *     server-side while the saved cookies have not expired yet.
 */
export async function waitForFileOrLogin(page: Page, selector: string, timeout: number) {
  if (isLoginUrl(new URL(page.url()))) return "login" as const;
  const opened = page.waitForSelector(selector, { timeout }).then(() => "opened" as const);
  // Never rejects: a timeout here should surface as the selector's timeout.
  const never = () => new Promise<never>(() => {});
  const login = page.waitForURL(isLoginUrl, { timeout }).then(() => "login" as const, never);
  let onResponse: ((r: Response) => void) | undefined;
  const rejected = new Promise<"login">((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    onResponse = (r) => {
      if (timer || !isRejectedApiCall(r)) return;
      // A valid session can see a stray 401; only give up if the file never opens.
      timer = setTimeout(() => resolve("login"), REJECTED_SESSION_GRACE_MS);
      opened.then(() => clearTimeout(timer), () => clearTimeout(timer));
    };
    page.on("response", onResponse);
  });
  opened.catch(() => {});
  try {
    return await Promise.race([opened, login, rejected]);
  } finally {
    if (onResponse) page.off("response", onResponse);
  }
}

interface RowInfo {
  testid: string;
  level: number;
  index: number;
}

/** Scroll the layers panel by `delta` px (or to `absolute`); returns position info. */
async function scrollLayers(page: Page, opts: { delta?: number; absolute?: number }) {
  return page.evaluate(({ delta, absolute }) => {
    const anyRow = document.querySelector('[data-testid="objects-panel"] [data-testid$="-layers-panel-row"]');
    let el = anyRow as HTMLElement | null;
    while (el) {
      const oy = getComputedStyle(el).overflowY;
      if (el.scrollHeight > el.clientHeight + 4 && (oy === "auto" || oy === "scroll")) break;
      el = el.parentElement;
    }
    if (!el) return { top: 0, max: 0, step: 0 };
    if (absolute != null) el.scrollTop = absolute;
    else if (delta != null) el.scrollTop += delta;
    return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight, step: Math.floor(el.clientHeight * 0.7) };
  }, opts);
}

async function readRenderedRows(page: Page): Promise<RowInfo[]> {
  return page.evaluate(() =>
    // Leaf layers use data-testid="layer-row", parents "layer-row-with-children": include both.
    Array.from(document.querySelectorAll('[data-testid="objects-panel"] [role="row"]')).map((r) => ({
      testid: r.querySelector('[data-testid$="-layers-panel-row"]')?.getAttribute("data-testid") ?? "",
      level: Number(r.getAttribute("aria-level") ?? "0"),
      index: Number(r.getAttribute("data-fpl-tree-row-index") ?? "0")
    }))
  );
}

export class ScrollingFigmaNodeSource extends Base {
  /** Ensure the node's layer row is rendered and on screen. */
  async revealRow(page: Page, nodeId: string): Promise<boolean> {
    const row = page.locator(rowSelector(nodeId));
    if ((await row.count()) === 0) {
      let pos = await scrollLayers(page, { absolute: 0 });
      await page.waitForTimeout(150);
      while ((await row.count()) === 0) {
        if (pos.step === 0 || pos.top >= pos.max) return false;
        pos = await scrollLayers(page, { delta: pos.step });
        await page.waitForTimeout(150);
      }
    }
    await row.first().scrollIntoViewIfNeeded().catch(() => {});
    return true;
  }

  /**
   * Expand the whole layer subtree of the node selected via the URL.
   * In Figma, Enter selects the children of the current selection and the
   * layers panel expands to show them; repeating it walks down every level.
   * (Clicking the expand caret is unreliable on virtualized/edge rows.)
   */
  async expandSubtree(page: Page) {
    await page.waitForTimeout(1500);
    let last = -1;
    let stable = 0;
    for (let i = 0; i < 25 && stable < 2; i++) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(700);
      const { max } = await scrollLayers(page, {});
      stable = max === last ? stable + 1 : 0;
      last = max;
    }
    await page.keyboard.press("Escape").catch(() => {});
  }

  async buildNodeReader(page: Page, seedNodeId: string, request: unknown) {
    await this.expandSubtree(page);
    progress.step("Layer tree expanded");
    progress.skip("Layer tree map (fast mode off)");
    progress.startCounter("Reading nodes", 0);
    await this.revealRow(page, seedNodeId);
    // Selecting via the URL may not have opened the properties panel yet.
    await page.waitForTimeout(500);
    return super.buildNodeReader(page, seedNodeId, request);
  }

  async readNode(page: Page, nodeId: string, ...rest: unknown[]) {
    await this.revealRow(page, nodeId);
    progress.tick();
    return super.readNode(page, nodeId, ...rest);
  }

  /** Collect every direct child of nodeId, scrolling past the rendered window. */
  async readChildIds(page: Page, nodeId: string): Promise<string[]> {
    if (!(await this.revealRow(page, nodeId))) return [];
    const parentTestId = `${nodeId}-layers-panel-row`;
    const seen = new Map<number, RowInfo>();
    for (let guard = 0; guard < 400; guard++) {
      for (const r of await readRenderedRows(page)) seen.set(r.index, r);
      const rows = [...seen.values()].sort((a, b) => a.index - b.index);
      const p = rows.findIndex((r) => r.testid === parentTestId);
      if (p === -1) break;
      // Done once we've seen a row after the parent's subtree (contiguous indices).
      let done = false;
      for (let i = p + 1; i < rows.length; i++) {
        if (rows[i].index !== rows[i - 1].index + 1) break; // gap: keep scrolling
        if (rows[i].level <= rows[p].level) { done = true; break; }
      }
      const pos = await scrollLayers(page, {});
      if (done || pos.step === 0 || pos.top >= pos.max) break;
      await scrollLayers(page, { delta: pos.step });
      await page.waitForTimeout(150);
    }
    const rows = [...seen.values()].sort((a, b) => a.index - b.index);
    const p = rows.findIndex((r) => r.testid === parentTestId);
    if (p === -1) return [];
    const childIds: string[] = [];
    for (let i = p + 1; i < rows.length; i++) {
      if (rows[i].level <= rows[p].level) break;
      if (rows[i].level === rows[p].level + 1) childIds.push(rows[i].testid.replace(/-layers-panel-row$/, ""));
    }
    await this.revealRow(page, nodeId);
    return childIds;
  }

  /** Same as the library's withPage, plus a tall viewport and a more patient first load. */
  async withPage(request: { session: { credential: string } }, url: string, run: (page: Page) => Promise<unknown>) {
    const browser = await chromium.launch({ headless: true });
    progress.step("Browser launched");
    try {
      const probe = await browser.newPage();
      const userAgent = (await probe.evaluate(() => navigator.userAgent)).replace("Headless", "");
      await probe.close();
      const context = await browser.newContext({ userAgent, viewport: VIEWPORT });
      await context.addCookies(JSON.parse(request.session.credential));
      const page = await context.newPage();
      const response = await page.goto(url, { waitUntil: "commit", timeout: 120_000 });
      if (response && (response.status() === 401 || response.status() === 403)) return { status: "session-expired" };
      if (response && response.status() === 404) return { status: "not-found-or-no-access" };
      if ((await waitForFileOrLogin(page, '[data-testid$="-layers-panel-row"]', 120_000)) === "login") {
        progress.note("Figma asked to sign in; the saved session has expired");
        return { status: "session-expired" };
      }
      progress.step("Figma file opened");
      return await run(page);
    } finally {
      await browser.close();
    }
  }
}
