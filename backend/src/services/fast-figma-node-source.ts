import type { Locator, Page } from "playwright";
import { ScrollingFigmaNodeSource, waitForFileOrLogin } from "./figma-node-source.js";
import { progress } from "./progress.js";
import { FastAssetCapturer, fastInspectionReader } from "./fast-panel.js";
import { isWarmEnabled, withWarmPage } from "./warm-browser.js";

// Speed-ups on top of ScrollingFigmaNodeSource. Measured on a 213-node screen,
// the stock library spent ~4 s per node, mostly on fixed waits and pointless probes:
//
//   1. Layer tree is read ONCE (one scroll pass after expandSubtree) instead of
//      clicking every expand caret and re-scanning the panel per node.
//   2. Rows are revealed by jumping straight to index * rowHeight instead of
//      scrolling the layers panel from the top for every node (was O(n²)).
//   3. After clicking a row we wait until the properties panel actually changes
//      (typically 50–150 ms) instead of a fixed 500 ms.
//   4. The library's "hidden text child" probe (Enter + up to 4×1 s waits) is
//      skipped for primitive layers (Text, Vector, Ellipse, …) that can never
//      have children. That probe alone cost ~1–4 s on every leaf node.
//
// Set FIGMA_FAST_EXTRACT=0 to fall back to the old behaviour.
//
// Assets: when `exportAssets` is on, a second pass runs AFTER the tree is read and
// exports only what a screen actually needs, through Figma's own Export panel:
//   - Image layers                                     → PNG  (node.image)
//   - the outermost icon group (frame/instance/group
//     ≤ 64 px made only of vector shapes)              → SVG  (node.svgCode)
// Exporting every node instead would add a ~2–4 s round-trip to each of them.

const PRIMITIVE_TYPES = /^(text|vector|ellipse|rectangle|line|star|polygon|image|union|subtract|intersect|exclude|boolean.*|arrow)$/i;

const rowSelector = (nodeId: string) =>
  `[data-testid="objects-panel"] [data-testid="${nodeId}-layers-panel-row"]`;

const PANEL_CHANGE_TIMEOUT = 700;
const PROFILE = process.env.FIGMA_PROFILE === "1";

interface TreeRow {
  id: string;
  level: number;
  index: number;
}

type Reader = { supportsHiddenTextChild?: () => boolean };

interface AssetCapturer {
  captureImage(page: Page, format: string): Promise<Buffer | null>;
  captureSvgCode(page: Page): Promise<string | null>;
}

interface ReadNodeResult {
  id: string;
  name?: string;
  type?: string;
  size?: { width: number | null; height: number | null };
  image?: Buffer | null;
  svgCode?: string | null;
  children: ReadNodeResult[];
}

const ICON_MAX_SIZE = 64;
const VECTOR_LEAF = /^(vector|line|star|polygon|arrow|union|subtract|intersect|exclude|boolean.*)$/i;
const SHAPE_LEAF = /^(ellipse|rectangle)$/i;
const CONTAINER = /^(frame|group|instance|component|component set|auto layout|section)$/i;
// Video/GIF layers export as a PNG of their current frame, like images.
const IMAGE = /^(image|video|gif)$/i;

/** ok = made only of vector shapes; hasVector = at least one real path (not just circles/boxes). */
function vectorOnly(node: ReadNodeResult): { ok: boolean; hasVector: boolean } {
  const type = String(node.type ?? "");
  if (VECTOR_LEAF.test(type)) return { ok: true, hasVector: true };
  if (SHAPE_LEAF.test(type)) return { ok: node.children.length === 0, hasVector: false };
  if (!CONTAINER.test(type) || node.children.length === 0) return { ok: false, hasVector: false };
  let hasVector = false;
  for (const child of node.children) {
    const r = vectorOnly(child);
    if (!r.ok) return { ok: false, hasVector: false };
    hasVector ||= r.hasVector;
  }
  return { ok: true, hasVector };
}

