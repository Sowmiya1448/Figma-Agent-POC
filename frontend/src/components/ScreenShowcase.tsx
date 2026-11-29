import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { generatedScreens } from "../screens/registry";

/**
 * Scales a screen to fit the available area (or shows it at 100%).
 * The screen's natural size is measured from the rendered component,
 * so no size metadata is needed.
 */
function Stage({ fit, children }: { fit: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);

  // Measure the component at its natural size (transforms don't affect offsetWidth/Height).
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () =>
      setSize((prev) =>
        prev.width === el.offsetWidth && prev.height === el.offsetHeight
          ? prev
          : { width: el.offsetWidth, height: el.offsetHeight }
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = outer.current;
    if (!el || !size.width || !size.height) return;
    const update = () => {
      const pad = 32;
      const s = Math.min((el.clientWidth - pad) / size.width, (el.clientHeight - pad) / size.height);
      setScale(fit ? Math.max(0.1, Math.min(1, s)) : 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, fit]);

  return (
    <div ref={outer} className={`sc-stage${fit ? " fit" : ""}`}>
      <div className="sc-frame" style={{ width: size.width * scale, height: size.height * scale }}>
        <div
          ref={inner}
          style={{ width: "max-content", transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          {children}
        </div>
      </div>
      <div className="sc-scale">{Math.round(scale * 100)}%</div>
    </div>
  );
}

export function ScreenShowcase() {
  const [screenName, setScreenName] = useState(generatedScreens[0]?.name ?? "");
  const [fit, setFit] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const screen = generatedScreens.find((s) => s.name === screenName);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  if (!screen) {
    return (
      <div className="empty">
        No generated screens yet. Ask Copilot/Claude: <em>“Use extract_design on &lt;Figma URL&gt; and create the
        React screen in frontend/src/screens/&lt;Name&gt;/.”</em>
      </div>
    );
  }

  const { Component, figmaUrl } = screen;

  return (
    <div className={`sc${expanded ? " sc-expanded" : ""}`}>
      <div className="sc-toolbar">
        <select value={screenName} onChange={(e) => setScreenName(e.target.value)} title="Screen">
          {generatedScreens.map((s) => (
            <option key={s.name} value={s.name}>
              {s.title}
            </option>
          ))}
        </select>
        {figmaUrl && (
          <a className="sc-link" href={figmaUrl} target="_blank" rel="noreferrer">
            Open in Figma ↗
          </a>
        )}
        <span className="sc-spacer" />
        <button className="sc-btn" onClick={() => setFit((f) => !f)} title="Toggle fit to screen / actual size">
          {fit ? "100%" : "Fit to screen"}
        </button>
        <button className="sc-btn sc-primary" onClick={() => setExpanded((x) => !x)} title="Esc to minimize">
          {expanded ? "⤡ Minimize" : "⤢ Expand"}
        </button>
      </div>

      <Stage key={screen.name} fit={fit}>
        <Component />
      </Stage>
    </div>
  );
}

export const generatedScreenCount = generatedScreens.length;
