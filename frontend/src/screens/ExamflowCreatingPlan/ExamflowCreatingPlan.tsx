// Generated from Figma "Onboarding / Calendar / Profile / Dashboard EPIC – Examflow"
// › "Frame 2" (node 3244:121748), design id: frame-2.
import { useEffect, useState } from "react";
import styles from "./ExamflowCreatingPlan.module.scss";
import checkCircle from "./assets/checkcirclefilled-3244-122170.svg";

export const figmaUrl =
  "https://www.figma.com/design/t2pXBQReS2H9zXvmVVsICX/Onboarding-Calendar-Profile-Dashboard-EPIC---Examflow-MVP-MLP--AOS-?node-id=3244-121748";

// Only "Understanding your subjects" is in the design; the other steps are ASSUMED
// so the status line can advance while the plan is generated.
const steps = [
  "Understanding your subjects",
  "Balancing your goals",
  "Fitting your availability",
  "Protecting your wellbeing",
];

const DURATION_MS = 6000; // ASSUMED: "usually takes a few seconds"

interface Props {
  onComplete?: () => void;
}

export default function ExamflowCreatingPlan({ onComplete }: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION_MS);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(tick);
      else onComplete?.();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [onComplete]);

  const step = steps[Math.min(steps.length - 1, Math.floor(progress * steps.length))];

  return (
    <div className={styles.page}>
      <main className={styles.content} aria-busy={progress < 1}>
        {/* "Breathing-Exercise 2" is a video layer that could not be exported.
            TODO: replace with the breathing-exercise video (261.03 × 308). */}
        <div className={styles.breathing} aria-hidden="true">
          <span className={styles.ring} />
          <span className={`${styles.ring} ${styles.ringInner}`} />
          <span className={styles.core} />
        </div>

        <section className={styles.text}>
          {/* Text layer was named "Number" — ASSUMED to be a progress percentage */}
          <p className={styles.number} role="progressbar" aria-valuemin={0} aria-valuemax={100}
             aria-valuenow={Math.round(progress * 100)}>
            {Math.round(progress * 100)}%
          </p>

          <h1 className={styles.heading}>Creating your personalised study plan</h1>

          <p className={styles.body}>
            We&rsquo;re finding the best balance between your subjects, goals, availability and
            wellbeing. This usually takes a few seconds.
          </p>

          <div className={styles.status} aria-live="polite">
            <img src={checkCircle} alt="" width={24} height={24} />
            <span key={step} className={styles.statusText}>{step}</span>
          </div>
        </section>
      </main>
    </div>
  );
}
