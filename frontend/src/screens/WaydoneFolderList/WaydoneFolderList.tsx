// Generated from Figma WAYDONE › "sidebar " (node 1:1674) via the
// figma-design-context extractor (design id: waydone-1-1674).
import { useState } from "react";
import styles from "./WaydoneFolderList.module.scss";

export const figmaUrl = "https://www.figma.com/design/h4QK8C1FFmIoGEl8lcnodE/WAYDONE?node-id=1-1674";

type Status = "Pending" | "Completed";

interface DocumentRow {
  id: number;
  name: string;
  uploadDate: string;
  status: Status;
}

const ROWS: DocumentRow[] = [
  { id: 1, name: "Invoice1.Pdf", uploadDate: "10-09-2024", status: "Pending" },
  { id: 2, name: "Invoice2.Pdf", uploadDate: "10-09-2024", status: "Completed" },
  { id: 3, name: "Invoice3.Pdf", uploadDate: "10-09-2024", status: "Completed" },
  { id: 4, name: "Invoice4.Pdf", uploadDate: "10-09-2024", status: "Completed" }
];

/* ---- Icons (vector shapes approximated; sizes/colours from the extraction) ---- */

const ChevronDown = () => (
  <svg width="10" height="5" viewBox="0 0 10 5" fill="none" aria-hidden="true">
    <path d="M1 .5 5 4.5 9 .5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SearchIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
    <path d="m20.5 20.5-3.6-3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const FilterIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5.4 3h13.2c1.1 0 2 .9 2 2v1.6c0 .6-.3 1.3-.7 1.7l-4.3 3.8c-.5.4-.8 1.1-.8 1.7v4.3c0 .5-.3 1.1-.8 1.4l-1.4.9c-1.3.8-3.1-.1-3.1-1.7v-4.9c0-.5-.3-1.2-.6-1.6L5 8.3c-.4-.4-.6-1-.6-1.5V5c0-1.1.9-2 2-2Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const UploadIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M9 17v-6l-2 2M9 11l2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path
      d="M21 10v5c0 5-2 7-7 7H8c-5 0-7-2-7-7V9c0-5 2-7 7-7h5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform="translate(1 0)"
    />
    <path d="M22 10h-4c-3 0-4-1-4-4V2l8 8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3v13m0 0 4-4.5M12 16l-4-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 15c0 2.8 0 4.2.9 5.1.9.9 2.3.9 5.1.9h6c2.8 0 4.2 0 5.1-.9.9-.9.9-2.3.9-5.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const DeleteIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M7.5 1.7h5a.8.8 0 0 1 0 1.6h-5a.8.8 0 0 1 0-1.6ZM2.5 4.6h15a.8.8 0 0 1 0 1.6h-1.1l-.7 9.6c-.1 1.4-1.3 2.5-2.7 2.5H7c-1.4 0-2.6-1.1-2.7-2.5l-.7-9.6H2.5a.8.8 0 0 1 0-1.6Zm5.8 3.6a.7.7 0 0 0-.7.7v5a.7.7 0 0 0 1.4 0v-5a.7.7 0 0 0-.7-.7Zm3.4 0a.7.7 0 0 0-.7.7v5a.7.7 0 0 0 1.4 0v-5a.7.7 0 0 0-.7-.7Z" />
  </svg>
);

const DotsIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="4.5" cy="12" r="2.25" />
    <circle cx="12" cy="12" r="2.25" />
    <circle cx="19.5" cy="12" r="2.25" />
  </svg>
);

const RefreshIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M14 8.6A6 6 0 1 1 12.2 3.7M12.6 1.3v2.8H9.8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FolderIcon = () => (
  // "folder 1" is an image layer (16×16) in Figma — redrawn as a vector. TODO: export the real asset.
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M1 3.5C1 2.7 1.7 2 2.5 2h3.6l1.6 1.6h5.8c.8 0 1.5.7 1.5 1.5v7.4c0 .8-.7 1.5-1.5 1.5h-11C1.7 14 1 13.3 1 12.5v-9Z" fill="#2698EB" />
    <path d="M1 5.6h14v6.9c0 .8-.7 1.5-1.5 1.5h-11C1.7 14 1 13.3 1 12.5V5.6Z" fill="#5CB6F5" />
  </svg>
);

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className={styles.checkboxCell}>
      <input type="checkbox" className={styles.checkboxInput} checked={checked} onChange={onChange} aria-label={label} />
      <span className={styles.checkbox} aria-hidden="true">
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
          <path d="M1 4 3.8 6.6 9 1" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  );
}

function StatusPill({ status }: { status: Status }) {
  return <span className={`${styles.status} ${status === "Pending" ? styles.pending : styles.completed}`}>{status}</span>;
}

export default function WaydoneFolderList() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [tooltipFor, setTooltipFor] = useState<number | null>(1); // Figma shows the tooltip open on the pending row

  const rows = ROWS.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <span className={styles.crumb}>
          Home <ChevronDown />
        </span>
        <span className={styles.crumbActive}>Information Center</span>
      </nav>

      <header className={styles.toolbar}>
        <div className={styles.titleGroup}>
          <span className={styles.countBadge}>24</span>
          <h1 className={styles.title}>Folder List</h1>
        </div>

        <div className={styles.actions}>
          <label className={styles.search}>
            <SearchIcon />
            <input
              className={styles.searchInput}
              placeholder="Search by Floder name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button type="button" className={styles.filterButton} aria-label="Filter">
            <FilterIcon />
          </button>
          <button type="button" className={styles.uploadButton}>
            <UploadIcon />
            Upload
          </button>
        </div>
      </header>

      <div className={styles.table} role="table" aria-label="Documents">
        <div className={styles.headerRow} role="row">
          <Checkbox checked={allSelected} onChange={toggleAll} label="Select all" />
          <span role="columnheader">Documents</span>
          <span role="columnheader">Upload date</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Action</span>
        </div>

        {rows.map((row) => (
          <div className={styles.row} role="row" key={row.id}>
            <Checkbox checked={selected.has(row.id)} onChange={() => toggle(row.id)} label={`Select ${row.name}`} />
            <span className={styles.docCell} role="cell">
              <span className={styles.folderBadge}>
                <FolderIcon />
              </span>
              {row.name}
            </span>
            <span className={styles.cellText} role="cell">
              {row.uploadDate}
            </span>
            <span role="cell">
              <StatusPill status={row.status} />
            </span>
            <span className={styles.actionCell} role="cell">
              <button type="button" className={styles.iconButton} aria-label={`Download ${row.name}`}>
                <DownloadIcon />
              </button>
              <button type="button" className={styles.iconButton} aria-label={`Delete ${row.name}`}>
                <DeleteIcon />
              </button>
              <span className={styles.moreWrap}>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label="More actions"
                  aria-expanded={tooltipFor === row.id}
                  onClick={() => setTooltipFor(tooltipFor === row.id ? null : row.id)}
                >
                  <DotsIcon />
                </button>
                {tooltipFor === row.id && (
                  <div className={styles.tooltip} role="menu">
                    <span className={styles.tooltipArrow} aria-hidden="true" />
                    <div className={styles.tooltipBody}>
                      {/* Layer text is the placeholder "Text" in Figma */}
                      <p className={styles.tooltipText}>Text</p>
                      <button type="button" className={styles.refreshButton} role="menuitem">
                        <RefreshIcon />
                        Refresh
                      </button>
                    </div>
                  </div>
                )}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
