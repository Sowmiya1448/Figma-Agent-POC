// Generated from Figma "Study Session EPIC – Examflow Thin Slice (AOS)"
// › "1440w default" (node 2205:16981), design id: 1440w-default.
import styles from "./ExamflowCancelSubscription.module.scss";
import logo from "./assets/vector-2933-1988.png";
import backArrow from "./assets/span-v-btn__prepend-margin-2933-4625.svg";
import sadMascot from "./assets/sad-v2-1-2267-21502.png";

export const figmaUrl =
  "https://www.figma.com/design/JLfZUocyHKplbtPB6onMJr/Study-Session-EPIC---Examflow-Thin-Slice--AOS-?node-id=2205-16981";

// Icon PNGs exported blank (157-byte transparent files). 📆 / 📈 are the Figma layer names;
// the other three layers were only called "Vector" — ASSUMED emoji.
const losses = [
  {
    icon: "📆",
    title: "Personalised Study Plan",
    text: "Your plan, built around your subjects, availability and priorities will stop updating after this week.",
  },
  {
    icon: "🎯",
    title: "Adaptive Study",
    narrow: true,
    text: "We can’t help guide you with personalised study recommendations based on your strengths and the topics that could use a bit more attention.",
  },
  {
    icon: "📈",
    title: "My Study Progress",
    text: "You’ll lose access to your progress tracking and personalised study insights.",
  },
  {
    icon: "📚",
    title: "Full examflow Content Library",
    text: "No more revision notes, videos and resources, created with trusted Folens content.",
  },
  {
    icon: "✅",
    title: "Unlimited examflow instant marking",
    text: "You’ll no longer have access to personalised, examiner-style feedback on every answer, every time.",
  },
];

// Button labels were Figma placeholder layer names ("Text" / "Button") — ASSUMED copy
const navItems = ["Study Planner", "Exam Papers", "My Progress"];

interface Props {
  onBack?: () => void;
  onKeep?: () => void;
  onCancel?: () => void;
}

export default function ExamflowCancelSubscription({ onBack, onKeep, onCancel }: Props) {
  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <a className={styles.logo} href="#" aria-label="examflow home">
          <img src={logo} alt="examflow" width={160} height={38} />
        </a>

        <nav className={styles.nav}>
          {navItems.map((label) => (
            <button key={label} type="button" className={styles.outlineBtn}>
              {label}
            </button>
          ))}
        </nav>

        <div className={styles.toolbarEnd}>
          <button type="button" className={`${styles.outlineBtn} ${styles.ctaBtn}`}>
            Manage plan {/* ASSUMED copy */}
          </button>
          <span className={styles.avatar} aria-label="Profile" />
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.backbar}>
          <button type="button" className={`${styles.outlineBtn} ${styles.backBtn}`} onClick={onBack}>
            <img src={backArrow} alt="" width={25} height={21} />
            Back
          </button>
        </div>

        <section className={styles.content}>
          <header className={styles.intro}>
            <img src={sadMascot} alt="Sad examflow mascot" width={134} height={200} />
            <h1 className={styles.heading}>Are you sure you want to cancel?</h1>
            <p className={styles.lead}>
              Your examflow subscription gives you access to tools designed to help you prepare for your
              Leaving Cert. Here&rsquo;s what you&rsquo;ll be leaving behind.
            </p>
          </header>

          <section className={styles.plans}>
            <ul className={styles.cards}>
              {losses.map((item) => (
                <li key={item.title} className={styles.card}>
                  <span className={styles.cardIcon} aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className={`${styles.cardBody} ${item.narrow ? styles.narrow : ""}`}>
                    <p className={styles.cardTitle}>{item.title}</p>
                    <p className={styles.cardText}>{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={onKeep}>
                No, keep my subscription {/* ASSUMED copy */}
              </button>
              <button type="button" className={styles.secondary} onClick={onCancel}>
                Yes, cancel subscription {/* ASSUMED copy */}
              </button>
            </div>
          </section>
        </section>
      </div>
    </div>
  );
}
