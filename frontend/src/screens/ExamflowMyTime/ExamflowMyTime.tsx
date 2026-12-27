// Built from Figma "Onboarding / Calendar / Profile / Dashboard EPIC – Examflow"
// › "main.flex-1" (node 3990:45903), onboarding step "My Time". Design id: examflow-3990-45903.
// Sizes, colours, fonts, radii, paddings and gaps come from the extracted JSON.
//
// ASSUMED (Figma exposed the instance text only as "Text"/"Button", or not at all):
//   - button copy "Add Activity", "Back", "Save & Continue" (sized to the text boxes in the JSON)
//   - slider labels "Less focus" / "Balanced" / "More focus" and the star icon next to the last one
//   - the "Weekly Availability" help text and the start-time options
//   - slider range 0–5 h per week per subject (2.5 h sits at the middle, as drawn)
// The subject emoji are rendered as text (flags as small SVGs): Figma's PNG export of those layers came out blank.
import { useState, type CSSProperties, type ReactNode } from "react";
import styles from "./ExamflowMyTime.module.scss";
import addIcon from "./assets/icon-add.svg";
import minusIcon from "./assets/stepper-minus.svg";
import plusIcon from "./assets/stepper-plus.svg";
import slotFreeIcon from "./assets/slot-free.svg";
import slotAvailableIcon from "./assets/slot-available.svg";
import caretDown from "./assets/caret-down.svg";
import chevronRight from "./assets/chevron-right.svg";

export const figmaUrl =
  "https://www.figma.com/design/t2pXBQReS2H9zXvmVVsICX/Onboarding-Calendar-Profile-Dashboard-EPIC---Examflow-MVP-MLP--AOS-?node-id=3990-45903";

const MAX_HOURS = 5; // ASSUMED slider maximum
const STEP = 0.5;

// Flag emoji don't render on Windows (they show as "IE"/"FR"), so the flags are drawn.
const flag = (colors: [string, string, string]) => (
  <svg width="18" height="12" viewBox="0 0 3 2" aria-hidden="true">
    {colors.map((c, i) => (
      <rect key={c} x={i} width="1" height="2" fill={c} />
    ))}
  </svg>
);

const SUBJECTS: { name: string; emoji: ReactNode }[] = [
  { name: "Maths", emoji: "📐" },
  { name: "English", emoji: "📖" },
  { name: "Irish", emoji: flag(["#169B62", "#FFFFFF", "#FF883E"]) },
  { name: "French", emoji: flag(["#0055A4", "#FFFFFF", "#EF4135"]) },
  { name: "Biology", emoji: "🧬" },
  { name: "Geography", emoji: "📍" },
];

const START_TIMES = ["15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"]; // ASSUMED

type Slot = "free" | "available";
type Day = { day: string; school: boolean; slots: Slot[] };

// Weekdays: before school · school (2 columns) · after school.
// Weekends: before · 2 daytime slots · after.
const INITIAL_DAYS: Day[] = [
  { day: "Mon", school: true, slots: ["free", "available"] },
  { day: "Tue", school: true, slots: ["free", "available"] },
  { day: "Wed", school: true, slots: ["free", "available"] },
  { day: "Thu", school: true, slots: ["free", "available"] },
  { day: "Fri", school: true, slots: ["free", "free"] },
  { day: "Sat", school: false, slots: ["free", "available", "free", "free"] },
  { day: "Sun", school: false, slots: ["free", "available", "free", "free"] },
];

const clamp = (h: number) => Math.min(MAX_HOURS, Math.max(0, Math.round(h / STEP) * STEP));

function StarIcon() {
  // TODO: Figma vector "Group 128 › Vector" (14×14, #583293) was not exportable; drawn by hand.
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M7 1.2l1.75 3.55 3.92.57-2.84 2.77.67 3.9L7 10.15 3.5 11.99l.67-3.9L1.33 5.32l3.92-.57L7 1.2z"
        fill="#583293"
      />
    </svg>
  );
}

interface SubjectRowProps {
  name: string;
  emoji: ReactNode;
  hours: number;
  onChange: (hours: number) => void;
}

function SubjectRow({ name, emoji, hours, onChange }: SubjectRowProps) {
  const pct = (hours / MAX_HOURS) * 100;
  const level = pct < 100 / 3 ? 0 : pct <= 200 / 3 ? 1 : 2;
  const labelClass = (i: number) => `${styles.focusLabel} ${level === i ? styles.focusLabelActive : ""}`;

  return (
    <li className={styles.subject}>
      <div className={styles.subjectTop}>
        <span className={styles.subjectName}>
          <span className={styles.emoji} aria-hidden="true">
            {emoji}
          </span>
          {name}
        </span>
        <div className={styles.hoursControl}>
          <div className={styles.stepper}>
            <button type="button" className={styles.stepButton} onClick={() => onChange(clamp(hours - STEP))} aria-label={`Less ${name}`}>
              <img src={minusIcon} alt="" width={28} height={28} />
            </button>
            <input
              className={styles.hoursInput}
              value={hours.toFixed(1).replace(/\.0$/, "")}
              inputMode="decimal"
              aria-label={`${name} hours per week`}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!Number.isNaN(v)) onChange(clamp(v));
              }}
            />
            <button type="button" className={styles.stepButton} onClick={() => onChange(clamp(hours + STEP))} aria-label={`More ${name}`}>
              <img src={plusIcon} alt="" width={28} height={28} />
            </button>
          </div>
          <span className={styles.hoursUnit}>hours</span>
        </div>
      </div>

      <div className={styles.slider} style={{ "--pct": `${pct}%` } as CSSProperties}>
        <div className={styles.track}>
          <div className={styles.fill} />
          {[0, 50, 100].map((tick) => (
            <span
              key={tick}
              className={`${styles.tick} ${tick <= pct ? styles.tickOn : ""}`}
              style={{ left: `${tick}%` }}
            />
          ))}
          <div className={styles.thumb} />
        </div>
        <input
          type="range"
          className={styles.range}
          min={0}
          max={MAX_HOURS}
          step={STEP}
          value={hours}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          aria-label={`${name} priority`}
        />
      </div>
      <div className={styles.focusLabels}>
        <span className={labelClass(0)}>Less focus</span>
        <span className={labelClass(1)}>Balanced</span>
        <span className={`${labelClass(2)} ${styles.focusLabelIcon}`}>
          <StarIcon />
          More focus
        </span>
      </div>
    </li>
  );
}

