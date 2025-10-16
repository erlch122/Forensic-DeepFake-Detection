import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, ready } = useAuth();        // <-- use "ready" (not "initializing")
  const location = useLocation();

  if (!ready) {
    // optional: show a loader instead of null
    return <div className="loading">Loading...</div>;
  }

  // If not authed, send them to /login and remember where they tried to go
  return user
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}


