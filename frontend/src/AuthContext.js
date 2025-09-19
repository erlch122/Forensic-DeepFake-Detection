import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { hashPassword, loadUsers, saveUsers } from "./auth";

const AuthCtx = createContext(null);

const isValidEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const norm = (s) => (s || "").trim().toLowerCase();

export function AuthProvider({ children }) {
  // keep both keys for compatibility with any code that read user.username
  const [user, setUser] = useState(null); // { email, username }
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("current_user");
    if (raw) {
      try {
        const u = JSON.parse(raw);
        // migrate old shape { username } -> { email, username }
        const email = u.email || u.username || null;
        if (email) setUser({ email, username: email });
      } catch {}
    }
    setInitializing(false);
  }, []);

  // LOGIN WITH EMAIL
  const login = async (email, password) => {
    const key = norm(email);
    if (!isValidEmail(key)) throw new Error("Please enter a valid email address.");

    const users = loadUsers();               // { [emailLower]: { email, passwordHash, createdAt } }
    const found = users[key];
    if (!found) throw new Error("Account not found.");

    const hashed = await hashPassword(password);
    if (hashed !== found.passwordHash) throw new Error("Incorrect password.");

    const sessionUser = { email: found.email, username: found.email }; // keep username alias
    localStorage.setItem("current_user", JSON.stringify(sessionUser));
    setUser(sessionUser);
  };

  // SIGNUP WITH EMAIL
  const signup = async (email, password) => {
    const key = norm(email);
    if (!isValidEmail(key)) throw new Error("Please enter a valid email address.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");

    const users = loadUsers();
    if (users[key]) throw new Error("An account with this email already exists.");

    const passwordHash = await hashPassword(password);
    users[key] = { email: key, passwordHash, createdAt: Date.now() };
    saveUsers(users);

    const sessionUser = { email: key, username: key };
    localStorage.setItem("current_user", JSON.stringify(sessionUser));
    setUser(sessionUser);
  };

  const logout = () => {
    localStorage.removeItem("current_user");
    setUser(null);
  };

  const value = useMemo(() => ({ user, initializing, login, signup, logout }), [user, initializing]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}

