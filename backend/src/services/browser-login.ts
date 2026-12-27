import os from "node:os";
import path from "node:path";
import { chromium, type BrowserContext } from "playwright";
import type { FigmaSession } from "@figtools/core";

// Interactive Figma sign-in using the user's installed Chrome (or Edge).
//
// Why not the library's PlaywrightLogin? It launches Playwright's bundled
// Chromium in automation mode, and Google refuses "Sign in with Google" there
// ("This browser or app may not be secure"). A real Chrome with a dedicated
// profile and without the automation banner is treated as a normal browser.
//
// The profile lives in ~/.figma-scraper/browser-profile, so after the first
// sign-in a re-login usually completes instantly without typing anything.
// The user always signs in themselves; no credentials pass through this code.

const PROFILE_DIR = path.join(os.homedir(), ".figma-scraper", "browser-profile");
const CHANNELS = ["chrome", "msedge"] as const;

async function launch(): Promise<BrowserContext> {
  let lastError: unknown;
  for (const channel of CHANNELS) {
    try {
      const context = await chromium.launchPersistentContext(PROFILE_DIR, {
        channel,
        headless: false,
        viewport: null,
        ignoreDefaultArgs: ["--enable-automation"],
        args: ["--disable-blink-features=AutomationControlled"]
      });
      console.info(`[figma-auth] Opened ${channel === "chrome" ? "Google Chrome" : "Microsoft Edge"}.`);
      return context;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const isSignedInUrl = (u: URL) =>
  u.hostname === "www.figma.com" && /^\/(files|design|file|board|proto)\b/.test(u.pathname);

// How long to wait for the user to finish signing in. 0 waits forever.
const LOGIN_TIMEOUT_MS = Number(process.env.FIGMA_LOGIN_TIMEOUT_MS ?? 5 * 60_000);

export async function authenticateWithInstalledBrowser(): Promise<FigmaSession> {
  const context = await launch();
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto("https://www.figma.com/login");
    console.info("[figma-auth] Sign in to Figma in the browser window (Google sign-in works here).");
    await page.waitForURL((url) => isSignedInUrl(url), { timeout: LOGIN_TIMEOUT_MS });
    // Give Figma a moment to finish setting its auth cookies.
    await page.waitForTimeout(2000);
    const cookies = await context.cookies();
    return { credential: JSON.stringify(cookies) };
  } finally {
    await context.close();
  }
}
