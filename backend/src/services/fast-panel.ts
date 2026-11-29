import type { Locator, Page } from "playwright";

// Faster replacements for two hot spots in @figtools/core 0.4 (view-only "inspection" mode).
//
// 1. readProperties: the library walks every row of the properties panel with 3–4
//    Playwright round-trips per row, and does the whole walk twice per node
//    (readSize + readStyles). Here the panel is read in ONE page.evaluate and the
//    result is reused for the rest of the node.
// 2. Asset export: same steps as the library's FigmaAssetCapturer, with shorter
//    waits, so a layer Figma refuses to export costs ~6 s instead of ~15–25 s.
//
// Selectors mirror the library's inspection_panel_reader_SELECTORS — re-check
// them if @figtools/core is upgraded.

const SEL = {
  propertyRow: '[data-testid="inspectionPropertyRow"]',
  propertyName: '[data-testid="inspectionPropertyName"]',
  propertyValue: '[data-testid="inspectionPropertyValue"]',
  subHeader: '[class*="inspection_property--subHeader"]'
};

/** All "Section:Name" → value pairs of the properties panel, in one round-trip. */
export async function readPropertiesOnce(panel: Locator): Promise<Map<string, string>> {
  const entries = await panel.evaluate((root, sel) => {
    const out: [string, string][] = [];
    let section: string | null = null;
    for (const el of Array.from(root.querySelectorAll(`${sel.propertyRow}, ${sel.subHeader}`))) {
      if (el.matches(sel.subHeader)) {
        section = el.textContent?.trim() ?? null;
        continue;
      }
      const name = el.querySelector(sel.propertyName)?.textContent?.trim();
      const value = el.querySelector(sel.propertyValue)?.textContent?.trim();
      if (name && value) out.push([section ? `${section}:${name}` : name, value]);
    }
    return out;
  }, SEL);
  return new Map(entries);
}

type AnyReader = Record<string, unknown> & { readProperties?: (panel: Locator) => Promise<Map<string, string>> };

/**
 * Wrap the library's inspection reader so readProperties is one evaluate and is
 * shared by readSize/readStyles of the same node. Call `reset()` before each node.
 */
export function fastInspectionReader<T extends object>(reader: T): { reader: T; reset: () => void } {
  const base = reader as unknown as AnyReader;
  if (typeof base.readProperties !== "function") return { reader, reset: () => {} };
  let cached: Promise<Map<string, string>> | null = null;
  const wrapped = Object.create(reader) as AnyReader;
  wrapped.readProperties = (panel: Locator) => (cached ??= readPropertiesOnce(panel).catch(() => new Map()));
  return { reader: wrapped as unknown as T, reset: () => (cached = null) };
}

// PNG renders of large images can take a while; a failing SVG export is cut off sooner.
const DOWNLOAD_TIMEOUT = { PNG: 15_000, other: 8_000 };

/** Figma's Export panel → file bytes. Same flow as the library, shorter waits. */
export class FastAssetCapturer {
  async captureImage(page: Page, format: string) {
    return this.capture(page, format);
  }

  async captureSvgCode(page: Page) {
    const buffer = await this.capture(page, "SVG");
    const text = buffer?.toString("utf8") ?? "";
    return text.includes("<svg") ? text : null;
  }

  private async capture(page: Page, format: string): Promise<Buffer | null> {
    const propertiesPanel = page.locator('[data-testid="properties-panel"]');
    const exportPanel = page.locator('[data-testid="export-inspection-panel"]');
    try {
      await propertiesPanel.evaluate((el) => (el.scrollTop = el.scrollHeight));
      const addBtn = page.locator('[aria-label="Add export settings"]').first();
      try {
        await addBtn.waitFor({ timeout: 1500 });
      } catch {
        return null;
      }
      await addBtn.click();
      const removeBtn = exportPanel.locator('[aria-label="Remove"]').last();
      if (!(await removeBtn.waitFor({ timeout: 2000 }).then(() => true, () => false))) return null;
      try {
        if (format !== "PNG") {
          const fmtBtn = exportPanel.locator("button").filter({ hasText: "PNG" }).last();
          if ((await fmtBtn.count()) === 0) return null;
          const overlay = page.locator('[data-fpl-floating-overlay="true"]');
          const overlayWait = overlay.waitFor({ state: "visible", timeout: 2500 });
          await fmtBtn.click();
          if (!(await overlayWait.then(() => true, () => false))) return null;
          const option = overlay.locator('[role="option"]').filter({ hasText: format }).first();
          if ((await option.count()) === 0) {
            await page.keyboard.press("Escape");
            return null;
          }
          await option.click();
          await overlay.waitFor({ state: "detached", timeout: 2000 }).catch(() => {});
        }
        const exportBtn = exportPanel.locator("button").filter({ hasText: /^Export/ }).first();
        if ((await exportBtn.count()) === 0) return null;
        const downloadPromise = page.waitForEvent("download", {
          timeout: format === "PNG" ? DOWNLOAD_TIMEOUT.PNG : DOWNLOAD_TIMEOUT.other
        });
        await exportBtn.click();
        const download = await downloadPromise;
        const downloadPath = await download.path();
        if (!downloadPath) return null;
        const { readFile } = await import("node:fs/promises");
        return await readFile(downloadPath);
      } finally {
        await removeBtn.click({ timeout: 2000 }).catch(() => {});
      }
    } catch {
      return null;
    }
  }
}
