import { useEffect, useState } from "react";
import { api } from "./api";
import type { Design, DesignNode, DesignSummary } from "./types";
import { DesignPreview } from "./components/DesignPreview";
import { LayerTree } from "./components/LayerTree";
import { Properties } from "./components/Properties";
import { ScreenShowcase, generatedScreenCount } from "./components/ScreenShowcase";

type Tab = "preview" | "json" | "generated";

export default function App() {
  const [backendUp, setBackendUp] = useState<boolean | null>(null);
  const [designs, setDesigns] = useState<DesignSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [design, setDesign] = useState<Design | null>(null);
  const [selected, setSelected] = useState<DesignNode | null>(null);
  const [tab, setTab] = useState<Tab>("preview");
  const [zoom, setZoom] = useState(1);

  const [url, setUrl] = useState("");
  const [designId, setDesignId] = useState("");
  const [refresh, setRefresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const loadList = () => api.listDesigns().then((r) => setDesigns(r.designs)).catch(() => setDesigns([]));

  useEffect(() => {
    api.health().then(setBackendUp);
    loadList();
  }, []);

  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const openDesign = async (id: string) => {
    setActiveId(id);
    setSelected(null);
    try {
      const d = await api.getDesign(id);
      setDesign(d);
      setSelected(d.nodes[0] ?? null);
    } catch (e) {
      setMessage({ kind: "error", text: (e as Error).message });
    }
  };

  const extract = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await api.extract(url.trim(), designId.trim(), refresh);
      setMessage({
        kind: "ok",
        text: r.cached
          ? `Loaded saved copy "${r.id}" (${r.nodeCount} nodes). Figma was not contacted — tick "Re-extract" to refresh.`
          : `Extracted "${r.designName}" → saved as "${r.id}" (${r.nodeCount} nodes).`
      });
      await loadList();
      setActiveId(r.id);
      setDesign(r.design);
      setSelected(r.design.nodes[0] ?? null);
      setTab("preview");
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const root = design?.nodes[0];

  return (
    <div className="app">
      <header>
        <h1>Figma Agent POC</h1>
        <span className={`status ${backendUp ? "up" : backendUp === false ? "down" : ""}`}>
          Backend {backendUp == null ? "…" : backendUp ? "connected" : "offline — run npm run dev in backend/"}
        </span>
      </header>

      <form className="extract" onSubmit={extract}>
        <input
          type="url"
          required
          placeholder="https://www.figma.com/design/FILE_KEY/Name?node-id=1-23"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
        />
        <input
          className="id-input"
          placeholder="design id (optional)"
          value={designId}
          onChange={(e) => setDesignId(e.target.value)}
          disabled={busy}
        />
        <label className="check">
          <input type="checkbox" checked={refresh} onChange={(e) => setRefresh(e.target.checked)} disabled={busy} />
          Re-extract
        </label>
        <button type="submit" disabled={busy || !backendUp}>
          {busy ? `Extracting… ${elapsed}s` : "Extract"}
        </button>
      </form>
      {busy && <div className="note">Playwright is opening the file in Chromium. This usually takes 30–90 seconds.</div>}
      {message && <div className={`note ${message.kind}`}>{message.text}</div>}

      <div className="main">
        <aside className="sidebar">
          <h2>Saved designs</h2>
          {designs.length === 0 && <div className="muted pad">None yet. Extract a Figma frame above.</div>}
          {designs.map((d) => (
            <button
              key={d.id}
              className={`design-item${d.id === activeId ? " active" : ""}`}
              onClick={() => openDesign(d.id)}
            >
              <strong>{d.designName}</strong>
              <span className="muted">
                {d.id} · {d.nodeCount} nodes
              </span>
            </button>
          ))}
          {root && (
            <>
              <h2>Layers</h2>
              <div className="tree">
                <LayerTree node={root} selectedId={selected?.id ?? null} onSelect={setSelected} />
              </div>
            </>
          )}
        </aside>

        <section className="workspace">
          <div className="tabs">
            {(["preview", "json", "generated"] as Tab[]).map((t) => (
              <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                {t === "preview" ? "Extracted preview" : t === "json" ? "JSON" : `Generated screens (${generatedScreenCount})`}
              </button>
            ))}
            {tab === "preview" && root && (
              <span className="zoom">
                <button onClick={() => setZoom((z) => Math.max(0.1, +(z - 0.1).toFixed(1)))}>−</button>
                {Math.round(zoom * 100)}%
                <button onClick={() => setZoom((z) => +(z + 0.1).toFixed(1))}>+</button>
              </span>
            )}
          </div>

          {tab === "preview" &&
            (root ? (
              <div className="canvas">
                <div style={{ zoom }}>
                  <DesignPreview node={root} isRoot selectedId={selected?.id ?? null} onSelect={setSelected} />
                </div>
              </div>
            ) : (
              <div className="empty">Select or extract a design to preview it.</div>
            ))}

          {tab === "json" &&
            (design ? <pre className="json">{JSON.stringify(design, null, 2)}</pre> : <div className="empty">No design selected.</div>)}

          {tab === "generated" && <ScreenShowcase />}
        </section>

        {selected && tab === "preview" && (
          <aside className="inspector">
            <Properties node={selected} />
          </aside>
        )}
      </div>
    </div>
  );
}
