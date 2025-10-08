import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import styles from "./LoginCard.module.css";

import eyeOpen from "./eye.png";
import eyeClosed from "./eye-off.png";

export default function LoginCard() {
  const { login } = useAuth(); // expects login(email, password)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [showErr, setShowErr] = useState(false); // <-- controls visibility
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);

    // simple client-side validation (no native popup)
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!emailOk) {
      setErr("Please enter a valid email address.");
      setShowErr(true);
      setLoading(false);
      return;
    }
    if (!password) {
      setErr("Please enter your password.");
      setShowErr(true);
      setLoading(false);
      return;
    }

    try {
      await login(email.trim(), password);
      nav("/upload", { replace: true });
    } catch (e2) {
      setErr(e2.message || "Unable to sign in.");
      setShowErr(true);
    } finally {
      setLoading(false);
    }
  };

  // hide error as soon as the user edits either field
  const onEmailChange = (e) => {
    setEmail(e.target.value);
    if (showErr) setShowErr(false);
  };
  const onPasswordChange = (e) => {
    setPassword(e.target.value);
    if (showErr) setShowErr(false);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.badge} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <rect x="4" y="10" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="15" r="1.5" fill="currentColor" />
          </svg>
        </div>

        <h2 className={styles.title}>Sign In</h2>
        <p className={styles.sub}>Access the forensic analysis platform</p>

        {/* noValidate disables native browser validation popups */}
        <form onSubmit={onSubmit} className={styles.form} noValidate>
          <label className={styles.label}>
            Email
            <input
              className={styles.input}
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={onEmailChange}
              autoComplete="email"
              required
            />
          </label>

          <label className={styles.label}>
            Password
            <div className={styles.inputGroup}>
              <input
                className={styles.input}
                type={showPw ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={onPasswordChange}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className={styles.eye}
                onMouseDown={(e) => e.preventDefault()} // keep focus in input
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                <img
                  src={showPw ? eyeClosed : eyeOpen}
                  alt=""
                  aria-hidden="true"
                  width={20}
                  height={20}
                />
              </button>
            </div>
          </label>

          {showErr && err && (
            <div className={styles.error} aria-live="polite">
              {err}
            </div>
          )}

          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className={styles.metaRow}>
          <span className={styles.muted}>No account?</span>{" "}
          <button type="button" className={styles.linkButton} onClick={() => nav("/signup")}>
            Create account
          </button>
        </div>
      </div>
    </div>
  );
}



