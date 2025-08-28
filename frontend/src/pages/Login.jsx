import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await login(username.trim(), password);
      nav("/dashboard");
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signin-shell">
      {/* LEFT: hero */}
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">Digital Forensic<br/>Analysis System</h1>
          <p className="hero-sub">
            Professional-grade media analysis tool for digital forensic investigators.
            Detect deepfakes, manipulations, and verify authenticity with cutting-edge AI technology.
          </p>
          <div className="hero-actions">
            <button className="btn disabled" aria-disabled>
              <span className="lock-ic" aria-hidden>🔒</span> Sign In to Start Analysis
            </button>
            <a className="btn-outline" href="#demo" onClick={(e)=>e.preventDefault()}>
              Watch Demo
            </a>
          </div>

          <div className="stats">
            <div className="stat"><div className="num">90%</div><div className="label">Detection<br/>Accuracy</div></div>
            <div className="stat"><div className="num">1000+</div><div className="label">Cases<br/>Processed</div></div>
            <div className="stat"><div className="num">200+</div><div className="label">Law Enforcement<br/>Agencies</div></div>
            <div className="stat"><div className="num">1+</div><div className="label">Countries<br/>Served</div></div>
          </div>
        </div>
      </section>

      {/* RIGHT: sign-in card */}
      <aside className="auth-aside">
        <div className="auth-card">
          <div className="auth-head">
            <div className="auth-badge" aria-hidden>🔒</div>
            <h2>Sign In</h2>
            <p className="muted">Access the forensic analysis platform</p>
          </div>

          <form className="form" onSubmit={onSubmit}>
            <label>
              Username
              <input
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </label>

            <label>
              Password
              <div className="input-with-icon">
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <span className="pw-ic" aria-hidden>• • •</span>
              </div>
            </label>

            {err && <div className="error">{err}</div>}

            <button className="btn dark" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="access-row">
            <span className="muted">Need access?</span>{" "}
            <Link to="/signup">Request account</Link>
          </div>

          <div className="demo-note">
            <div className="demo-line">
              <span className="muted">Demo access:</span>
              <span className="mono"> admin@forensics.gov / password123 </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
