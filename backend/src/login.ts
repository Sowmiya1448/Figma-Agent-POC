import { loginToFigma } from "./services/figma.js";
import { logError } from "./logger.js";

console.log("Opening a browser for you to sign in to Figma...");
console.log("Complete sign-in manually. Do not share your Figma password or session cookies.");

try {
  const result = await loginToFigma();
  if (!result.ok) {
    console.error("Figma login/session setup failed:", result.error);
    console.error("See the [figma-auth] lines above for the reason (window closed, timeout, browser not found).");
    process.exitCode = 1;
  } else {
    console.log("Figma session is ready. You can now run the extraction API.");
  }
} catch (error) {
  logError("login", error);
  process.exitCode = 1;
}
