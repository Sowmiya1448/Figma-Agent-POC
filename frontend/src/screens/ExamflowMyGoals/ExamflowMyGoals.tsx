// Built from Figma "Onboarding / Calendar / Profile / Dashboard EPIC – Examflow"
// › "1440w" (node 3990:49680), onboarding step 3 "My Goals (optional)".
// Design id: 1440w. Sizes, fonts and fills come from the extracted JSON.
// Figma exposes instance text only as "Label"/"Title", so the copy was read from a render of the frame.
import { useMemo, useRef, useState, type CSSProperties } from "react";
import styles from "./ExamflowMyGoals.module.scss";
import logo from "./assets/logo-3990-49685.png";
import checkIcon from "./assets/step-5498-15830.svg";
import arrowIcon from "./assets/arrowdropdownfilled-5498-3497.svg";
import removeIcon from "./assets/multiply-3990-49717.png";

export const figmaUrl =
  "https://www.figma.com/design/t2pXBQReS2H9zXvmVVsICX/Onboarding-Calendar-Profile-Dashboard-EPIC---Examflow-MVP-MLP--AOS-?node-id=3990-49680";

interface Course {
  code: string;
  level: string;
  college: string;
}

// Only MI002 is in the design; the rest is SAMPLE data so the search can be tried.
const COURSES: Course[] = [
  { code: "MI002", level: "Arts", college: "Mary Immaculate College" },
  { code: "MI005", level: "Education", college: "Mary Immaculate College" },
  { code: "CK101", level: "Arts", college: "University College Cork" },
  { code: "DN100", level: "Arts", college: "University College Dublin" },
  { code: "GY101", level: "Arts", college: "University of Galway" },
  { code: "LM050", level: "Science", college: "University of Limerick" },
];

// ASSUMED options — the design only shows "Instagram".
const HEAR_ABOUT = ["Instagram", "TikTok", "Friend or family", "School / teacher", "Google search", "Other"];

const MAX_COURSES = 3;
const POINTS_MIN = 0;
const POINTS_MAX = 625;
const POINTS_MARK = 360; // middle label on the slider in the design

const steps = [
  { label: "My Subjects", done: true },
  { label: "My Time", done: true },
  { label: "My Goals", done: false },
];

interface Props {
  onBack?: () => void;
  onSkip?: () => void;
  onGenerate?: (goals: { courses: Course[]; points: number; heardFrom: string }) => void;
}

