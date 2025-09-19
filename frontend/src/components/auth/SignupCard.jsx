import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import styles from "./SignupCard.module.css";

import eyeOpen from "./eye.png";
import eyeClosed from "./eye-off.png";
import badgePhoto from "./user-badge.png";

const saveProfile = (email, profile) => {
  const key = `profile:${email.toLowerCase()}`;
  localStorage.setItem(key, JSON.stringify(profile));
};

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || "");

export default function SignupCard() {
  const { signup } = useAuth();
  const nav = useNavigate();

  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [org, setOrg] = useState("");
  const [role, setRole] = useState("");
  const [badge, setBadge] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);

  const [err, setErr] = useState("");
  const [showErr, setShowErr] = useState(false);   // <-- controls visibility
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();

    // client-side validation, no browser popup
    if (!first.trim() || !last.trim()) {
      setErr("Please enter your first and last name.");
      setShowErr(true);
      return;
    }
    if (!isEmail(email.trim())) {
      setErr("Please enter a valid email address.");
      setShowErr(true);
      return;
    }
    if (pw.length < 6) {
      setErr("Password must be at least 6 characters.");
      setShowErr(true);
      return;
    }
    if (pw !== pw2) {
      setErr("Passwords do not match.");
      setShowErr(true);
      return;
    }
    if (!role) {
      setErr("Please select your role.");
      setShowErr(true);
      return;
    }

    setLoading(true);
    try {
      await signup(email.trim(), pw);
      saveProfile(email.trim(), { first, last, org, role, badge, createdAt: Date.now() });
      nav("/upload", { replace: true });
    } catch (e2) {
      setErr(e2.message || "Unable to create account.");
      setShowErr(true);
    } finally {
      setLoading(false);
    }
  };

  // hide error as soon as user edits any field
  const clearErrOnChange = (setter) => (e) => {
    setter(e.target.value);
    if (showErr) setShowErr(false);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.badge} aria-hidden="true">
          <img src={badgePhoto} alt="" className={styles.badgeImg} />
        </div>

        <h2 className={styles.title}>Create Account</h2>
        <p className={styles.sub}>Register for access to the Forensic Analysis System</p>

        {/* noValidate disables native browser validation bubbles */}
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <div className={styles.row2}>
            <label className={styles.label}>
              First Name
              <input
                className={styles.input}
                type="text"
                value={first}
                onChange={clearErrOnChange(setFirst)}
                autoComplete="given-name"
                required
              />
            </label>

            <label className={styles.label}>
              Last Name
              <input
                className={styles.input}
                type="text"
                value={last}
                onChange={clearErrOnChange(setLast)}
                autoComplete="family-name"
                required
              />
            </label>
          </div>

          <label className={styles.label}>
            Email Address
            <input
              className={styles.input}
              type="email"
              value={email}
              onChange={clearErrOnChange(setEmail)}
              autoComplete="email"
              required
            />
          </label>

          <div className={styles.row2}>
            <label className={styles.label}>
              Password
              <div className={`${styles.inputGroup} ${styles.hasEye}`}>
                <input
                  className={styles.input}
                  type={showPw ? "text" : "password"}
                  value={pw}
                  onChange={clearErrOnChange(setPw)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className={styles.eye}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  <img src={showPw ? eyeClosed : eyeOpen} alt="" aria-hidden="true" width={20} height={20} />
                </button>
              </div>
            </label>

            <label className={styles.label}>
              Confirm Password
              <div className={`${styles.inputGroup} ${styles.hasEye}`}>
                <input
                  className={styles.input}
                  type={showPw2 ? "text" : "password"}
                  value={pw2}
                  onChange={clearErrOnChange(setPw2)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className={styles.eye}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPw2((v) => !v)}
                  aria-label={showPw2 ? "Hide password" : "Show password"}
                >
                  <img src={showPw2 ? eyeClosed : eyeOpen} alt="" aria-hidden="true" width={20} height={20} />
                </button>
              </div>
            </label>
          </div>

          <label className={styles.label}>
            Organization
            <input
              className={styles.input}
              type="text"
              value={org}
              onChange={clearErrOnChange(setOrg)}
              autoComplete="organization"
            />
          </label>

          <div className={styles.row2}>
            <label className={styles.label}>
              Role
              <select
                className={styles.select ?? styles.input}
                value={role}
                onChange={clearErrOnChange(setRole)}
                required
              >
                <option value="">Select your role</option>
                <option value="forensic-analyst">Forensic Analyst</option>
                <option value="forensic-manager">Forensic Manager</option>
              </select>
            </label>

            <label className={styles.label}>
              Badge/ID Number
              <input
                className={styles.input}
                type="text"
                value={badge}
                onChange={clearErrOnChange(setBadge)}
                autoComplete="off"
              />
            </label>
          </div>

          {showErr && err && (
            <div className={styles.error} aria-live="polite">
              {err}
            </div>
          )}

          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Account"}
          </button>
        </form>

        <div className={styles.metaRow}>
          <span className={styles.muted}>Already have an account?</span>{" "}
          <Link to="/login" className={styles.link}>Sign in</Link>
        </div>
      </div>
    </div>
  );
}



