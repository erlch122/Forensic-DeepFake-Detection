import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import styles from "./LoginCard.module.css";

import eyeOpen from "./eye.png";
import eyeClosed from "./eye-off.png";

export default function LoginCard() {
  const { login } = useAuth();
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [showErr, setShowErr] = useState(false);
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const migrateTokensToSession = () => {
    try {
      const lsAccess =
        sessionStorage.getItem("accessToken") ||
        sessionStorage.getItem("token") ||
        localStorage.getItem("accessToken") ||
        localStorage.getItem("token");

      const lsRefresh =
        sessionStorage.getItem("refreshToken") ||
        localStorage.getItem("refreshToken");

      if (lsAccess) {
        sessionStorage.setItem("accessToken", lsAccess);
        sessionStorage.setItem("token", lsAccess);
      }
      if (lsRefresh) {
        sessionStorage.setItem("refreshToken", lsRefresh);
      }

      localStorage.removeItem("accessToken");
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
    } catch {}
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);

    const key = emailOrUsername.trim();
    if (!key) {
      setErr("Please enter your email or username.");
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
      await login(key, password);
      migrateTokensToSession();
      nav("/upload", { replace: true });
    } catch (e2) {
      setErr(e2.message || "Unable to sign in.");
      setShowErr(true);
    } finally {
      setLoading(false);
    }
  };

  const onKeyChange = (e) => {
    setEmailOrUsername(e.target.value);
    if (showErr) setShowErr(false);
  };
  const onPasswordChange = (e) => {
    setPassword(e.target.value);
    if (showErr) setShowErr(false);
  };

    return (
    <div className={styles.pageContainer}>
      {/* TOP SECTION: Title + Login */}
      <div className={styles.topSection}>
        <div className={styles.leftTop}>
          <h1 className={styles.heading}>
            DeepEnvision Forensics
          </h1>

          <h2 className={styles.tagline}>
            Deep Vision that Sees Beyond Deception
          </h2>

          <p className={styles.desc}>
            Professional-grade AI system for forensic investigators to detect deepfakes, identify manipulations, 
            and verify digital authenticity through advanced model integration — including 
            <strong> Metadata</strong>, <strong>Nonescape</strong>, <strong>TruFor</strong>, and <strong>CLIP</strong>.
          </p>
        </div>

        <div className={styles.rightTop}>
          <div className={styles.card}>
            <div className={styles.iconBox} aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                <rect x="4" y="10" width="16" height="10" rx="2" stroke="#fff" strokeWidth="1.2" />
                <circle cx="12" cy="15" r="1.5" fill="#fff" />
              </svg>
            </div>

            <h2 className={styles.title}>Sign In</h2>
            <p className={styles.subtitle}>Access the forensic analysis platform</p>

            <form onSubmit={onSubmit} className={styles.form} noValidate>
              <label className={styles.label}>
                Email or Username
                <input
                  className={styles.input}
                  type="text"
                  placeholder="Enter your email or username"
                  value={emailOrUsername}
                  onChange={onKeyChange}
                  autoComplete="username"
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
                    className={styles.eyeBtn}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowPw((v) => !v)}
                    aria-pressed={showPw}
                    aria-label="Toggle password visibility"
                  >
                    <img src={showPw ? eyeClosed : eyeOpen} alt="" width={20} height={20} />
                  </button>
                </div>
              </label>

              {showErr && err && <div className={styles.error}>{err}</div>}

              <button className={styles.button} type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className={styles.footer}>
              No account?
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => nav("/signup")}
              >
                Create account
              </button>
            </div>
          </div>
        </div>
      </div>


      {/* MIDDLE SECTION: Scrolling Features */}
      <div className={styles.featuresSection}>
        <div className={styles.featureBox}>
          <h2>Comprehensive Forensic Analysis</h2>
          <p className="lead">Our platform combines multiple analysis techniques — including Metadata extraction, Nonescape for manipulation detection, TruFor authenticity scoring, and semantic checks with CLIP — to provide thorough digital media examination for law enforcement and forensic professionals.</p>

          <div className={styles.featureGrid}>
            <div className={styles.featureCard}>
              <h3>Advanced Deepfake Detection</h3>
              <p>Ensemble models detect synthetic media and deepfakes with industry-leading accuracy by combining pixel-level and semantic analysis.</p>
            </div>

            <div className={styles.featureCard}>
              <h3>ELA & Nonescape</h3>
              <p>Error Level Analysis and Nonescape techniques reveal editing artifacts and subtle manipulation traces invisible to the naked eye.</p>
            </div>

            <div className={styles.featureCard}>
              <h3>Metadata Extraction</h3>
              <p>Comprehensive EXIF and provenance data analysis to help validate image origin and detect tampering.</p>
            </div>

            <div className={styles.featureCard}>
              <h3>TruFor Authenticity</h3>
              <p>Proprietary TruFor scoring produces explainable authenticity assessments for legal-grade reporting.</p>
            </div>

            <div className={styles.featureCard}>
              <h3>CLIP Semantic Checks</h3>
              <p>Semantic consistency checks using CLIP help detect mismatches between image content and claimed context.</p>
            </div>

            <div className={styles.featureCard}>
              <h3>Forensic Reports & Chain of Custody</h3>
              <p>Professional PDF/JSON reports and automated chain-of-custody logs to preserve evidence integrity for legal proceedings.</p>
            </div>
          </div>

          <h2 style={{ marginTop: "2rem", textAlign: "center" }}>How It Works</h2>
          <div className={styles.howRow}>
            <div className={styles.howStep}>
              <div className={styles.num}>1</div>
              <div style={{ marginTop: "0.6rem", fontWeight: 700, fontSize: "1.3rem" }}>Upload Media</div>
              <div style={{ color: "var(--muted)", marginTop: "0.4rem" }}>Securely upload images for analysis</div>
            </div>

            <div className={styles.howStep}>
              <div className={styles.num}>2</div>
              <div style={{ marginTop: "0.6rem", fontWeight: 700, fontSize: "1.3rem" }}>AI Analysis</div>
              <div style={{ color: "var(--muted)", marginTop: "0.4rem" }}>Metadata, Nonescape, TruFor and CLIP examine the media</div>
            </div>

            <div className={styles.howStep}>
              <div className={styles.num}>3</div>
              <div style={{ marginTop: "0.6rem", fontWeight: 700, fontSize: "1.3rem" }}>Review Results</div>
              <div style={{ color: "var(--muted)", marginTop: "0.4rem" }}>Examine findings, visualizations, and risk assessments</div>
            </div>

            <div className={styles.howStep}>
              <div className={styles.num}>4</div>
              <div style={{ marginTop: "0.6rem", fontWeight: 700, fontSize: "1.3rem" }}>Generate Report</div>
              <div style={{ color: "var(--muted)", marginTop: "0.4rem" }}>Download professional forensic documentation</div>
            </div>
          </div>

          <div className={styles.trustRow}>
            <div className={styles.trustLeft}>
              <h2 style={{ marginTop: "1.2rem" }}>Trusted by Law Enforcement</h2>
              <ul className={styles.trustList}>
                <li><strong>Government-Grade Security:</strong> End-to-end encryption and secure processing environments</li>
                <li><strong>Legal Compliance:</strong> Meets forensic investigation standards and chain of custody requirements</li>
                <li><strong>Proven Accuracy:</strong> Validated by independent testing and real-world case studies</li>
              </ul>
            </div>

            <div>
              <div className={styles.metricsGrid}>
                <div className={styles.metric}>
                  <h4>99%</h4>
                  <div style={{ color: "var(--muted)", marginTop: "6px" }}>Uptime</div>
                </div>
                <div className={styles.metric}>
                  <h4>ISO</h4>
                  <div style={{ color: "var(--muted)", marginTop: "6px" }}>Certified</div>
                </div>
                <div className={styles.metric}>
                  <h4>24/7</h4>
                  <div style={{ color: "var(--muted)", marginTop: "6px" }}>Support</div>
                </div>
                <div className={styles.metric}>
                  <h4>GDPR</h4>
                  <div style={{ color: "var(--muted)", marginTop: "6px" }}>Compliant</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div> {/* featuresSection */}
    </div>
  );
}