function isIconRoot(node: ReadNodeResult) {
  const { width, height } = node.size ?? { width: null, height: null };
  if (!CONTAINER.test(String(node.type ?? ""))) return false;
  if (width == null || height == null || width > ICON_MAX_SIZE || height > ICON_MAX_SIZE) return false;
  const r = vectorOnly(node);
  return r.ok && r.hasVector;
}

/** Outermost icons and every image layer, in document order. */
function findAssetTargets(root: ReadNodeResult) {
  const targets: { node: ReadNodeResult; kind: "png" | "svg" }[] = [];
  const walk = (node: ReadNodeResult) => {
    if (IMAGE.test(String(node.type ?? ""))) {
      targets.push({ node, kind: "png" });
    } else if (isIconRoot(node)) {
      targets.push({ node, kind: "svg" });
      return;
    }
    node.children.forEach(walk);
  };
  walk(root);
  return targets;
}

/** The library would export on every node if asked; we export selectively afterwards instead. */
function withoutAssets(request: unknown) {
  const r = request as Record<string, unknown>;
  return { ...r, image: { ...(r.image as object), enabled: false }, icons: { enabled: false } };
}

function log(msg: string) {
  console.info(`[figma-fast] ${msg}`);
}

/** Find the scrollable layers container and return geometry + optionally set scrollTop. */
async function layersScroll(page: Page, absolute?: number) {
  return page.evaluate((abs) => {
    const anyRow = document.querySelector('[data-testid="objects-panel"] [role="row"]') as HTMLElement | null;
    let el = anyRow as HTMLElement | null;
    while (el) {
      const oy = getComputedStyle(el).overflowY;
      if (el.scrollHeight > el.clientHeight + 4 && (oy === "auto" || oy === "scroll")) break;
      el = el.parentElement;
    }
    const rowHeight = anyRow ? anyRow.getBoundingClientRect().height : 32;
    if (!el) return { top: 0, max: 0, client: 0, rowHeight };
    if (abs != null) el.scrollTop = Math.max(0, abs);
    return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight, client: el.clientHeight, rowHeight };
  }, absolute);
}

async function renderedRows(page: Page): Promise<TreeRow[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="objects-panel"] [role="row"]')).map((r) => ({
      id: (r.querySelector('[data-testid$="-layers-panel-row"]')?.getAttribute("data-testid") ?? "").replace(
        /-layers-panel-row$/,
        ""
      ),
      level: Number(r.getAttribute("aria-level") ?? "0"),
      index: Number(r.getAttribute("data-fpl-tree-row-index") ?? "0")
    }))
  );
}

async function panelSignature(page: Page): Promise<string> {
  return page.evaluate(() => {
    const p = document.querySelector('[data-testid="properties-panel"]') as HTMLElement | null;
    return p ? p.innerText.slice(0, 600) : "";
  });
}

export class FastFigmaNodeSource extends ScrollingFigmaNodeSource {
  private children = new Map<string, string[]>();
  private rowIndex = new Map<string, number>();
  private stats = { nodes: 0, started: 0 };
  private capturer: AssetCapturer | null = null;
  private fastReader: { source: object; reader: Reader; reset: () => void } | null = null;
  /** Set by figma.ts before each run. */
  exportAssets = false;

  /** One scroll pass over the fully expanded layers panel → parent/child map. */
  private async buildTreeMap(page: Page) {
    const t0 = Date.now();
    const seen = new Map<number, TreeRow>();
    let pos = await layersScroll(page, 0);
    await page.waitForTimeout(120);
    for (let guard = 0; guard < 500; guard++) {
      for (const r of await renderedRows(page)) if (r.id) seen.set(r.index, r);
      if (pos.max === 0 || pos.top >= pos.max) break;
      pos = await layersScroll(page, pos.top + Math.max(100, Math.floor(pos.client * 0.8)));
      await page.waitForTimeout(80);
    }
    const rows = [...seen.values()].sort((a, b) => a.index - b.index);
    this.children.clear();
    this.rowIndex.clear();
    const stack: TreeRow[] = [];
    for (const r of rows) {
      this.rowIndex.set(r.id, r.index);
      this.children.set(r.id, this.children.get(r.id) ?? []);
      while (stack.length && stack[stack.length - 1].level >= r.level) stack.pop();
      const parent = stack[stack.length - 1];
      if (parent && parent.level === r.level - 1) this.children.get(parent.id)!.push(r.id);
      stack.push(r);
    }
    log(`layer tree mapped: ${rows.length} rows in ${Date.now() - t0} ms`);
  }