export default function ExamflowMyTime() {
  const [hours, setHours] = useState<number[]>(SUBJECTS.map(() => 2.5));
  const [startTime, setStartTime] = useState("");
  const [days, setDays] = useState<Day[]>(INITIAL_DAYS);

  const total = hours.reduce((a, b) => a + b, 0);

  const toggleSlot = (dayIndex: number, slotIndex: number) =>
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIndex
          ? d
          : { ...d, slots: d.slots.map((s, j) => (j === slotIndex ? (s === "free" ? "available" : "free") : s)) }
      )
    );

  const renderSlot = (d: Day, dayIndex: number, slotIndex: number, label: string) => {
    const state = d.slots[slotIndex];
    const on = state === "available";
    return (
      <button
        key={`${d.day}-${slotIndex}`}
        type="button"
        className={`${styles.slot} ${on ? styles.slotOn : ""}`}
        aria-pressed={on}
        aria-label={`${d.day} ${label} ${on ? "available" : "free"}`}
        onClick={() => toggleSlot(dayIndex, slotIndex)}
      >
        <img src={on ? slotAvailableIcon : slotFreeIcon} alt="" width={on ? 16 : 14} height={on ? 16 : 14} />
      </button>
    );
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.intro}>
          <h1 className={styles.title}>My Time</h1>
          <p className={styles.subtitle}>
            Your life comes first, we’ll help you fit study around it. Tell us when you’re free and what’s already in your
            week.
          </p>
        </header>

        <section className={`${styles.card} ${styles.activities}`}>
          <div>
            <h2 className={styles.activitiesTitle}>My Activities</h2>
            <p className={styles.activitiesText}>Add what’s already in your week, and we’ll fit study around it.</p>
          </div>
          <button type="button" className={styles.outlineButton}>
            Add Activity
            <img src={addIcon} alt="" width={20} height={24} />
          </button>
        </section>

        <div className={styles.columns}>
          <section className={`${styles.card} ${styles.subjects}`}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>My Subjects</h2>
              <p className={styles.cardText}>
                Let us know which subjects you’d like to focus more or less on. We’ll use your priorities to build a
                balanced plan. Move the slider or use the +/- to adjust focus.
              </p>
            </div>
            <ul className={styles.subjectList}>
              {SUBJECTS.map((s, i) => (
                <SubjectRow
                  key={s.name}
                  name={s.name}
                  emoji={s.emoji}
                  hours={hours[i]}
                  onChange={(h) => setHours((prev) => prev.map((v, j) => (j === i ? h : v)))}
                />
              ))}
            </ul>
            <div className={styles.total}>
              <span className={styles.totalLabel}>Weekly study time</span>
              <span className={styles.totalValue}>{total.toFixed(1)} hrs</span>
            </div>
          </section>

          <section className={`${styles.card} ${styles.availability}`}>
            <h2 className={styles.cardTitle}>My Availability</h2>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="start-time">
                What time would you usually start studying after school?
              </label>
              <div className={styles.selectWrap}>
                <select
                  id="start-time"
                  className={`${styles.select} ${startTime ? "" : styles.selectEmpty}`}
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                >
                  <option value="" disabled>
                    Select a start time
                  </option>
                  {START_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <img className={styles.caret} src={caretDown} alt="" width={24} height={24} />
              </div>
              <div className={styles.fieldDetails} />
            </div>

            <div className={styles.weekHead}>
              <h3 className={styles.weekTitle}>Weekly Availability</h3>
              {/* ASSUMED copy: the paragraph's text was not exposed by Figma. */}
              <p className={styles.cardText}>
                Tap a time slot to mark when you’re free to study. School hours are blocked out, and you can change this
                any time.
              </p>
            </div>

            <div className={styles.week} role="group" aria-label="Weekly availability">
              <span />
              <span className={styles.colHead}>BEFORE SCHOOL</span>
              <span className={styles.colHeadSpacer} />
              <span className={styles.colHead}>AFTER SCHOOL</span>
              {days.map((d, di) => (
                <div key={d.day} className={styles.weekRow}>
                  <span className={styles.dayLabel}>{d.day}</span>
                  {renderSlot(d, di, 0, "before school")}
                  {d.school ? (
                    <>
                      <span className={styles.school}>School</span>
                      {renderSlot(d, di, 1, "after school")}
                    </>
                  ) : (
                    <>
                      {renderSlot(d, di, 1, "morning")}
                      {renderSlot(d, di, 2, "afternoon")}
                      {renderSlot(d, di, 3, "evening")}
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <button type="button" className={styles.backLink}>
            Back
          </button>
          <button type="button" className={styles.primaryButton}>
            Save &amp; Continue
            <span className={styles.chevron}>
              <img src={chevronRight} alt="" width={24} height={24} />
            </span>
          </button>
        </div>
      </footer>
    </main>
  );
}
