// Generated from Figma WAYDONE › "sidebar " (node 1:3496) via the
// figma-design-context extractor (design id: sidebar).
import { useState, type ReactNode } from "react";
import styles from "./AssistantCreatorConfig.module.scss";

// Exported from Figma by the extractor (get_design_assets → ./assets). File names end in the node id.
import eyeIcon from "./assets/simplification-1-3656.svg";
import publishIcon from "./assets/simplification-1-3650.svg";
import removeIcon from "./assets/simplification-1-3549.svg";
import fontChevron from "./assets/chevron-down-1-3629.svg";
import logoImage from "./assets/w-logo-01-1-1-1-3542.png";
import colorPickerImage from "./assets/color-picker-1-1-1-3648.png";
import normalChevron from "./assets/chevron-down-1-3511.svg";
import sizeChevron from "./assets/chevron-down-1-3515.svg";
import textStyleIcon from "./assets/rich-text-editor-button-1-3518.svg";
import boldIcon from "./assets/icons-states-1-3521.svg";
import italicIcon from "./assets/frame-26631-1-3522.svg";
import underlineIcon from "./assets/frame-26632-1-3523.svg";
import emojiIcon from "./assets/frame-26639-1-3524.svg";
import alignLeftIcon from "./assets/frame-26634-1-3527.svg";
import alignCenterIcon from "./assets/frame-26635-1-3528.svg";
import alignRightIcon from "./assets/frame-26636-1-3529.svg";
import numberedListIcon from "./assets/frame-26637-1-3531.svg";
import bulletListIcon from "./assets/frame-26638-1-3533.svg";

export const figmaUrl = "https://www.figma.com/design/h4QK8C1FFmIoGEl8lcnodE/WAYDONE?node-id=1-3496";

/* ---- Icons Figma would not export for this account (hand-drawn; sizes/colours from the extraction) ---- */

const CodeSquareIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M17 15h-3M10 9l1.2 1c.5.5.8.7.8 1s-.3.5-.8 1L10 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M2 12c0-4.7 0-7.1 1.5-8.5C4.9 2 7.3 2 12 2s7.1 0 8.5 1.5C22 4.9 22 7.3 22 12s0 7.1-1.5 8.5C19.1 22 16.7 22 12 22s-7.1 0-8.5-1.5C2 19.1 2 16.7 2 12Z" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const ProfileAddIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="10" cy="7" r="4" stroke="currentColor" strokeWidth="1.5" />
    <path d="M3 20.5c0-3.3 3.1-6 7-6 1.3 0 2.5.3 3.5.8M19 15v6m3-3h-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const SunIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="4" fill="currentColor" />
    <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const MoonIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18 14.2A6 6 0 0 1 9.8 6a6 6 0 1 0 8.2 8.2Z" />
  </svg>
);

const CheckIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
    <path d="M2 5.2 4.1 7.2 8 2.8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ---- Data (colours copied from the extracted fills) ---- */

interface ThemePreset {
  id: string;
  gradient: string;
}

const PRESETS: ThemePreset[] = [
  { id: "sunset", gradient: "linear-gradient(135deg, #EA2F14 0%, #FB9E3A 50%, #E6521F 100%)" },
  { id: "aurora", gradient: "linear-gradient(135deg, #A04EAE 0%, #4F5DAD 50%, #4F9FE6 100%)" },
  { id: "forest", gradient: "linear-gradient(135deg, #0A3431 0%, #4A9B7F 100%)" },
  { id: "neon", gradient: "linear-gradient(135deg, #3D05DD 0%, #FCB0F3 100%)" }
];

/* ---- Building blocks ---- */

/** An exported Figma asset rendered at the node's size. */
const Asset = ({ src, size, alt = "" }: { src: string; size: number | [number, number]; alt?: string }) => {
  const [w, h] = Array.isArray(size) ? size : [size, size];
  return <img src={src} width={w} height={h} alt={alt} draggable={false} className={styles.asset} />;
};

