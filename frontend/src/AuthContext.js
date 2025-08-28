import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { hashPassword, loadUsers, saveUsers } from "./auth";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { username }
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    // Restore logged-in user from localStorage (optional)
    const u = localStorage.getItem("current_user");
    if (u) setUser(JSON.parse(u));
    setInitializing(false);
  }, []);

  const login = async (username, password) => {
    const users = loadUsers();
    const found = users[username?.toLowerCase()];
    if (!found) throw new Error("User not found.");
    const hashed = await hashPassword(password);
    if (hashed !== found.passwordHash) throw new Error("Incorrect password.");
    const sessionUser = { username: found.username };
    localStorage.setItem("current_user", JSON.stringify(sessionUser));
    setUser(sessionUser);
  };

  const signup = async (username, password) => {
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username))
      throw new Error("Username must be 3–20 chars (letters, numbers, _).");

    const users = loadUsers();
    const key = username.toLowerCase();
    if (users[key]) throw new Error("Username already taken.");

    if (password.length < 6) throw new Error("Password must be at least 6 characters.");

    const passwordHash = await hashPassword(password);
    users[key] = { username, passwordHash, createdAt: Date.now() };
    saveUsers(users);

    const sessionUser = { username };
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
