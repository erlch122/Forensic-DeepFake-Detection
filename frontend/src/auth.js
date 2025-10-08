// Super-simple local "persistence" and hashing utilities (demo-only)
// Load a map of usernameLower -> { username, passwordHash, createdAt }
export function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem("users_db") || "{}");
  } catch {
    return {};
  }
}

export function saveUsers(map) {
  localStorage.setItem("users_db", JSON.stringify(map));
}

// Hash password using Web Crypto (SHA-256). Still not secure without a backend.
export async function hashPassword(password) {
  const enc = new TextEncoder().encode(password);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  const arr = Array.from(new Uint8Array(buf));
  // hex string
  return arr.map((b) => b.toString(16).padStart(2, "0")).join("");
}
