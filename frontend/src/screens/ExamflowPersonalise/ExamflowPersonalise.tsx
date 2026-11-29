// Generated from Figma "Onboarding / Calendar / Profile / Dashboard EPIC – Examflow"
// › "Background+Shadow" (node 5240:27627), design id: examflow-5240-27627.
import styles from "./ExamflowPersonalise.module.scss";
import blob from "./assets/image-10-5240-27642.png";
import mascot from "./assets/celebration-v2-1-5240-27643.png";
import iconMarking from "./assets/div-h-10-5240-27669.svg";
import iconAdaptive from "./assets/div-h-10-5240-27662.svg";
import iconPlan from "./assets/div-h-10-5240-27654.svg";
import iconResources from "./assets/div-h-10-5240-27646.svg";
import chevronRight from "./assets/masked-icon-5431-11031.svg";

export const figmaUrl =
  "https://www.figma.com/design/t2pXBQReS2H9zXvmVVsICX/Onboarding-Calendar-Profile-Dashboard-EPIC---Examflow-MVP-MLP--AOS-?node-id=5240-27627";

const features = [
  { icon: iconMarking, lines: ["Instant", "marking"], className: styles.featMarking },
  { icon: iconAdaptive, lines: ["Adaptive study", "recommendations"], className: styles.featAdaptive },
  { icon: iconPlan, lines: ["Personalised", "study plan"], className: styles.featPlan },
  { icon: iconResources, lines: ["H1 study", "resources"], className: styles.featResources },
];

interface Props {
  onStart?: () => void;
  onWhy?: () => void;
}

export default function ExamflowPersonalise({ onStart, onWhy }: Props) {
  return (
    <div className={styles.page}>
      <div className={`${styles.glow} ${styles.glowCyan}`} aria-hidden="true" />
      <div className={`${styles.glow} ${styles.glowLilac}`} aria-hidden="true" />
      <img src={blob} alt="" className={styles.blob} />

      <main className={styles.container}>
        <section className={styles.intro}>
          {/* Chip text was a layer name ("span") in Figma — ASSUMED copy */}
          <span className={styles.chip}>Welcome to Examflow</span>

          <h1 className={styles.heading}>Let&rsquo;s personalise your exam preparation.</h1>

          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={onStart}>
              {/* Button label was the default "Button" layer name — ASSUMED copy */}
              <span>Get started</span>
              <img src={chevronRight} alt="" width={18} height={24} className={styles.chevron} />
            </button>
            <button type="button" className={styles.link} onClick={onWhy}>
              Why is this needed?
            </button>
            <p className={styles.caption}>It only takes 2–3 minutes.</p>
          </div>
        </section>

        <section className={styles.visual} aria-label="Examflow features">
          <img src={mascot} alt="Examflow mascot celebrating" className={styles.mascot} />

          {features.map((f) => (
            <div key={f.lines.join(" ")} className={`${styles.feature} ${f.className}`}>
              <img src={f.icon} alt="" width={51} height={51} />
              <h3 className={styles.featureText}>
                {f.lines[0]}
                <br />
                {f.lines[1]}
              </h3>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