export default function ExamflowMyGoals({ onBack, onSkip, onGenerate }: Props) {
  const [courses, setCourses] = useState<Course[]>([COURSES[0]]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState(400);
  const [heardFrom, setHeardFrom] = useState("Instagram");
  const inputRef = useRef<HTMLInputElement>(null);

  const full = courses.length >= MAX_COURSES;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COURSES.filter(
      (c) =>
        !courses.some((s) => s.code === c.code) &&
        (!q || `${c.code} ${c.level} ${c.college}`.toLowerCase().includes(q))
    );
  }, [query, courses]);

  const addCourse = (c: Course) => {
    if (full) return;
    setCourses((cs) => [...cs, c]);
    setQuery("");
    setOpen(false);
  };

  const pct = (v: number) => ((v - POINTS_MIN) / (POINTS_MAX - POINTS_MIN)) * 100;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <img src={logo} alt="examflow" className={styles.logo} />
      </header>

      <nav className={styles.stepper} aria-label="Onboarding progress">
        <ol>
          {steps.map((s, i) => (
            <li key={s.label} className={`${styles.step} ${s.done ? "" : styles.stepActive}`} aria-current={s.done ? undefined : "step"}>
              {s.done ? (
                <img src={checkIcon} alt="Completed:" width={24} height={24} />
              ) : (
                <span className={styles.stepNum}>{i + 1}</span>
              )}
              <span className={styles.stepLabel}>{s.label}</span>
              {i < steps.length - 1 && <span className={styles.bar} aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </nav>

      <main className={styles.main}>
        <h1 className={styles.title}>My Goals (optional)</h1>

        {/* Courses */}
        <section className={`${styles.row} ${styles.rowCourses}`}>
          <div className={styles.label}>
            <h2 className={styles.question} id="courses-q">What courses are you aiming for?</h2>
            <p className={styles.hint}>Select up to {MAX_COURSES} courses</p>
          </div>
          <div className={styles.field}>
            <div className={styles.combo}>
              <input
                ref={inputRef}
                className={styles.comboInput}
                placeholder={full ? `You've selected ${MAX_COURSES} courses` : "Start typing the course code or course title"}
                value={query}
                disabled={full}
                aria-labelledby="courses-q"
                role="combobox"
                aria-expanded={open && matches.length > 0}
                aria-controls="course-list"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 120)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches[0]) addCourse(matches[0]);
                  if (e.key === "Escape") setOpen(false);
                }}
              />
              <button
                type="button"
                className={styles.caretBtn}
                aria-label="Show courses"
                disabled={full}
                onClick={() => inputRef.current?.focus()}
              >
                <img src={arrowIcon} alt="" width={24} height={24} />
              </button>
              {open && !full && matches.length > 0 && (
                <ul id="course-list" className={styles.menu} role="listbox">
                  {matches.map((c) => (
                    <li key={c.code} role="option" aria-selected={false} onMouseDown={() => addCourse(c)}>
                      <span className={styles.code}>{c.code}</span>
                      <b className={styles.level}>{c.level}</b>
                      <span>{c.college}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <ul className={styles.chips}>
              {courses.map((c) => (
                <li key={c.code} className={styles.chip}>
                  <span className={styles.code}>{c.code}</span>
                  <b className={styles.level}>{c.level}</b>
                  <span className={styles.college}>{c.college}</span>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`Remove ${c.code}`}
                    onClick={() => setCourses((cs) => cs.filter((x) => x.code !== c.code))}
                  >
                    <img src={removeIcon} alt="" width={16} height={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Points goal */}
        <section className={`${styles.row} ${styles.rowPoints}`}>
          <div className={styles.label}>
            <h2 className={styles.question} id="points-q">Do you have a points goal?</h2>
            <p className={`${styles.hint} ${styles.hintSmall}`}>400 points was the average points in 2024</p>
          </div>
          <div className={styles.slider} style={{ "--pct": `${pct(points)}%` } as CSSProperties}>
            <output className={styles.bubble} htmlFor="points">{points}</output>
            <div className={styles.track} aria-hidden="true" />
            <input
              id="points"
              type="range"
              min={POINTS_MIN}
              max={POINTS_MAX}
              step={5}
              value={points}
              aria-labelledby="points-q"
              onChange={(e) => setPoints(Number(e.target.value))}
            />
            <div className={styles.scale} aria-hidden="true">
              <span style={{ left: "0%" }}>{POINTS_MIN}</span>
              <span style={{ left: `${pct(POINTS_MARK)}%` }}>{POINTS_MARK}</span>
              <span style={{ left: "100%" }}>{POINTS_MAX}</span>
            </div>
          </div>
        </section>

        {/* Hear about us */}
        <section className={`${styles.row} ${styles.rowHear}`}>
          <div className={styles.label}>
            <label className={styles.question} htmlFor="hear">How did you hear about us?</label>
          </div>
          <div className={styles.selectWrap}>
            <select id="hear" className={styles.select} value={heardFrom} onChange={(e) => setHeardFrom(e.target.value)}>
              {HEAR_ABOUT.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <img src={arrowIcon} alt="" width={24} height={24} className={styles.selectCaret} />
          </div>
        </section>

        <footer className={styles.actions}>
          <button type="button" className={styles.back} onClick={onBack}>
            Back
          </button>
          <div className={styles.buttons}>
            <button type="button" className={styles.skip} onClick={onSkip}>
              Skip
            </button>
            <button
              type="button"
              className={styles.generate}
              onClick={() => onGenerate?.({ courses, points, heardFrom })}
            >
              Generate Schedule
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
