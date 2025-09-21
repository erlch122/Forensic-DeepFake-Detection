import { useAuth } from "../AuthContext";

export default function Dashboard() {
  const { user, logout } = useAuth();
  return (
    <div className="dash">
      <div className="card">
        <h1>Welcome{user ? `, ${user.username}` : ""} 👋</h1>
        <p className="muted">This is a protected page.</p>
        <button className="btn-outline" onClick={logout}>Log out</button>
      </div>
    </div>
  );
}
