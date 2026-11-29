// Generated from Figma WAYDONE › "sidebar " (node 1:3769) — the LLM Model List panel —
// via the figma-design-context MCP server (design id: sidebar).
import type { CSSProperties } from "react";
import styles from "./LlmModelList.module.scss";

export const figmaUrl = "https://www.figma.com/design/h4QK8C1FFmIoGEl8lcnodE/WAYDONE?node-id=1-3769";

export interface LlmModel {
  name: string;
  isDefault?: boolean;
  status: string;
  provider: string;
  temperature: string;
  identifier: string;
  tokenLimit: string;
  apiKey: string;
  /** Card tint colour from the Figma fill. */
  tint: string;
}

// Content and tints taken from the extracted design, in the order shown in Figma.
const MODELS: LlmModel[] = [
  { name: "E-commerce LLM", isDefault: true, status: "Completed", provider: "Chatgpt-76", temperature: "0.35 temp", identifier: "E-commerce LLM", tokenLimit: "10000", apiKey: "***************", tint: "#E3BCFD" },
  { name: "Finance Insight LLM", status: "Completed", provider: "Alphatext-21", temperature: "0.25 temp", identifier: "Finance Insight LLM", tokenLimit: "10000", apiKey: "***************", tint: "#E2FDBC" },
  { name: "Customer Support LLM", status: "Completed", provider: "Chatgpt-64", temperature: "0.60 temp", identifier: "SupportBuddy LLM", tokenLimit: "8000", apiKey: "***************", tint: "#BCDAFD" },
  { name: "Healthcare NLP LLM", status: "Completed", provider: "MediText-9", temperature: "0.30 temp", identifier: "HealthTalk LLM", tokenLimit: "20000", apiKey: "***************", tint: "#BCFDC8" },
  { name: "Legal Advisor LLM", status: "Completed", provider: "LawAI-12", temperature: "0.20 temp", identifier: "LegalMind LLM", tokenLimit: "18000", apiKey: "***************", tint: "#FDBCBC" },
  { name: "Creative Writer LLM", status: "Completed", provider: "Chatgpt-90", temperature: "0.85 temp", identifier: "MuseWriter LLM", tokenLimit: "120000", apiKey: "***************", tint: "#E5BCFD" }
];

// ASSUMED: tints render at ~40% strength (fill opacity is not exposed to view-only accounts).
const tintStyle = (hex: string) => ({ "--tint": `${hex}66` }) as CSSProperties;

function SearchIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
      <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function AddIcon() {
  // "Huge-icon/interface/outline/add-rectangle" 24×24
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function DotsIcon() {
  // "bi:three-dots" 24×24
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function ModelCard({ model }: { model: LlmModel }) {
  const fields: [string, string][] = [
    ["AI Provider:", model.provider],
    ["Temperature:", model.temperature],
    ["Model Identifier:", model.identifier],
    ["Token limits:", model.tokenLimit],
    ["API Key:", model.apiKey]
  ];
  return (
    <article className={styles.card} style={tintStyle(model.tint)}>
      <div className={styles.cardHeader}>
        <div>
          <h3 className={styles.cardTitle}>
            {model.name}
            {model.isDefault && <span className={styles.defaultTag}>(Default)</span>}
          </h3>
          <span className={styles.status}>{model.status}</span>
        </div>
        <button type="button" className={styles.menuButton} aria-label={`More actions for ${model.name}`}>
          <DotsIcon />
        </button>
      </div>

      <dl className={styles.fields}>
        {fields.map(([label, value]) => (
          <div key={label} className={styles.field}>
            <dt className={styles.fieldLabel}>{label}</dt>
            <dd className={styles.fieldValue}>{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

export default function LlmModelList({ models = MODELS }: { models?: LlmModel[] }) {
  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>LLM Model List</h2>
        <div className={styles.actions}>
          <label className={styles.search}>
            <SearchIcon />
            <input className={styles.searchInput} type="search" placeholder="Search by LLM name" />
          </label>
          <button type="button" className={styles.addButton}>
            <AddIcon />
            Add LLM
          </button>
        </div>
      </header>

      <div className={styles.grid}>
        {models.map((m) => (
          <ModelCard key={m.name} model={m} />
        ))}
      </div>
    </section>
  );
}
