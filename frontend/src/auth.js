// Thin client for your backend auth API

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

export const AuthAPI = {
  // backend expects POST /api/auth/register with { username, email, password }
  signup: (data) => request("/api/auth/register", { method: "POST", body: data }),

  // backend expects POST /api/auth/login with { identifier, password }
  login: (emailOrUsername, password) =>
    request("/api/auth/login", { method: "POST", body: { identifier: emailOrUsername, password } }),

  // backend exposes GET /api/auth/profile (Authorization: Bearer <accessToken>)
  me: (token) => request("/api/auth/profile", { token }),
};


