import type { ComponentType } from "react";

// Generated screens live in src/screens/<ScreenName>/<ScreenName>.tsx (+ .module.scss).
// Every folder with a default-exported component is picked up automatically:
//   - the title comes from the folder name ("LlmModelList" → "Llm Model List")
//   - the size is measured from the rendered component (see ScreenShowcase)
//   - an optional `export const figmaUrl = "…"` adds an "Open in Figma" link

interface ScreenModule {
  default: ComponentType;
  figmaUrl?: string;
}

export interface GeneratedScreen {
  name: string;
  title: string;
  figmaUrl?: string;
  Component: ComponentType;
}

const modules = import.meta.glob<ScreenModule>("./*/*.tsx", { eager: true });

const toTitle = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2");

export const generatedScreens: GeneratedScreen[] = Object.entries(modules)
  .filter(([, mod]) => typeof mod.default === "function")
  .map(([path, mod]) => {
    const name = path.split("/")[1];
    return { name, title: toTitle(name), figmaUrl: mod.figmaUrl, Component: mod.default };
  })
  .sort((a, b) => a.title.localeCompare(b.title));