function ToolButton({ icon, label }: { icon: string; label: string }) {
  return (
    <button type="button" className={styles.tool} aria-label={label}>
      <Asset src={icon} size={20} />
    </button>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${styles.field} ${className ?? ""}`}>
      <h3 className={styles.fieldLabel}>{label}</h3>
      {children}
    </section>
  );
}

function ColorChip({ name, swatch, hex }: { name: string; swatch: string; hex: ReactNode }) {
  return (
    <div className={styles.colorChip}>
      <span className={styles.chipSwatch} style={{ background: swatch }} />
      <span className={styles.chipText}>
        <span className={styles.chipName}>{name}</span>
        <span className={styles.chipHex}>{hex}</span>
      </span>
    </div>
  );
}

export default function AssistantCreatorConfig() {
  const [fillMode, setFillMode] = useState<"fill" | "gradient">("gradient");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [lightModeOn, setLightModeOn] = useState(true);
  const [preset, setPreset] = useState("sunset");
  const [logoShape, setLogoShape] = useState<"circle" | "square">("circle");

  return (
    <div className={styles.page}>
      {/* Header: title + "Copy the Script" */}
      <header className={styles.header}>
        <h1 className={styles.title}>Assistant Creator Configuration</h1>
        <button type="button" className={styles.outlineButton}>
          <CodeSquareIcon />
          Copy the Script
        </button>
      </header>

      {/* Card "Frame 133715" */}
      <main className={styles.card}>
        <div className={styles.cardHeading}>
          <span className={styles.headingIcon}>
            <ProfileAddIcon />
          </span>
          <h2>Assistant Settings</h2>
        </div>

        <div className={styles.columns}>
          {/* ---- Left column ---- */}
          <div className={styles.column}>
            <Field label="Assistant Name">
              <input className={styles.input} placeholder="Ex: Xyloite" />
            </Field>

            <Field label="Assistant Logo">
              <div className={styles.panel}>
                <div className={styles.uploadField}>
                  <div className={styles.logoPreview} data-shape={logoShape}>
                    <Asset src={logoImage} size={[100, 68]} alt="Assistant logo" />
                    <button type="button" className={styles.removeLogo} aria-label="Remove logo">
                      <Asset src={removeIcon} size={24} />
                    </button>
                  </div>

                  <div className={styles.shapePicker} role="radiogroup" aria-label="Logo shape">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={logoShape === "circle"}
                      aria-label="Circle"
                      className={styles.shapeOption}
                      onClick={() => setLogoShape("circle")}
                    >
                      <span className={styles.shapeCircle} />
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={logoShape === "square"}
                      aria-label="Rounded square"
                      className={styles.shapeOption}
                      onClick={() => setLogoShape("square")}
                    >
                      <span className={styles.shapeSquare} />
                    </button>
                  </div>
                </div>
              </div>
            </Field>

            <div className={styles.pairRow}>
              <Field label="Logo Color (background )">
                <div className={styles.inputBox}>
                  <span className={styles.colorValue}>
                    <span className={styles.colorSquare} />
                    Ex: #000000
                  </span>
                  <button type="button" className={styles.colorWheel} aria-label="Pick colour">
                    <span>
                      <Asset src={colorPickerImage} size={12.45} />
                    </span>
                  </button>
                </div>
              </Field>

              <Field label="Assistant Font">
                <label className={styles.inputBox}>
                  <select className={styles.select} defaultValue="">
                    <option value="" disabled>
                      Select Font
                    </option>
                    <option>Inter</option>
                    <option>Montserrat</option>
                    <option>Open Sans</option>
                    <option>Roboto</option>
                  </select>
                  <Asset src={fontChevron} size={24} />
                </label>
              </Field>
            </div>
          </div>

          {/* ---- Right column ---- */}
          <div className={styles.column}>
            <Field label="Welcome Message">
              <div className={`${styles.panel} ${styles.welcomePanel}`}>
                <div className={styles.toolbar}>
                  <button type="button" className={styles.dropdown}>
                    Normal <Asset src={normalChevron} size={16} />
                  </button>
                  <button type="button" className={`${styles.dropdown} ${styles.roboto}`}>
                    14 <Asset src={sizeChevron} size={16} />
                  </button>
                  <span className={styles.divider} />
                  <ToolButton icon={textStyleIcon} label="Text style" />
                  <button type="button" className={styles.tool} aria-label="Text colour">
                    <span className={styles.textColor} />
                  </button>
                  <span className={styles.divider} />
                  <ToolButton icon={boldIcon} label="Bold" />
                  <ToolButton icon={italicIcon} label="Italic" />
                  <ToolButton icon={underlineIcon} label="Underline" />
                  <ToolButton icon={emojiIcon} label="Emoji" />
                  <span className={styles.divider} />
                  <ToolButton icon={alignLeftIcon} label="Align left" />
                  <ToolButton icon={alignCenterIcon} label="Align centre" />
                  <ToolButton icon={alignRightIcon} label="Align right" />
                  <span className={styles.divider} />
                  <ToolButton icon={numberedListIcon} label="Numbered list" />
                  <ToolButton icon={bulletListIcon} label="Bulleted list" />
                </div>

                <div className={styles.messageBody} contentEditable suppressContentEditableWarning>
                  <p className={styles.messageTitle}>Welcome to Xyloite</p>
                  <p className={styles.messageText}>I’m Your Assistant AI. How can i help you ?</p>
                </div>
              </div>
            </Field>

            <Field label="Assistant Color Appearance">
              <div className={`${styles.panel} ${styles.appearancePanel}`}>
                <div className={styles.appearanceRow}>
                  {/* Fill / Gradient + colour chips */}
                  <div className={`${styles.whiteCard} ${styles.colorsCard}`}>
                    <div className={styles.tabsWrap}>
                      <div className={styles.tabs} role="tablist">
                        {(["fill", "gradient"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            role="tab"
                            aria-selected={fillMode === mode}
                            className={styles.tab}
                            onClick={() => setFillMode(mode)}
                          >
                            {mode === "fill" ? "Fill" : "Gradient"}
                          </button>
                        ))}
                      </div>
                      <hr className={styles.rule} />
                    </div>
                    <div className={styles.chips}>
                      <ColorChip
                        name="Linear Color"
                        swatch="linear-gradient(135deg, #EA2F14 0%, #FB9E3A 50%, #E6521F 100%)"
                        hex={<>#D458F3&nbsp;&nbsp;#D45..</>}
                      />
                      <ColorChip name="Secondary Color" swatch="#FFECE5" hex="#D9C9FF" />
                      <ColorChip name="Text Color" swatch="#FAFAFA" hex="#D458F3" />
                    </div>
                  </div>

                  {/* Light / Dark toggle */}
                  <div className={`${styles.whiteCard} ${styles.themeCard}`}>
                    <div className={styles.themeToggle} role="radiogroup" aria-label="Theme">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={theme === "light"}
                        className={styles.themeOption}
                        onClick={() => setTheme("light")}
                      >
                        <SunIcon /> Light
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={theme === "dark"}
                        className={styles.themeOption}
                        onClick={() => setTheme("dark")}
                      >
                        <MoonIcon /> Dark
                      </button>
                    </div>
                    <label className={styles.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={lightModeOn}
                        onChange={(e) => setLightModeOn(e.target.checked)}
                      />
                      <span className={styles.checkbox} aria-hidden="true">
                        {lightModeOn && <CheckIcon />}
                      </span>
                      Turn On Light Mode
                    </label>
                  </div>
                </div>

                <div className={styles.presetRow}>
                  <button type="button" className={`${styles.whiteCard} ${styles.customCard}`}>
                    <span className={styles.customBubbles} aria-hidden="true">
                      <span />
                      <span />
                    </span>
                    Custom
                  </button>

                  <div className={styles.presets} role="radiogroup" aria-label="Colour preset">
                    {PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={preset === p.id}
                        aria-label={p.id}
                        className={styles.preset}
                        onClick={() => setPreset(p.id)}
                      >
                        <span className={styles.presetDot} style={{ background: p.gradient }} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Field>
          </div>
        </div>

        <footer className={styles.actions}>
          <button type="button" className={styles.secondaryButton}>
            <Asset src={eyeIcon} size={24} />
            Preview Assistant
          </button>
          <button type="button" className={styles.primaryButton}>
            <Asset src={publishIcon} size={24} />
            Publish
          </button>
        </footer>
      </main>
    </div>
  );
}