  private countSubtree(nodeId: string): number {
    return 1 + (this.children.get(nodeId) ?? []).reduce((sum, id) => sum + this.countSubtree(id), 0);
  }

  async revealRow(page: Page, nodeId: string): Promise<boolean> {
    const row = page.locator(rowSelector(nodeId));
    if ((await row.count()) > 0) {
      await row.first().scrollIntoViewIfNeeded().catch(() => {});
      return true;
    }
    const index = this.rowIndex.get(nodeId);
    if (index != null) {
      const geo = await layersScroll(page);
      await layersScroll(page, index * geo.rowHeight - geo.client / 3);
      try {
        await row.first().waitFor({ state: "attached", timeout: 600 });
        await row.first().scrollIntoViewIfNeeded().catch(() => {});
        return true;
      } catch {
        // fall through to the slow linear scan
      }
    }
    return super.revealRow(page, nodeId);
  }

  /** Click a layer row and wait until the properties panel shows it. */
  private async selectRow(page: Page, nodeId: string): Promise<Locator | null> {
    let t0 = Date.now();
    if (!(await this.revealRow(page, nodeId))) return null;
    const row: Locator = page.locator(rowSelector(nodeId)).first();
    const before = await panelSignature(page);
    const tReveal = Date.now() - t0;
    t0 = Date.now();
    try {
      // A direct mouse click skips Playwright's actionability checks (~300 ms per
      // click on Figma's busy canvas page); fall back to a normal click if needed.
      const box = await row.boundingBox();
      if (box && box.width > 0 && box.height > 0) await page.mouse.click(box.x + Math.min(box.width / 2, 120), box.y + box.height / 2);
      else await row.click({ timeout: 3000 });
    } catch {
      try {
        await row.click({ force: true, timeout: 3000 });
      } catch {
        return null;
      }
    }
    const tClick = Date.now() - t0;
    t0 = Date.now();
    // Wait for the properties panel to show the new selection instead of a fixed 500 ms.
    const deadline = Date.now() + PANEL_CHANGE_TIMEOUT;
    await page.waitForTimeout(40);
    while (Date.now() < deadline && (await panelSignature(page)) === before) await page.waitForTimeout(40);
    await page.waitForTimeout(60); // let the remaining sections settle
    if (PROFILE) log(`profile select ${nodeId}: reveal ${tReveal} · click ${tClick} · panel ${Date.now() - t0} ms`);
    return row;
  }

  async buildNodeReader(page: Page, seedNodeId: string, request: unknown) {
    this.stats = { nodes: 0, started: Date.now() };
    this.capturer = null;
    this.fastReader = null;
    await this.expandSubtree(page);
    progress.step("Layer tree expanded");
    await this.buildTreeMap(page);
    const total = this.children.has(seedNodeId) ? this.countSubtree(seedNodeId) : 0;
    progress.step(`Layer tree mapped (${total || "?"} nodes in frame)`);
    await this.revealRow(page, seedNodeId);
    await page.waitForTimeout(300);
    // Skip ScrollingFigmaNodeSource.buildNodeReader (it would expand again) and go to the library's.
    const libraryBuild = Object.getPrototypeOf(ScrollingFigmaNodeSource.prototype).buildNodeReader;
    const readTree = await libraryBuild.call(this, page, seedNodeId, withoutAssets(request));
    if (!readTree) return readTree;
    return async (nodeId: string) => {
      progress.startCounter("Reading nodes", total);
      const result = (await readTree(nodeId)) as ReadNodeResult | null;
      const secs = (Date.now() - this.stats.started) / 1000;
      log(`${this.stats.nodes} nodes, ${(secs / Math.max(1, this.stats.nodes)).toFixed(2)} s/node incl. tree mapping`);
      progress.endCounter(`Read ${this.stats.nodes} nodes`);
      if (result && this.exportAssets) await this.exportAssetsPass(page, result);
      else progress.skip("Asset export");
      return result;
    };
  }

