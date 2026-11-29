// Generated from Figma WAYDONE › "Log- In" (node 1:1598) via the
// figma-design-context MCP server (design id: waydone-1-1598).
import { useState, type FormEvent } from "react";
import styles from "./WaydoneLogin.module.scss";

export const figmaUrl = "https://www.figma.com/design/h4QK8C1FFmIoGEl8lcnodE/WAYDONE?node-id=1-1598";

function EyeIcon({ crossed }: { crossed: boolean }) {
  // "Login-Icons" 16×16, colour #4D4D4D (vector shape approximated)
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.5C4.4 2.5 1.6 5.1.5 8c1.1 2.9 3.9 5.5 7.5 5.5s6.4-2.6 7.5-5.5C14.4 5.1 11.6 2.5 8 2.5Z"
        fill="currentColor"
      />
      <circle cx="8" cy="8" r="2.6" fill="#fff" />
      {crossed && <path d="M2 14 14 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

export default function WaydoneLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Hook up authentication here: { username, password, remember }
  };

  return (
    <div className={styles.loginPage}>
      <div className={styles.texture} />
      <div className={styles.card}>
        <div className={styles.content}>
          <div className={styles.illustration} role="img" aria-label="AI analytics illustration">
            Illustration placeholder
            <br />
            (export image layer from Figma)
          </div>

          <div className={styles.formColumn}>
            <h1 className={styles.brand}>Waydone.ai</h1>

            <form className={styles.form} onSubmit={onSubmit}>
              <div className={styles.heading}>
                <h2 className={styles.title}>Welcome back</h2>
                <p className={styles.subtitle}>Sign in to continue to your dashboard</p>
              </div>

              <label className={styles.field}>
                <span className={styles.label}>Username</span>
                <span className={styles.inputWrap}>
                  <input
                    className={styles.input}
                    name="username"
                    placeholder="Username"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </span>
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Password</span>
                <span className={styles.inputWrap}>
                  <input
                    className={styles.input}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    <EyeIcon crossed={showPassword} />
                  </button>
                </span>
              </label>

              <div className={styles.options}>
                <label className={styles.remember}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  Remember me
                </label>
                <a className={styles.forgot} href="#forgot-password">
                  Forgot Password ?
                </a>
              </div>

              <button type="submit" className={styles.submit}>
                Log in
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
