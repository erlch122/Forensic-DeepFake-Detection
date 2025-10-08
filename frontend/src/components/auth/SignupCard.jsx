import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import styles from "./SignupCard.module.css";

import eyeOpen from "./eye.png";
import eyeClosed from "./eye-off.png";
import badgePhoto from "./user-badge.png";

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || "");

// Map UI roles -> backend enum ('analyst' | 'manager' | 'admin')
function mapRoleToBackend(value) {
  if (value === "forensic-manager") return "manager";
  if (value === "admin") return "admin";
  return "analyst";
}

// Generate backend-safe username
function deriveUsername(email, first, last) {
  let base = "";
  if (email && email.includes("@")) base = email.split("@")[0];
  else base = `${(first || "").trim()}_${(last || "").trim()}`;

  // ✅ Only letters/numbers/underscore (backend regex ^[a-zA-Z0-9_]+$)
  base = base.replace(/[^a-zA-Z0-9_]/g, "_");
  base = base.replace(/_+/g, "_");
  base = base.replace(/^_+|_+$/g, "");
  if (base.length < 3) base = (base + "_usr").slice(0, 50);
  if (base.length > 50) base = base.slice(0, 50);
  return base;
}

// ✅ Match backend password policy
const strongPw = (s) =>
  s.length >= 8 &&
  /[a-z]/.test(s) && // lowercase
  /[A-Z]/.test(s) && // uppercase
  /\d/.test(s) && // digit
  /[@$!%*?&]/.test(s); // special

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
  const [showErr, setShowErr] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();

    // ✅ Client-side validation matching backend
    if (!first.trim() || !last.trim()) {
      return showError("Please enter your first and last name.");
    }
    if (!isEmail(email.trim())) {
      return showError("Please enter a valid email address.");
    }
    if (!strongPw(pw)) {
      return showError(
        "Password must be at least 8 characters and include at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)."
      );
    }
    if (pw !== pw2) {
      return showError("Passwords do not match.");
    }
    if (!role) {
      return showError("Please select your role.");
    }

    setLoading(true);
    setErr("");
    setShowErr(false);

    try {
      const username = deriveUsername(email.trim(), first, last);
      const backendRole = mapRoleToBackend(role);

      await signup({
        username,
        email: email.trim().toLowerCase(),
        password: pw,
        role: backendRole,
      });

      nav("/upload", { replace: true });
    } catch (e2) {
      let message = "Unable to create account.";

      try {
        // Parse backend error JSON if available
        const parsed = JSON.parse(e2.message);
        if (parsed?.error === "Validation failed" && parsed?.details?.length) {
          // Backend returns [{ field, msg }]
          message = parsed.details.map((d) => `${d.field}: ${d.msg}`).join(" ");
        } else if (parsed?.error) {
          message = parsed.error;
        }
      } catch {
        // fallback if not JSON
        if (e2.message?.includes("Validation failed")) {
          message = "One or more fields failed validation. Check username and password format.";
        } else {
          message = e2.message;
        }
      }

      showError(message || "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  const showError = (message) => {
    setErr(message);
    setShowErr(true);
  };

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
            Organization (optional)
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
              Badge/ID Number (optional)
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