  private async exportAssetsPass(page: Page, root: ReadNodeResult) {
    const targets = findAssetTargets(root);
    const pngs = targets.filter((t) => t.kind === "png").length;
    progress.note(`assets found: ${targets.length} (${pngs} image PNG, ${targets.length - pngs} icon SVG)`);
    if (!this.capturer || targets.length === 0) {
      progress.step("Assets exported (none found)");
      return;
    }
    progress.startCounter("Exporting assets", targets.length);
    let ok = 0;
    const failed: string[] = [];
    for (const { node, kind } of targets) {
      let data: Buffer | string | null = null;
      if (await this.selectRow(page, node.id)) {
        data = kind === "png" ? await this.capturer.captureImage(page, "PNG") : await this.capturer.captureSvgCode(page);
      }
      if (data) {
        ok++;
        if (kind === "png") node.image = data as Buffer;
        else node.svgCode = data as string;
      } else {
        failed.push(`${node.name ?? node.id} (${node.id})`);
      }
      progress.tick();
    }
    if (failed.length) progress.note(`could not export: ${failed.join(", ")}`);
    progress.endCounter(`Exported ${ok}/${targets.length} assets`);
  }

  async readChildIds(page: Page, nodeId: string): Promise<string[]> {
    const known = this.children.get(nodeId);
    return known ?? super.readChildIds(page, nodeId);
  }

  async expandAndListChildren(page: Page, nodeId: string): Promise<string[]> {
    const known = this.children.get(nodeId);
    if (known) return known;
    return (Object.getPrototypeOf(ScrollingFigmaNodeSource.prototype).expandAndListChildren as Function).call(
      this,
      page,
      nodeId
    );
  }

  /** Shared browser in long-running servers (see warm-browser.ts); the CLI keeps the one-shot browser. */
  async withPage(request: { session: { credential: string } }, url: string, run: (page: Page) => Promise<unknown>) {
    if (!isWarmEnabled()) return super.withPage(request, url, run);
    return withWarmPage(request.session.credential, async (page, reused) => {
      progress.step(reused ? "Browser reused (warm)" : "Browser launched");
      const response = await page.goto(url, { waitUntil: "commit", timeout: 120_000 });
      if (response && (response.status() === 401 || response.status() === 403)) return { status: "session-expired" };
      if (response && response.status() === 404) return { status: "not-found-or-no-access" };
      const layers = '[data-testid$="-layers-panel-row"]';
      let state: "opened" | "login";
      try {
        state = await waitForFileOrLogin(page, layers, 90_000);
      } catch {
        // Figma occasionally stalls on a blank page; a reload in the same tab is cheaper than failing.
        progress.note("Figma file did not open within 90s; reloading once");
        await page.reload({ waitUntil: "commit", timeout: 120_000 });
        state = await waitForFileOrLogin(page, layers, 120_000);
      }
      if (state === "login") {
        progress.note("Figma asked to sign in; the saved session has expired");
        return { status: "session-expired" };
      }
      progress.step("Figma file opened");
      return run(page);
    });
  }

