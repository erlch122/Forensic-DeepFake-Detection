import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

// Minimal client to your backend
const API_BASE =
  import.meta?.env?.VITE_API_URL ||
  process.env.REACT_APP_API_URL ||
  "http://localhost:5000";

async function request(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });
  if (!res.ok) {
    let msg;
    try { msg = (await res.json()).error; } catch { msg = await res.text(); }
    throw new Error(msg || res.statusText);
  }
  return res.json().catch(() => ({}));
}

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);   // backend user object
  const [ready, setReady] = useState(false);
  const [accessToken, setAccessToken] = useState(null); // NEW

  // On boot: if we have an access token, fetch /api/auth/profile
  useEffect(() => {
    const accessToken = localStorage.getItem("accessToken");
    (async () => {
      if (!accessToken) { setReady(true); return; }
      try {
        const me = await request("/api/auth/profile", { token: accessToken });
        // /profile returns { user: {...} }
        setUser(me.user || null);
      } catch {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        setAccessToken(null);
        setUser(null);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  // LOGIN (backend expects { identifier, password })
  async function login(emailOrUsername, password) {
    const data = await request("/api/auth/login", {
      method: "POST",
      body: { identifier: emailOrUsername, password },
    });
    // backend returns { user, accessToken, refreshToken }
    if (data.accessToken){
      localStorage.setItem("accessToken", data.accessToken);
      setAccessToken(data.accessToken);
    }
    if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);
    setUser(data.user || null);
    return data.user;
  }

  // SIGNUP (backend exposes /register; returns { user, accessToken, refreshToken })
  async function signup({ username, email, password, firstName, lastName}) {
    const data = await request("/api/auth/register", {
      method: "POST",
      body: { username, email, password, firstName, lastName},
    });
    if (data.accessToken){
      localStorage.setItem("accessToken", data.accessToken);
      setAccessToken(data.accessToken);
    }
    if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);
    setUser(data.user || null);
    return data.user;
  }

  function logout() {
    // optional: call /api/auth/logout; backend clears server-stored refresh token
    const accessToken = localStorage.getItem("accessToken");
    request("/api/auth/logout", { method: "POST", token: accessToken }).catch(() => {});
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    setUser(null);
    setAccessToken(null); 
  }

  const value = useMemo(() => ({ user, accessToken, ready, login, signup, logout, setUser, setAccessToken }), [user, accessToken, ready]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}



