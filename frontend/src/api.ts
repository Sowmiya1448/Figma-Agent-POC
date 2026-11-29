import type { Design, DesignSummary } from "./types";

export interface ExtractResponse {
  ok: true; cached: boolean; id: string; designName: string; nodeCount: number; design: Design;
}

async function handle<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = [body.error, body.message, body.nextStep].filter(Boolean).join(" — ");
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  health: () => fetch("/health").then((r) => r.ok).catch(() => false),
  listDesigns: () => fetch("/api/designs").then((r) => handle<{ designs: DesignSummary[] }>(r)),
  getDesign: (id: string) => fetch(`/api/designs/${encodeURIComponent(id)}`).then((r) => handle<Design>(r)),
  extract: (figmaUrl: string, designId?: string, refresh?: boolean) =>
    fetch("/api/design/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ figmaUrl, designId: designId || undefined, refresh })
    }).then((r) => handle<ExtractResponse>(r))
};