  /**
   * Same idea as ScrollingFigmaNodeSource.expandSubtree (Enter walks one level down),
   * but waits for the layers panel to change instead of a fixed 700 ms per level.
   */
  async expandSubtree(page: Page) {
    const signature = () =>
      page.evaluate(() => {
        const rows = document.querySelectorAll('[data-testid="objects-panel"] [role="row"]');
        let el = rows[0] as HTMLElement | undefined | null;
        while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)))
          el = el.parentElement;
        return `${rows.length}|${el ? el.scrollHeight : 0}`;
      });
    // Give the URL's selection a moment to land in the properties panel.
    await page
      .locator('[data-testid="properties-panel"]')
      .first()
      .waitFor({ timeout: 3000 })
      .catch(() => {});
    await page.waitForTimeout(400);
    let stable = 0;
    for (let i = 0; i < 40 && stable < 2; i++) {
      const before = await signature();
      await page.keyboard.press("Enter");
      const deadline = Date.now() + 600;
      let changed = false;
      while (Date.now() < deadline) {
        await page.waitForTimeout(80);
        if ((await signature()) !== before) {
          changed = true;
          break;
        }
      }
      if (changed) await page.waitForTimeout(120);
      stable = changed ? 0 : stable + 1;
    }
    await page.keyboard.press("Escape").catch(() => {});
  }

  /** Each node gets a fresh properties snapshot (see fastInspectionReader). */
  async readSelectedNodeData(page: Page, row: Locator, reader: Reader, ...rest: unknown[]): Promise<unknown> {
    if (this.fastReader?.reader === reader) this.fastReader.reset();
    return super.readSelectedNodeData(page, row, reader, ...rest);
  }

  /**
   * The layers panel is virtualized: selecting a row can make Figma re-render or
   * scroll the list, so the row we clicked may no longer be in the DOM when its
   * name is read (the library then waits 30 s and the whole extraction fails).
   * Bring the row back and retry once; if it still fails, skip just this layer.
   */
  private async readSelectedWithRetry(
    page: Page,
    nodeId: string,
    row: Locator,
    reader: Reader,
    assetReader: unknown,
    request: unknown
  ): Promise<{ type?: string } | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      let current = row;
      if (attempt > 0 || (await row.count()) === 0) {
        const again = await this.selectRow(page, nodeId);
        if (!again) break;
        current = again;
      }
      try {
        return (await this.readSelectedNodeData(page, current, reader, assetReader, request)) as { type?: string };
      } catch (error) {
        if (attempt > 0) progress.note(`skipped layer ${nodeId}: ${(error as Error).message.split("\n", 1)[0]}`);
      }
    }
    return null;
  }

  async readNode(page: Page, nodeId: string, libraryReader: Reader, _assetReader: unknown, request: unknown): Promise<unknown> {
    this.capturer ??= new FastAssetCapturer();
    if (!this.fastReader || (this.fastReader.source !== libraryReader && this.fastReader.reader !== libraryReader)) {
      const { reader, reset } = fastInspectionReader(libraryReader);
      this.fastReader = { source: libraryReader, reader, reset };
    }
    const reader = this.fastReader.reader;
    const assetReader = this.capturer;
    const noAssets = withoutAssets(request);
    let t = Date.now();
    const row = await this.selectRow(page, nodeId);
    if (!row) return null;
    const tSelect = Date.now() - t;
    t = Date.now();

    const data = await this.readSelectedWithRetry(page, nodeId, row, reader, assetReader, noAssets);
    if (!data) return null;
    const tRead = Date.now() - t;
    this.stats.nodes++;
    progress.tick();

    t = Date.now();
    const childIds = await this.expandAndListChildren(page, nodeId);
    if (PROFILE) log(`profile ${nodeId} ${data.type}: select ${tSelect} ms · read ${tRead} ms · children ${Date.now() - t} ms`);
    const children: unknown[] = [];
    for (const childId of childIds) {
      const child = await this.readNode(page, childId, reader, assetReader, noAssets);
      if (child) children.push(child);
    }

    const isPrimitive = PRIMITIVE_TYPES.test(String(data.type ?? ""));
    if (childIds.length === 0 && !isPrimitive && (reader.supportsHiddenTextChild?.() ?? false)) {
      const th = Date.now();
      const hidden = await this.readHiddenTextChild(page, nodeId, reader, assetReader, noAssets);
      if (PROFILE) log(`profile ${nodeId} hidden-text probe ${Date.now() - th} ms`);
      if (hidden) children.push(hidden);
    }

    return { id: nodeId, ...data, children };
  }
}
